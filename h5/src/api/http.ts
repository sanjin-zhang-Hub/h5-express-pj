import axios, { AxiosError } from 'axios'
import type { ApiResponse } from '@shared'
import { ErrorCode } from '@shared'

export class ApiClientError extends Error {
  public readonly code: number

  constructor(code: number, message: string) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
  }
}

function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `req-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,
})

http.interceptors.request.use((config) => {
  config.headers.set('X-Request-Id', generateRequestId())
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

http.interceptors.response.use(
  (response) => {
    const body = response.data as ApiResponse<unknown>
    if (!body || typeof body.code !== 'number') {
      return Promise.reject(
        new ApiClientError(ErrorCode.INTERNAL_ERROR, '服务端响应格式异常'),
      )
    }
    if (body.code !== ErrorCode.OK) {
      return Promise.reject(
        new ApiClientError(body.code, body.msg || '业务请求失败'),
      )
    }
    return response
  },
  (error: AxiosError<ApiResponse<unknown>>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
    }
    const code = error.response?.data?.code ?? ErrorCode.INTERNAL_ERROR
    const msg = error.response?.data?.msg ?? error.message ?? '网络请求失败'
    return Promise.reject(new ApiClientError(code, msg))
  },
)
