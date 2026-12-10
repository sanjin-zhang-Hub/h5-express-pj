import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { ChatMessage, ChatStreamEvent } from '@shared'
import { streamChatRequest } from '@/api/chat'

export interface ToolTraceItem {
  id: string
  name: string
  args: Record<string, unknown>
  output?: string
  status: 'running' | 'done'
}

export interface UiChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  streaming?: boolean
  error?: string
  tools: ToolTraceItem[]
}

let seq = 0
function nextId(prefix: string): string {
  seq += 1
  return `${prefix}-${Date.now()}-${seq}`
}

export const useChatStore = defineStore('chat', () => {
  const messages = ref<UiChatMessage[]>([])
  const isStreaming = ref(false)
  const lastError = ref<string | null>(null)
  let activeController: AbortController | null = null

  const isEmpty = computed(() => messages.value.length === 0)

  function stopStreaming(): void {
    if (activeController) {
      activeController.abort()
      activeController = null
    }
    const last = messages.value[messages.value.length - 1]
    if (last && last.streaming) {
      last.streaming = false
    }
    isStreaming.value = false
  }

  function clearMessages(): void {
    stopStreaming()
    messages.value = []
    lastError.value = null
  }

  async function sendMessage(rawText: string): Promise<void> {
    const content = rawText.trim()
    if (!content || isStreaming.value) return

    lastError.value = null
    messages.value.push({
      id: nextId('user'),
      role: 'user',
      content,
      tools: [],
    })

    const payload: ChatMessage[] = messages.value
      .filter((m) => m.content.trim().length > 0)
      .map((m) => ({ role: m.role, content: m.content }))

    const assistantMsg: UiChatMessage = {
      id: nextId('assistant'),
      role: 'assistant',
      content: '',
      streaming: true,
      tools: [],
    }
    messages.value.push(assistantMsg)
    isStreaming.value = true

    const controller = new AbortController()
    activeController = controller

    const handleEvent = (ev: ChatStreamEvent): void => {
      const target = messages.value.find((m) => m.id === assistantMsg.id)
      if (!target) return

      if (ev.phase === 'tool_call' && ev.toolCall) {
        target.tools.push({
          id: nextId('tool'),
          name: ev.toolCall.name,
          args: ev.toolCall.args,
          status: 'running',
        })
      } else if (ev.phase === 'tool_result' && ev.toolResult) {
        const running = [...target.tools]
          .reverse()
          .find(
            (t) => t.name === ev.toolResult?.name && t.status === 'running',
          )
        if (running) {
          running.output = ev.toolResult.output
          running.status = 'done'
        } else {
          target.tools.push({
            id: nextId('tool'),
            name: ev.toolResult.name,
            args: {},
            output: ev.toolResult.output,
            status: 'done',
          })
        }
      } else if (ev.phase === 'delta' && ev.delta) {
        target.content += ev.delta
      } else if (ev.phase === 'done') {
        target.streaming = false
      } else if (ev.phase === 'error') {
        target.streaming = false
        target.error = ev.error || '服务端返回错误，请稍后重试'
        lastError.value = target.error
      }
    }

    try {
      await streamChatRequest(payload, handleEvent, controller.signal)
    } catch (err) {
      if (controller.signal.aborted) return
      const target = messages.value.find((m) => m.id === assistantMsg.id)
      const msg =
        err instanceof Error ? `网络错误：${err.message}` : '网络错误，请检查后端服务是否启动'
      if (target) {
        target.error = msg
        target.streaming = false
      }
      lastError.value = msg
    } finally {
      const target = messages.value.find((m) => m.id === assistantMsg.id)
      if (target) {
        target.streaming = false
      }
      if (activeController === controller) {
        activeController = null
      }
      isStreaming.value = false
    }
  }

  return {
    messages,
    isStreaming,
    isEmpty,
    lastError,
    sendMessage,
    stopStreaming,
    clearMessages,
  }
})
