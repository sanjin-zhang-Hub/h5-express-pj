<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import ChatMessageItem from '@/components/ChatMessageItem.vue'
import HealthCapsule from '@/components/HealthCapsule.vue'
import { useChatStore } from '@/stores/chat'

const chatStore = useChatStore()
const draft = ref('')
const listRef = ref<HTMLElement | null>(null)
const userScrolledUp = ref(false)

const QUICK_PROMPTS = [
  { label: '第5题 · 回答日期', text: '今天几号？明天星期几？现在几点？' },
  { label: '第4题 · 乘法计算', text: '12345 × 6789 等于多少？' },
  { label: '第4题 · 百分比计算', text: '17.5 的 23% 是多少？' },
  { label: '第4题 · 平方根计算', text: '3 的平方根是多少？' },
  { label: '实验三 · 实时天气', text: '北京今天冷吗？需要带伞吗？' },
  { label: '实验五 · 私有知识库', text: '我们项目的部署方案 A 是什么？' },
] as const

function handleScroll(): void {
  const el = listRef.value
  if (!el) return
  const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight
  userScrolledUp.value = distanceToBottom > 60
}

function scrollToBottom(): void {
  const el = listRef.value
  if (!el || userScrolledUp.value) return
  el.scrollTop = el.scrollHeight
}

watch(
  () => chatStore.messages,
  async () => {
    await nextTick()
    scrollToBottom()
  },
  { deep: true },
)

async function handleSend(): Promise<void> {
  const text = draft.value.trim()
  if (!text || chatStore.isStreaming) return
  draft.value = ''
  userScrolledUp.value = false
  await chatStore.sendMessage(text)
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    void handleSend()
  }
}

function useQuickPrompt(text: string): void {
  if (chatStore.isStreaming) return
  draft.value = text
  void handleSend()
}
</script>

<template>
  <div class="page-shell">
    <header class="top-bar">
      <div class="brand">
        <h1 class="brand-title">校园 AI 助手</h1>
        <p class="brand-sub">DeepSeek · LangChain · Agent · RAG</p>
      </div>
      <div class="top-actions">
        <HealthCapsule />
        <el-button
          v-if="!chatStore.isEmpty"
          size="small"
          plain
          class="clear-btn"
          @click="chatStore.clearMessages()"
        >
          清空对话
        </el-button>
      </div>
    </header>

    <main ref="listRef" class="chat-stream" @scroll="handleScroll">
      <section v-if="chatStore.isEmpty" class="empty-state">
        <h2 class="empty-title">一个大脑，四只手</h2>
        <p class="empty-desc">
          已接入日期注入、精确计算、实时天气、全网搜索与私有知识库（RAG）。点击下方示例即可逐项验收：
        </p>
        <div class="prompt-grid">
          <button
            v-for="item in QUICK_PROMPTS"
            :key="item.label"
            type="button"
            class="prompt-card"
            @click="useQuickPrompt(item.text)"
          >
            <span class="prompt-tag">{{ item.label }}</span>
            <span class="prompt-text">{{ item.text }}</span>
          </button>
        </div>
      </section>

      <div v-else class="message-list">
        <ChatMessageItem
          v-for="msg in chatStore.messages"
          :key="msg.id"
          :message="msg"
        />
      </div>
    </main>

    <footer class="composer-bar">
      <form class="composer-form" @submit.prevent="handleSend">
        <label for="chat-input" class="sr-only">输入你的问题</label>
        <textarea
          id="chat-input"
          v-model="draft"
          rows="1"
          class="composer-input"
          placeholder="输入问题，Enter 发送，Shift + Enter 换行…"
          :disabled="chatStore.isStreaming"
          @keydown="handleKeydown"
        />
        <el-button
          v-if="chatStore.isStreaming"
          type="danger"
          class="send-btn"
          aria-label="停止生成"
          @click="chatStore.stopStreaming()"
        >
          停止
        </el-button>
        <el-button
          v-else
          type="primary"
          native-type="submit"
          class="send-btn"
          aria-label="发送消息"
          :disabled="draft.trim().length === 0"
        >
          发送
        </el-button>
      </form>
    </footer>
  </div>
</template>

<style scoped>
.page-shell {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  max-width: var(--content-max);
  margin: 0 auto;
  padding: 0 var(--space-md);
}

.top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-sm);
  padding: var(--space-md) 0;
  border-bottom: 1px solid var(--border-subtle);
  flex-wrap: wrap;
}

.brand-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 20px;
  font-weight: 700;
}

.brand-sub {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--text-secondary);
}

.top-actions {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
}

.clear-btn {
  min-height: var(--touch-min);
}

.chat-stream {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-lg) 0;
}

.empty-state {
  padding: var(--space-md) 0;
}

.empty-title {
  margin: 0 0 var(--space-xs);
  font-family: var(--font-serif);
  font-size: 22px;
}

.empty-desc {
  margin: 0 0 var(--space-lg);
  color: var(--text-secondary);
  font-size: 14px;
}

.prompt-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: var(--space-sm);
}

.prompt-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-height: var(--touch-min);
  padding: var(--space-sm) var(--space-md);
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s ease, transform 0.15s ease;
}

.prompt-card:hover {
  border-color: var(--accent-primary);
  transform: translateY(-1px);
}

.prompt-tag {
  font-size: 12px;
  color: var(--accent-primary);
  font-weight: 600;
}

.prompt-text {
  font-size: 13px;
  color: var(--text-secondary);
}

.composer-bar {
  padding: var(--space-sm) 0 calc(var(--space-md) + env(safe-area-inset-bottom));
  border-top: 1px solid var(--border-subtle);
}

.composer-form {
  display: flex;
  align-items: flex-end;
  gap: var(--space-sm);
}

.composer-input {
  flex: 1;
  min-height: var(--touch-min);
  max-height: 140px;
  padding: 10px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-family: inherit;
  font-size: 15px;
  resize: none;
}

.composer-input:focus {
  outline: none;
  border-color: var(--accent-primary);
}

.send-btn {
  min-height: var(--touch-min);
  min-width: 76px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
</style>
