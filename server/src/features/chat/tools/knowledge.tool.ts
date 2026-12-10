import { tool } from '@langchain/core/tools'
import { z } from 'zod'
import { logger } from '../../../logger'
import { retrieveKnowledge } from '../../rag/retriever'

export const knowledgeTool = tool(
  async ({ query }: { query: string }): Promise<string> => {
    const started = Date.now()
    try {
      const docs = await retrieveKnowledge(query, 3)
      if (docs.length === 0) {
        return '知识库中没有找到相关内容，请如实告知用户未找到，切勿编造。'
      }
      logger.info(
        { tool: 'search_knowledge', hits: docs.length, durationMs: Date.now() - started },
        'Knowledge base retrieved',
      )
      return docs
        .map(
          (d, i) => `【片段 ${i + 1}】来源：${d.source}\n${d.pageContent}`,
        )
        .join('\n\n---\n\n')
    } catch {
      logger.warn(
        { tool: 'search_knowledge', ok: false, durationMs: Date.now() - started },
        'Knowledge base retrieval failed',
      )
      return '知识库暂时不可用，请稍后再试。'
    }
  },
  {
    name: 'search_knowledge',
    description:
      '检索校内/项目内部私有知识库，适用于项目部署方案（方案 A / 方案 B）、差旅报销标准、服务器运维命令、校园网络使用手册等内部资料。' +
      '公开新闻或实时天气不要用本工具。',
    schema: z.object({
      query: z
        .string()
        .describe('检索关键词或短句，例如“部署方案 A”“差旅报销标准”“校园 Wi-Fi”'),
    }),
  },
)
