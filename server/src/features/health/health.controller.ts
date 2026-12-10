import type { Request, Response } from 'express'
import type { ApiResponse, HealthResponse } from '@shared'
import { ErrorCode } from '@shared'
import { logger } from '../../logger'

const startedAt = Date.now()

export function getHealth(
  _req: Request,
  res: Response<ApiResponse<HealthResponse>>,
): void {
  const uptimeSec = Math.max(0, Math.round((Date.now() - startedAt) / 1000))
  logger.info(
    { requestId: res.locals.requestId, uptimeSec },
    'Health check requested',
  )
  res.json({
    code: ErrorCode.OK,
    msg: 'ok',
    data: { uptimeSec },
  })
}
