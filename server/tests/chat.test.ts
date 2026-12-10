import request from 'supertest'
import { afterEach, describe, expect, it } from 'vitest'
import type { ChatStreamEvent } from '@shared'
import { ErrorCode } from '@shared'
import { createApp } from '../src/app'
import { config } from '../src/config'

function parseSseFrames(raw: string): ChatStreamEvent[] {
  return raw
    .split('\n\n')
    .map((block) =>
      block
        .split('\n')
        .find((line) => line.startsWith('data:')),
    )
    .filter((line): line is string => Boolean(line))
    .map((line) => JSON.parse(line.slice(5).trim()) as ChatStreamEvent)
}

describe('POST /api/chat SSE contract', () => {
  const app = createApp()
  const originalMock = config.chatMock

  afterEach(() => {
    config.chatMock = originalMock
  })

  it('streams start -> delta* -> done in mock mode', async () => {
    config.chatMock = true
    const res = await request(app)
      .post('/api/chat')
      .set('Content-Type', 'application/json')
      .send({ messages: [{ role: 'user', content: '你好' }] })

    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toContain('text/event-stream')
    const events = parseSseFrames(res.text)
    expect(events[0]?.phase).toBe('start')
    expect(events.some((e) => e.phase === 'delta')).toBe(true)
    expect(events[events.length - 1]?.phase).toBe('done')
  })

  it('returns 415 when Content-Type is not application/json', async () => {
    const res = await request(app)
      .post('/api/chat')
      .set('Content-Type', 'text/plain')
      .send('hello')

    expect(res.status).toBe(415)
    expect(res.body.code).toBe(ErrorCode.UNSUPPORTED_MEDIA_TYPE)
  })

  it('returns 400 when messages is missing', async () => {
    const res = await request(app)
      .post('/api/chat')
      .set('Content-Type', 'application/json')
      .send({})

    expect(res.status).toBe(400)
    expect(res.body.code).toBe(ErrorCode.VALIDATION_FAILED)
  })

  it('returns 400 when messages is empty array', async () => {
    const res = await request(app)
      .post('/api/chat')
      .set('Content-Type', 'application/json')
      .send({ messages: [] })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe(ErrorCode.VALIDATION_FAILED)
  })

  it('returns 405 for GET /api/chat', async () => {
    const res = await request(app).get('/api/chat')
    expect(res.status).toBe(405)
    expect(res.body.code).toBe(ErrorCode.METHOD_NOT_ALLOWED)
  })
})
