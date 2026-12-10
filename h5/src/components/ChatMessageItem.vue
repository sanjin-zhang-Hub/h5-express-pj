<script setup lang="ts">
import type { UiChatMessage } from '@/stores/chat'

defineProps<{
  message: UiChatMessage
}>()

const TOOL_LABELS: Record<string, string> = {
  calculator: '精确计算',
  get_weather: '实时天气',
  web_search: '全网搜索',
  search_knowledge: '私有知识库 (RAG)',
}

function getToolLabel(name: string): string {
  return TOOL_LABELS[name] ?? name
}
</script>

<template>
  <article class="msg-row" :class="`is-${message.role}`">
    <div class="bubble">
      <div v-if="message.tools.length > 0" class="tool-list">
        <details
          v-for="tool in message.tools"
          :key="tool.id"
          class="tool-card"
          open
        >
          <summary class="tool-summary">
            <span class="tool-badge">
              {{ tool.status === 'running' ? 'tool_call · 执行中' : 'tool_call · 已完成' }}
            </span>
            <span class="tool-name">{{ tool.name }}（{{ getToolLabel(tool.name) }}）</span>
            <code class="tool-args">{{ JSON.stringify(tool.args) }}</code>
          </summary>
          <pre v-if="tool.output" class="tool-output">tool_result: {{ tool.output }}</pre>
        </details>
      </div>

      <div class="msg-body">
        <span class="msg-text">{{ message.content }}</span>
        <span v-if="message.streaming" class="cursor" aria-hidden="true">▌</span>
      </div>

      <p v-if="message.error" class="msg-error">{{ message.error }}</p>
    </div>
  </article>
</template>

<style scoped>
.msg-row {
  display: flex;
  margin-bottom: var(--space-md);
}

.msg-row.is-user {
  justify-content: flex-end;
}

.msg-row.is-assistant {
  justify-content: flex-start;
}

.bubble {
  max-width: 82%;
  padding: var(--space-sm) var(--space-md);
  border-radius: var(--radius-md);
  word-break: break-word;
}

.is-user .bubble {
  background: var(--bg-user-bubble);
  color: var(--text-primary);
  border-bottom-right-radius: 4px;
}

.is-assistant .bubble {
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  border-bottom-left-radius: 4px;
}

.msg-body {
  white-space: pre-wrap;
  font-size: 15px;
}

.cursor {
  display: inline-block;
  margin-left: 2px;
  color: var(--accent-primary);
  animation: blink 1s steps(2, start) infinite;
}

@keyframes blink {
  to {
    visibility: hidden;
  }
}

.tool-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-xs);
  margin-bottom: var(--space-sm);
}

.tool-card {
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  padding: var(--space-xs) var(--space-sm);
  font-size: 12px;
}

.tool-summary {
  display: flex;
  align-items: center;
  gap: var(--space-xs);
  cursor: pointer;
  color: var(--text-secondary);
}

.tool-badge {
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(209, 73, 63, 0.2);
  color: var(--text-primary);
  font-size: 12px;
}

.tool-name {
  font-weight: 600;
  color: var(--text-primary);
}

.tool-args {
  font-family: var(--font-mono);
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-output {
  margin: var(--space-xs) 0 0;
  padding: var(--space-xs);
  background: var(--bg-page);
  border-radius: 6px;
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 12px;
  white-space: pre-wrap;
  max-height: 180px;
  overflow-y: auto;
}

.msg-error {
  margin: var(--space-xs) 0 0;
  color: #ff8f87;
  font-size: 13px;
}
</style>
