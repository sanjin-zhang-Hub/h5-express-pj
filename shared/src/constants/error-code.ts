export const ErrorCode = {
  OK: 0,
  VALIDATION_FAILED: 40001,
  METHOD_NOT_ALLOWED: 40002,
  UNSUPPORTED_MEDIA_TYPE: 40003,
  UNAUTHORIZED: 40100,
  FORBIDDEN: 40300,
  NOT_FOUND: 40401,
  CONFLICT: 40901,
  INTERNAL_ERROR: 50000,
} as const

export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode]
