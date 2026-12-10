import { OpenAIEmbeddings } from '@langchain/openai'
import { Chroma } from '@langchain/community/vectorstores/chroma'
import { config } from '../../config'
import { loadAndSplitKnowledgeDocs, resolveKnowledgeDir } from './retriever'

async function main(): Promise<void> {
  if (!config.siliconflowKey) {
    throw new Error(
      '缺少 SILICONFLOW_API_KEY，请先在 server/.env 中配置硅基流动 API Key 后再执行建库。',
    )
  }

  const knowledgeDir = resolveKnowledgeDir()
  const chunks = await loadAndSplitKnowledgeDocs(knowledgeDir)
  if (chunks.length === 0) {
    throw new Error(`在 ${knowledgeDir} 下未找到任何 .md 知识库文档`)
  }

  const embeddings = new OpenAIEmbeddings({
    apiKey: config.siliconflowKey,
    model: 'BAAI/bge-m3',
    configuration: { baseURL: 'https://api.siliconflow.cn/v1' },
  })

  await Chroma.fromDocuments(chunks, embeddings, {
    collectionName: config.chromaCollection,
    url: config.chromaUrl,
  })

  const uniqueSources = new Set(
    chunks.map((c) => String(c.metadata.source ?? '')),
  )
  console.log(
    `[RAG] 已写入 ${chunks.length} 个片段（来自 ${uniqueSources.size} 个文档）到 Chroma 集合 "${config.chromaCollection}" (${config.chromaUrl})`,
  )
}

main().catch((err: unknown) => {
  console.error('[RAG] 建库失败：', err instanceof Error ? err.message : err)
  process.exit(1)
})
