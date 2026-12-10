import type { BaseMessage } from '@langchain/core/messages'
import { config } from '../../config'
import { calculatorTool } from './tools/calculator.tool'
import { knowledgeTool } from './tools/knowledge.tool'
import { searchTool } from './tools/search.tool'
import { weatherTool } from './tools/weather.tool'

export interface AgentStreamChunkEvent {
  event: string
  name?: string
  data?: Record<string, unknown>
}

export interface ChatAgentRunner {
  streamEvents(
    messages: BaseMessage[],
    options: { recursionLimit: number; signal?: AbortSignal },
  ): AsyncIterable<AgentStreamChunkEvent>
}

export async function createChatAgent(): Promise<ChatAgentRunner> {
  const [{ ChatOpenAI }, { createAgent }] = await Promise.all([
    import('@langchain/openai'),
    import('langchain'),
  ])

  const deepseek = new ChatOpenAI({
    apiKey: config.deepseek.apiKey,
    model: config.deepseek.model,
    temperature: 0.3,
    streaming: true,
    configuration: {
      baseURL: config.deepseek.baseURL,
    },
  })

  const tools = [calculatorTool, weatherTool, searchTool, knowledgeTool]
  const agent = createAgent({
    model: deepseek,
    tools,
  })

  return {
    streamEvents(messages, options) {
      return agent.streamEvents(
        { messages },
        {
          version: 'v2',
          recursionLimit: options.recursionLimit,
          signal: options.signal,
        },
      )
    },
  }
}
