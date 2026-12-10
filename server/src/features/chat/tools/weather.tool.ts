import { tool } from '@langchain/core/tools'
import { z } from 'zod'
import { config } from '../../../config'
import { logger } from '../../../logger'

interface SeniverseNow {
  text?: string
  temperature?: string
  feels_like?: string
}

interface SeniverseResponse {
  results?: Array<{
    location?: { name?: string }
    now?: SeniverseNow
  }>
}

function normalizeCity(rawCity: string): string {
  return rawCity.trim().replace(/(市|省|自治区|特别行政区)$/u, '')
}

export async function queryWeather(rawCity: string): Promise<string> {
  const city = normalizeCity(rawCity)
  if (!city) {
    return '请提供具体的城市名称，例如北京、上海、深圳。'
  }
  if (!config.seniverseKey) {
    return '天气服务未配置（缺少 SENIVERSE_API_KEY），请在 server/.env 中配置心知天气 Key 后重试。'
  }

  const started = Date.now()
  const url =
    'https://api.seniverse.com/v3/weather/now.json' +
    `?key=${encodeURIComponent(config.seniverseKey)}` +
    `&location=${encodeURIComponent(city)}` +
    '&language=zh-Hans&unit=c'

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) })
    if (!res.ok) {
      logger.warn(
        { tool: 'get_weather', status: res.status, durationMs: Date.now() - started },
        'Weather API returned non-200',
      )
      return `天气服务暂时返回状态码 ${res.status}，请稍后再试。`
    }

    const data = (await res.json()) as SeniverseResponse
    const item = data.results?.[0]
    const now = item?.now
    if (!now || !now.text || !now.temperature) {
      return `没有查到「${city}」的实时天气，请确认城市名是否正确。`
    }

    const locationName = item?.location?.name ?? city
    const feelsLike = now.feels_like ? `（体感 ${now.feels_like}℃）` : ''
    logger.info(
      { tool: 'get_weather', ok: true, durationMs: Date.now() - started },
      'Weather fetched',
    )
    return `${locationName}实时天气：${now.text}，气温 ${now.temperature}℃${feelsLike}`
  } catch {
    logger.warn(
      { tool: 'get_weather', ok: false, durationMs: Date.now() - started },
      'Weather API timeout or network error',
    )
    return '天气服务查询超时或暂时不可用，请稍后再试。'
  }
}

export const weatherTool = tool(
  async ({ city }: { city: string }): Promise<string> => {
    return queryWeather(city)
  },
  {
    name: 'get_weather',
    description:
      '查询指定城市的实时天气。用户问冷不冷、热不热、温度、穿什么、带不带伞、是否下雨时必须优先使用本工具。' +
      '只查天气，不用于算术计算、公开新闻或内部知识库查询。',
    schema: z.object({
      city: z.string().describe('中文城市名，例如 北京、上海、深圳、广州'),
    }),
  },
)
