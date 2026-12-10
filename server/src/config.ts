import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:5173,http://127.0.0.1:5173'),
  DEEPSEEK_API_KEY: z.string().default(''),
  DEEPSEEK_BASE_URL: z.string().url().default('https://api.deepseek.com'),
  DEEPSEEK_MODEL: z.string().default('deepseek-chat'),
  CHAT_MOCK: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  SENIVERSE_API_KEY: z.string().default(''),
  BOCHA_API_KEY: z.string().default(''),
  TAVILY_API_KEY: z.string().default(''),
  SILICONFLOW_API_KEY: z.string().default(''),
  CHROMA_URL: z.string().url().default('http://localhost:8000'),
  CHROMA_COLLECTION: z.string().default('campus_knowledge'),
})

const parsed = envSchema.parse(process.env)

export interface AppConfig {
  port: number
  nodeEnv: 'development' | 'production' | 'test'
  corsOrigins: string[]
  chatMock: boolean
  deepseek: {
    apiKey: string
    baseURL: string
    model: string
  }
  seniverseKey: string
  bochaKey: string
  tavilyKey: string
  siliconflowKey: string
  chromaUrl: string
  chromaCollection: string
}

export const config: AppConfig = {
  port: parsed.PORT,
  nodeEnv: parsed.NODE_ENV,
  corsOrigins: parsed.CORS_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  chatMock: parsed.CHAT_MOCK,
  deepseek: {
    apiKey: parsed.DEEPSEEK_API_KEY,
    baseURL: parsed.DEEPSEEK_BASE_URL,
    model: parsed.DEEPSEEK_MODEL,
  },
  seniverseKey: parsed.SENIVERSE_API_KEY,
  bochaKey: parsed.BOCHA_API_KEY,
  tavilyKey: parsed.TAVILY_API_KEY,
  siliconflowKey: parsed.SILICONFLOW_API_KEY,
  chromaUrl: parsed.CHROMA_URL,
  chromaCollection: parsed.CHROMA_COLLECTION,
}
