export type ChatRole = 'system' | 'user' | 'assistant'

export interface ChatMessage {
  role: ChatRole
  content: string
}

export interface ChatRequest {
  messages: ChatMessage[]
}

export type ChatPhase =
  | 'start'
  | 'delta'
  | 'tool_call'
  | 'tool_result'
  | 'done'
  | 'error'

export interface ToolCallPayload {
  name: string
  args: Record<string, unknown>
}

export interface ToolResultPayload {
  name: string
  output: string
}

export interface ChatStreamEvent {
  phase: ChatPhase
  delta: string | null
  accumulated: string
  toolCall?: ToolCallPayload
  toolResult?: ToolResultPayload
  error?: string
}
