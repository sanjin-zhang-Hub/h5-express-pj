import { tool } from '@langchain/core/tools'
import { z } from 'zod'
import { config } from '../../../config'
import { logger } from '../../../logger'

interface BochaItem {
  name?: string
  summary?: string
  snippet?: string
  url?: string
}

interface BochaResponse {
  data?: {
    webPages?: {
      value?: BochaItem[]
    }
  }
}

interface TavilyItem {
  title?: string
  content?: string
  url?: string
}

interface TavilyResponse {
  results?: TavilyItem[]
}

async function searchWithBocha(query: string): Promise<string> {
  const res = await fetch('https://api.bochaai.com/v1/web-search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.bochaKey}`,
    },
    body: JSON.stringify({ query, summary: true, count: 5 }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) {
    return `搜索服务返回状态码 ${res.status}，请稍后再试。`
  }

  const json = (await res.json()) as BochaResponse
  const pages = json.data?.webPages?.value ?? []
  if (pages.length === 0) {
    return `没有搜到与「${query}」相关的公开网页结果。`
  }

  return pages
    .slice(0, 5)
    .map((p, i) => {
      const title = p.name ?? '无标题'
      const summary = (p.summary ?? p.snippet ?? '').slice(0, 300)
      const url = p.url ?? ''
      return `[${i + 1}] ${title}\n${summary}\n来源：${url}`
    })
    .join('\n\n')
}

async function searchWithTavily(query: string): Promise<string> {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      api_key: config.tavilyKey,
      query,
      max_results: 5,
      search_depth: 'basic',
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) {
    return `搜索服务返回状态码 ${res.status}，请稍后再试。`
  }

  const json = (await res.json()) as TavilyResponse
  const items = json.results ?? []
  if (items.length === 0) {
    return `没有搜到与「${query}」相关的公开网页结果。`
  }

  return items
    .slice(0, 5)
    .map((item, i) => {
      const title = item.title ?? '无标题'
      const content = (item.content ?? '').slice(0, 300)
      const url = item.url ?? ''
      return `[${i + 1}] ${title}\n${content}\n来源：${url}`
    })
    .join('\n\n')
}

export async function runWebSearch(rawQuery: string): Promise<string> {
  const query = rawQuery.trim()
  if (!query) {
    return '请提供要搜索的关键词。'
  }
  if (!config.bochaKey && !config.tavilyKey) {
    return '搜索服务未配置（请在 server/.env 中配置 BOCHA_API_KEY 或 TAVILY_API_KEY 后重试）。'
  }

  const started = Date.now()
  try {
    const result = config.bochaKey
      ? await searchWithBocha(query)
      : await searchWithTavily(query)
    logger.info(
      { tool: 'web_search', ok: true, durationMs: Date.now() - started },
      'Web search completed',
    )
    return result
  } catch {
    logger.warn(
      { tool: 'web_search', ok: false, durationMs: Date.now() - started },
      'Web search timeout or network error',
    )
    return '全网搜索超时或暂时不可用，请稍后再试。'
  }
}

export const searchTool = tool(
  async ({ query }: { query: string }): Promise<string> => {
    return runWebSearch(query)
  },
  {
    name: 'web_search',
    description:
      '联网搜索公开实时信息：新闻、赛事、奖项、股价、人物近况、最新事件。' +
      '当问题涉及“最近/最新/现在”且不属于天气（请用 get_weather）、也不属于内部私有资料（请用 search_knowledge）时使用。' +
      'query 请提炼为简短名词短语，不要传整句话。',
    schema: z.object({
      query: z
        .string()
        .describe('简短搜索词，例如“梅西 近况”“2026 诺贝尔物理学奖”'),
    }),
  },
)
