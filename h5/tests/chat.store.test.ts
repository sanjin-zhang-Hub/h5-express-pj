import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatStreamEvent } from '@shared'
import { useChatStore } from '@/stores/chat'

vi.mock('@/api/chat', () => ({
  streamChatRequest: vi.fn(),
}))

import { streamChatRequest } from '@/api/chat'

describe('useChatStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('accumulates delta frames and tool traces in order', async () => {
    vi.mocked(streamChatRequest).mockImplementation(async (_msgs, onEvent) => {
      const sequence: ChatStreamEvent[] = [
        { phase: 'start', delta: null, accumulated: '' },
        {
          phase: 'tool_call',
          delta: null,
          accumulated: '',
          toolCall: { name: 'calculator', args: { expression: '12345*6789' } },
        },
        {
          phase: 'tool_result',
          delta: null,
          accumulated: '',
          toolResult: {
            name: 'calculator',
            output: '12345*6789 = 83810205',
          },
        },
        { phase: 'delta', delta: '结果是 ', accumulated: '结果是 ' },
        { phase: 'delta', delta: '83810205', accumulated: '结果是 83810205' },
        { phase: 'done', delta: null, accumulated: '结果是 83810205' },
      ]
      for (const ev of sequence) {
        onEvent(ev)
      }
    })

    const store = useChatStore()
    await store.sendMessage('12345 * 6789')

    expect(store.messages).toHaveLength(2)
    expect(store.messages[0]?.role).toBe('user')
    expect(store.messages[1]?.content).toBe('结果是 83810205')
    expect(store.messages[1]?.streaming).toBe(false)
    expect(store.messages[1]?.tools).toHaveLength(1)
    expect(store.messages[1]?.tools[0]?.status).toBe('done')
  })

  it('surfaces readable error when stream fails', async () => {
    vi.mocked(streamChatRequest).mockRejectedValue(new Error('Failed to fetch'))
    const store = useChatStore()
    await store.sendMessage('你好')

    expect(store.lastError).toContain('网络错误')
    expect(store.messages[1]?.error).toContain('网络错误')
    expect(store.isStreaming).toBe(false)
  })
})
