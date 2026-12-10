import {
  AIMessage,
  HumanMessage,
  SystemMessage,
} from '@langchain/core/messages'
import type { ChatMessage, ChatRequest, ChatStreamEvent } from '@shared'
import { config } from '../../config'
import { logger } from '../../logger'
import { createChatAgent } from './agent.service'
import { buildSystemMessage, todayInShanghai } from './date'
import { safeCalculate } from './tools/calculator.tool'
import { retrieveKnowledge } from '../rag/retriever'

function toLangChainMessages(
  messages: ChatMessage[],
): Array<SystemMessage | HumanMessage | AIMessage> {
  return messages.map((m) => {
    if (m.role === 'system') return new SystemMessage(m.content)
    if (m.role === 'assistant') return new AIMessage(m.content)
    return new HumanMessage(m.content)
  })
}

function extractChunkText(chunk: unknown): string {
  if (!chunk || typeof chunk !== 'object') return ''
  const content = (chunk as { content?: unknown }).content
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part) {
          const text = (part as { text?: unknown }).text
          return typeof text === 'string' ? text : ''
        }
        return ''
      })
      .join('')
  }
  return ''
}

function formatToolOutput(output: unknown): string {
  if (typeof output === 'string') return output
  if (output && typeof output === 'object' && 'content' in output) {
    const content = (output as { content?: unknown }).content
    if (typeof content === 'string') return content
  }
  try {
    return JSON.stringify(output)
  } catch {
    return String(output)
  }
}

function normalizeToolArgs(input: unknown): Record<string, unknown> {
  if (input && typeof input === 'object' && !Array.isArray(input)) {
    return input as Record<string, unknown>
  }
  return { input: String(input ?? '') }
}

async function* streamMockChat(
  req: ChatRequest,
): AsyncGenerator<ChatStreamEvent> {
  yield { phase: 'start', delta: null, accumulated: '' }
  const lastUser = [...req.messages].reverse().find((m) => m.role === 'user')
  const question = lastUser?.content ?? ''

  let reply = `你好！我是校园 AI 助手（当前处于本地模拟模式，北京时间：${todayInShanghai()}）。在 server/.env 中填入 DEEPSEEK_API_KEY 并将 CHAT_MOCK 设为 false 即可切换为真实 DeepSeek Agent。`

  if (/今天|几号|星期|日期|几点/.test(question)) {
    const now = new Date()
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    reply = `当前北京时间是 ${todayInShanghai(now)}（Asia/Shanghai）。明天是 ${todayInShanghai(tomorrow).slice(0, 15)}。`
  } else if (/平方根/.test(question)) {
    const numMatch = question.match(/[\d.]+/)
    const expr = numMatch ? `sqrt(${numMatch[0]})` : 'sqrt(3)'
    const calcResult = safeCalculate(expr)
    yield {
      phase: 'tool_call',
      delta: null,
      accumulated: '',
      toolCall: { name: 'calculator', args: { expression: expr } },
    }
    yield {
      phase: 'tool_result',
      delta: null,
      accumulated: '',
      toolResult: { name: 'calculator', output: calcResult },
    }
    reply = `已调用 calculator 工具得到精确结果：${calcResult}`
  } else if (/([\d.]+)\s*的\s*([\d.]+)%/.test(question)) {
    const match = question.match(/([\d.]+)\s*的\s*([\d.]+)%/)
    const expr = match ? `${match[1]}*${Number(match[2]) / 100}` : '17.5*0.23'
    const calcResult = safeCalculate(expr)
    yield {
      phase: 'tool_call',
      delta: null,
      accumulated: '',
      toolCall: { name: 'calculator', args: { expression: expr } },
    }
    yield {
      phase: 'tool_result',
      delta: null,
      accumulated: '',
      toolResult: { name: 'calculator', output: calcResult },
    }
    reply = `已调用 calculator 工具得到精确结果：${calcResult}`
  } else if (/[\d.]+\s*[×*x/+\-^]\s*[\d.]+/.test(question)) {
    const normalized = question
      .replace(/×/g, '*')
      .replace(/÷/g, '/')
      .match(/[\d.+\-*/()^%\s]+/)?.[0]
      ?.trim()
    if (normalized) {
      const calcResult = safeCalculate(normalized)
      yield {
        phase: 'tool_call',
        delta: null,
        accumulated: '',
        toolCall: { name: 'calculator', args: { expression: normalized } },
      }
      yield {
        phase: 'tool_result',
        delta: null,
        accumulated: '',
        toolResult: { name: 'calculator', output: calcResult },
      }
      reply = `已调用计算器工具得到精确结果：${calcResult}`
    }
  } else if (/部署|报销|运维|校园网|Wi-Fi/i.test(question)) {
    yield {
      phase: 'tool_call',
      delta: null,
      accumulated: '',
      toolCall: { name: 'search_knowledge', args: { query: question } },
    }
    const docs = await retrieveKnowledge(question, 2)
    const toolText =
      docs.length > 0
        ? docs.map((d) => `来源：${d.source}\n${d.pageContent}`).join('\n\n')
        : '知识库中没有找到相关内容。'
    yield {
      phase: 'tool_result',
      delta: null,
      accumulated: '',
      toolResult: { name: 'search_knowledge', output: toolText },
    }
    reply =
      docs.length > 0
        ? `根据内部知识库【${docs[0].source}】：\n${docs[0].pageContent.slice(0, 260)}`
        : '知识库中未检索到相关内容。'
  }

  let acc = ''
  const step = 6
  for (let i = 0; i < reply.length; i += step) {
    const piece = reply.slice(i, i + step)
    acc += piece
    yield { phase: 'delta', delta: piece, accumulated: acc }
  }
  yield { phase: 'done', delta: null, accumulated: acc }
}

export async function* streamChat(
  req: ChatRequest,
  signal?: AbortSignal,
): AsyncGenerator<ChatStreamEvent> {
  if (config.chatMock) {
    yield* streamMockChat(req)
    return
  }

  if (!config.deepseek.apiKey) {
    yield { phase: 'start', delta: null, accumulated: '' }
    yield {
      phase: 'error',
      delta: null,
      accumulated: '',
      error:
        '服务端未配置 DEEPSEEK_API_KEY。请在 server/.env 中填入有效 Key（或设置 CHAT_MOCK=true 体验离线模拟模式）后重启后端。',
    }
    return
  }

  const withSystem = [
    buildSystemMessage(),
    ...toLangChainMessages(req.messages),
  ]

  logger.info(
    {
      messageCount: req.messages.length,
      date: todayInShanghai().slice(0, 10),
    },
    'Starting chat agent stream',
  )

  yield { phase: 'start', delta: null, accumulated: '' }

  let accumulated = ''
  try {
    const agent = await createChatAgent()
    const events = agent.streamEvents(withSystem, {
      recursionLimit: 8,
      signal,
    })

    for await (const ev of events) {
      if (signal?.aborted) break

      if (ev.event === 'on_tool_start' && ev.name) {
        const args = normalizeToolArgs(ev.data?.input)
        logger.info({ tool: ev.name }, 'Agent tool_call started')
        yield {
          phase: 'tool_call',
          delta: null,
          accumulated,
          toolCall: { name: ev.name, args },
        }
      } else if (ev.event === 'on_tool_end' && ev.name) {
        const output = formatToolOutput(ev.data?.output).slice(0, 2000)
        logger.info({ tool: ev.name }, 'Agent tool_result received')
        yield {
          phase: 'tool_result',
          delta: null,
          accumulated,
          toolResult: { name: ev.name, output },
        }
      } else if (ev.event === 'on_chat_model_stream') {
        const text = extractChunkText(ev.data?.chunk)
        if (text) {
          accumulated += text
          yield {
            phase: 'delta',
            delta: text,
            accumulated,
          }
        }
      }
    }

    if (!signal?.aborted) {
      yield { phase: 'done', delta: null, accumulated }
    }
  } catch (err) {
    if (signal?.aborted) return
    const message =
      err instanceof Error ? err.message : '模型调用失败，请稍后重试'
    logger.error({ err: message }, 'Chat stream failed')
    yield {
      phase: 'error',
      delta: null,
      accumulated,
      error: 'AI 服务调用失败，请检查 DEEPSEEK_API_KEY 或网络连接后重试。',
    }
  }
}
