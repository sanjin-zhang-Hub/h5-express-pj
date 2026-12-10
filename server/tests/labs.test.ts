import { describe, expect, it } from 'vitest'
import { buildSystemMessage, todayInShanghai } from '../src/features/chat/date'
import { safeCalculate } from '../src/features/chat/tools/calculator.tool'
import { runWebSearch } from '../src/features/chat/tools/search.tool'
import { queryWeather } from '../src/features/chat/tools/weather.tool'
import { retrieveLocalFallback } from '../src/features/rag/retriever'

describe('Five progressive labs unit tests', () => {
  it('Lab 1: formats Shanghai date accurately across UTC boundaries', () => {
    const formatted = todayInShanghai(new Date('2026-12-04T18:30:00Z'))
    expect(formatted).toContain('2026-12-05')
    expect(formatted).toContain('星期六')

    const sys = buildSystemMessage(new Date('2026-12-04T02:00:00Z'))
    expect(String(sys.content)).toContain('2026-12-04')
    expect(String(sys.content)).toContain('Asia/Shanghai')
  })

  it('Lab 2: calculator computes exact results and blocks unsafe input', () => {
    expect(safeCalculate('12345*6789')).toBe('12345*6789 = 83810205')
    expect(safeCalculate('17.5*0.23')).toBe('17.5*0.23 = 4.025')
    expect(safeCalculate('500*3*2')).toBe('500*3*2 = 3000')
    expect(safeCalculate('sqrt(3)')).toContain('1.732')
    expect(safeCalculate('import("fs")')).toContain('不支持的字符')
  })

  it('Lab 3: weather tool returns graceful fallback when key is missing', async () => {
    const out = await queryWeather('北京')
    expect(out).toContain('SENIVERSE_API_KEY')
  })

  it('Lab 4: search tool returns graceful fallback when keys are missing', async () => {
    const out = await runWebSearch('2026 诺贝尔物理学奖')
    expect(out).toContain('BOCHA_API_KEY')
  })

  it('Lab 5: RAG local retriever finds deployment plan and travel policy with source', async () => {
    const deployHits = await retrieveLocalFallback('项目部署方案 A', 2)
    expect(deployHits.length).toBeGreaterThan(0)
    expect(deployHits[0]?.source).toBe('项目部署方案.md')
    expect(deployHits[0]?.pageContent).toContain('CloudBase')

    const travelHits = await retrieveLocalFallback('差旅报销标准 住宿上限', 2)
    expect(travelHits.length).toBeGreaterThan(0)
    expect(travelHits[0]?.source).toBe('差旅报销标准.md')
    expect(travelHits[0]?.pageContent).toContain('500')
  })
})
