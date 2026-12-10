import type { ApiResponse, HealthResponse } from '@shared'
import { http } from './http'

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const res = await http.get<ApiResponse<HealthResponse>>('/health', { signal })
  return res.data.data
}
