import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { ErrorCode } from '@shared'
import { createApp } from '../src/app'

describe('Health & CORS & 404', () => {
  const app = createApp()

  it('GET /api/health returns 200 with uptimeSec and X-Request-Id', async () => {
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.headers['x-request-id']).toBeTruthy()
    expect(res.body.code).toBe(ErrorCode.OK)
    expect(res.body.msg).toBe('ok')
    expect(typeof res.body.data.uptimeSec).toBe('number')
  })

  it('OPTIONS /api/health returns 204 and echoes allowed Origin', async () => {
    const res = await request(app)
      .options('/api/health')
      .set('Origin', 'http://localhost:5173')
    expect(res.status).toBe(204)
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    )
  })

  it('OPTIONS /api/health omits ACAO header for untrusted Origin', async () => {
    const res = await request(app)
      .options('/api/health')
      .set('Origin', 'https://evil.example.com')
    expect(res.status).toBe(204)
    expect(res.headers['access-control-allow-origin']).toBeUndefined()
  })

  it('GET /api/not-exist returns 404 JSON with ErrorCode.NOT_FOUND', async () => {
    const res = await request(app).get('/api/not-exist')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({
      code: ErrorCode.NOT_FOUND,
      msg: '接口不存在',
      data: null,
    })
  })
})
