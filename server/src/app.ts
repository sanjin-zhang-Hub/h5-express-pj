import express, { type Express } from 'express'
import type { ApiResponse } from '@shared'
import { ErrorCode } from '@shared'
import { config } from './config'
import { createChatRouter } from './features/chat/chat.router'
import { createHealthRouter } from './features/health/health.router'
import { errorHandler } from './middleware/error-handler'
import { requestIdMiddleware } from './middleware/request-id'

export function createApp(): Express {
  const app = express()

  app.use(requestIdMiddleware)

  // Hand-written CORS middleware reading whitelist from CORS_ORIGIN
  app.use((req, res, next) => {
    const origin = req.headers.origin
    if (origin && config.corsOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Vary', 'Origin')
    }
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, DELETE, PATCH, OPTIONS',
    )
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization, X-Request-Id',
    )
    res.setHeader('Access-Control-Max-Age', '86400')
    if (req.method === 'OPTIONS') {
      res.status(204).end()
      return
    }
    next()
  })

  app.use(express.json({ limit: '1mb' }))

  app.use('/api/health', createHealthRouter())
  app.use('/api/chat', createChatRouter())

  // 404 JSON fallback (after all routes, before error handler)
  app.use((_req, res) => {
    const body: ApiResponse<null> = {
      code: ErrorCode.NOT_FOUND,
      msg: '接口不存在',
      data: null,
    }
    res.status(404).json(body)
  })

  app.use(errorHandler)

  return app
}
