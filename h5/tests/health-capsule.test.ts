import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import HealthCapsule from '@/components/HealthCapsule.vue'

vi.mock('@/api/health', () => ({
  fetchHealth: vi.fn(),
}))

import { fetchHealth } from '@/api/health'

describe('HealthCapsule', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows uptimeSec when health check succeeds', async () => {
    vi.mocked(fetchHealth).mockResolvedValue({ uptimeSec: 42 })
    const wrapper = mount(HealthCapsule)
    await flushPromises()
    expect(wrapper.text()).toContain('后端已运行 42 秒')
  })

  it('shows retry prompt when health check fails', async () => {
    vi.mocked(fetchHealth).mockRejectedValue(new Error('Network Error'))
    const wrapper = mount(HealthCapsule)
    await flushPromises()
    expect(wrapper.text()).toContain('连接失败')
  })
})
