import type { ErrorCodeValue } from '@shared'

export class ApiError extends Error {
  public readonly statusCode: number
  public readonly code: ErrorCodeValue

  constructor(statusCode: number, code: ErrorCodeValue, message: string) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
  }
}
