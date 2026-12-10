<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { fetchHealth } from '@/api/health'

type HealthStatus = 'idle' | 'loading' | 'ok' | 'error'

const status = ref<HealthStatus>('idle')
const uptimeSec = ref<number | null>(null)
const errorText = ref<string>('')

async function checkConnection(): Promise<void> {
  status.value = 'loading'
  errorText.value = ''
  try {
    const data = await fetchHealth()
    uptimeSec.value = data.uptimeSec
    status.value = 'ok'
  } catch (err) {
    status.value = 'error'
    errorText.value = err instanceof Error ? err.message : '连接失败'
  }
}

onMounted(() => {
  void checkConnection()
})
</script>

<template>
  <button
    type="button"
    class="health-capsule"
    :class="`is-${status}`"
    :disabled="status === 'loading'"
    aria-label="测试前后端连接"
    @click="checkConnection"
  >
    <span class="dot" />
    <span v-if="status === 'loading'">连接检测中…</span>
    <span v-else-if="status === 'ok'">后端已运行 {{ uptimeSec }} 秒</span>
    <span v-else-if="status === 'error'">连接失败（点此重试）</span>
    <span v-else>测试前后端连接</span>
  </button>
</template>

<style scoped>
.health-capsule {
  display: inline-flex;
  align-items: center;
  gap: var(--space-xs);
  min-height: var(--touch-min);
  padding: 0 var(--space-md);
  border-radius: var(--radius-pill);
  border: 1px solid var(--border-subtle);
  background: var(--bg-surface);
  color: var(--text-primary);
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}

.health-capsule:hover:not(:disabled) {
  border-color: var(--accent-primary);
}

.health-capsule:disabled {
  opacity: 0.7;
  cursor: wait;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--text-muted);
}

.is-ok .dot {
  background: var(--accent-ok);
}

.is-loading .dot {
  background: var(--accent-warn);
}

.is-error .dot {
  background: var(--accent-primary);
}
</style>
