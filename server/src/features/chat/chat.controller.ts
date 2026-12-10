import type { Request, Response } from 'express'
import { ErrorCode } from '@shared'
import { ApiError } from '../../errors/api-error'
import { chatRequestSchema } from './chat.schema'
import { streamChat } from './chat.service'

export async function postChat(req: Request, res: Response): Promise<void> {
  if (!req.is('application/json')) {
    throw new ApiError(
      415,
      ErrorCode.UNSUPPORTED_MEDIA_TYPE,
      '请求头 Content-Type 必须为 application/json',
    )
  }

  const input = chatRequestSchema.parse(req.body)

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  res.flushHeaders()

  const controller = new AbortController()
  res.on('close', () => {
    if (!res.writableEnded) {
      controller.abort()
    }
  })

  for await (const event of streamChat(input, controller.signal)) {
    if (res.writableEnded || controller.signal.aborted) break
    res.write(`data: ${JSON.stringify(event)}\n\n`)
  }

  if (!res.writableEnded) {
    res.end()
  }
}

export function methodNotAllowedChat(_req: Request, _res: Response): void {
  throw new ApiError(
    405,
    ErrorCode.METHOD_NOT_ALLOWED,
    '仅支持 POST /api/chat',
  )
}
