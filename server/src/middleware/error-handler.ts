import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import type { ApiResponse } from '@shared'
import { ErrorCode } from '@shared'
import { ApiError } from '../errors/api-error'
import { logger } from '../logger'

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response<ApiResponse<null>>,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(err)
    return
  }

  const requestId =
    typeof res.locals.requestId === 'string' ? res.locals.requestId : undefined

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0]
    const msg = firstIssue
      ? `参数校验失败：${firstIssue.path.join('.') || 'body'} ${firstIssue.message}`
      : '参数校验失败'
    res.status(400).json({
      code: ErrorCode.VALIDATION_FAILED,
      msg,
      data: null,
    })
    return
  }

  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      code: err.code,
      msg: err.message,
      data: null,
    })
    return
  }

  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({
      code: ErrorCode.VALIDATION_FAILED,
      msg: '请求体不是合法的 JSON 格式',
      data: null,
    })
    return
  }

  logger.error(
    {
      requestId,
      method: req.method,
      path: req.path,
      err: err instanceof Error ? err.message : 'Unknown error',
    },
    'Unhandled server error',
  )

  res.status(500).json({
    code: ErrorCode.INTERNAL_ERROR,
    msg: '服务器内部错误',
    data: null,
  })
}
