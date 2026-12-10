import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Document } from '@langchain/core/documents'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import { config } from '../../config'
import { logger } from '../../logger'

export interface RetrievedChunk {
  pageContent: string
  source: string
}

const currentDir = path.dirname(fileURLToPath(import.meta.url))

export function resolveKnowledgeDir(): string {
  // Compatible with both tsx (src/features/rag) and bundled dist/index.js
  const cwdCandidate = path.resolve(process.cwd(), 'docs/knowledge')
  const srcCandidate = path.resolve(currentDir, '../../../docs/knowledge')
  return cwdCandidate.endsWith(path.join('server', 'docs', 'knowledge'))
    ? cwdCandidate
    : srcCandidate
}

export async function loadAndSplitKnowledgeDocs(
  dir: string = resolveKnowledgeDir(),
): Promise<Document[]> {
  let entries: string[]
  try {
    entries = await fs.readdir(dir)
  } catch {
    return []
  }

  const mdFiles = entries.filter((f) => f.endsWith('.md')).sort()
  if (mdFiles.length === 0) return []

  const rawDocs = await Promise.all(
    mdFiles.map(async (file) => {
      const text = await fs.readFile(path.join(dir, file), 'utf-8')
      return new Document({
        pageContent: text,
        metadata: { source: file },
      })
    }),
  )

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500,
    chunkOverlap: 50,
    separators: ['\n## ', '\n### ', '\n\n', '\n', '。', ' '],
  })
  return splitter.splitDocuments(rawDocs)
}

function tokenize(text: string): string[] {
  const lower = text.toLowerCase()
  const tokens: string[] = []
  const asciiWords = lower.match(/[a-z0-9_.-]+/g) ?? []
  tokens.push(...asciiWords)

  const cjkRuns = lower.match(/[\u4e00-\u9fff]+/g) ?? []
  for (const run of cjkRuns) {
    if (run.length === 1) {
      tokens.push(run)
    } else {
      for (let i = 0; i < run.length - 1; i += 1) {
        tokens.push(run.slice(i, i + 2))
      }
    }
  }
  return tokens
}

function scoreLocalChunk(query: string, chunk: Document): number {
  const qTokens = tokenize(query)
  if (qTokens.length === 0) return 0

  const source =
    typeof chunk.metadata.source === 'string' ? chunk.metadata.source : ''
  const haystack = `${source}\n${chunk.pageContent}`.toLowerCase()
  let score = 0
  const seen = new Set<string>()
  for (const token of qTokens) {
    if (seen.has(token)) continue
    seen.add(token)
    if (haystack.includes(token)) {
      score += source.toLowerCase().includes(token) ? 3 : 1
    }
  }
  return score
}

async function isChromaReachable(): Promise<boolean> {
  try {
    const res = await fetch(`${config.chromaUrl}/api/v2/heartbeat`, {
      signal: AbortSignal.timeout(1200),
    })
    if (res.ok) return true
    const v1Res = await fetch(`${config.chromaUrl}/api/v1/heartbeat`, {
      signal: AbortSignal.timeout(1200),
    })
    return v1Res.ok
  } catch {
    return false
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0
  let normA = 0
  let normB = 0
  const len = Math.min(a.length, b.length)
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

let cachedMemoryVectors: Array<{ doc: Document; vector: number[] }> | null = null

async function retrieveViaMemoryEmbeddings(
  query: string,
  k: number,
): Promise<RetrievedChunk[]> {
  const { OpenAIEmbeddings } = await import('@langchain/openai')
  const embeddings = new OpenAIEmbeddings({
    apiKey: config.siliconflowKey,
    model: 'BAAI/bge-m3',
    configuration: { baseURL: 'https://api.siliconflow.cn/v1' },
  })

  if (!cachedMemoryVectors) {
    const chunks = await loadAndSplitKnowledgeDocs()
    if (chunks.length === 0) return []
    const vectors = await embeddings.embedDocuments(
      chunks.map((c) => c.pageContent),
    )
    cachedMemoryVectors = chunks.map((doc, idx) => ({
      doc,
      vector: vectors[idx] ?? [],
    }))
  }

  const queryVec = await embeddings.embedQuery(query)
  const scored = cachedMemoryVectors
    .map((item) => ({
      doc: item.doc,
      score: cosineSimilarity(queryVec, item.vector),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .filter((item) => item.score > 0.25)

  return scored.map((item) => ({
    pageContent: item.doc.pageContent,
    source:
      typeof item.doc.metadata.source === 'string'
        ? item.doc.metadata.source
        : '未知来源',
  }))
}

export async function retrieveLocalFallback(
  query: string,
  k = 3,
  dir?: string,
): Promise<RetrievedChunk[]> {
  const chunks = await loadAndSplitKnowledgeDocs(dir)
  if (chunks.length === 0) return []

  return chunks
    .map((doc) => ({ doc, score: scoreLocalChunk(query, doc) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((item) => ({
      pageContent: item.doc.pageContent,
      source:
        typeof item.doc.metadata.source === 'string'
          ? item.doc.metadata.source
          : '未知来源',
    }))
}

export async function retrieveKnowledge(
  query: string,
  k = 3,
): Promise<RetrievedChunk[]> {
  if (config.siliconflowKey && (await isChromaReachable())) {
    try {
      const [{ OpenAIEmbeddings }, { Chroma }] = await Promise.all([
        import('@langchain/openai'),
        import('@langchain/community/vectorstores/chroma'),
      ])
      const embeddings = new OpenAIEmbeddings({
        apiKey: config.siliconflowKey,
        model: 'BAAI/bge-m3',
        configuration: { baseURL: 'https://api.siliconflow.cn/v1' },
      })
      const store = new Chroma(embeddings, {
        collectionName: config.chromaCollection,
        url: config.chromaUrl,
      })
      const docs = await store.similaritySearch(query, k)
      if (docs.length > 0) {
        return docs.map((d) => ({
          pageContent: d.pageContent,
          source:
            typeof d.metadata.source === 'string'
              ? d.metadata.source
              : '未知来源',
        }))
      }
    } catch (err) {
      logger.warn(
        { err: err instanceof Error ? err.message : 'Chroma query failed' },
        'Chroma unavailable, falling back to local RAG retriever',
      )
    }
  }

  if (config.siliconflowKey) {
    try {
      const memResults = await retrieveViaMemoryEmbeddings(query, k)
      if (memResults.length > 0) return memResults
    } catch (err) {
      logger.warn(
        { err: err instanceof Error ? err.message : 'Memory embedding failed' },
        'Memory embedding failed, falling back to local chunk retriever',
      )
    }
  }

  return retrieveLocalFallback(query, k)
}
