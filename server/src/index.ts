import { createApp } from './app'
import { config } from './config'
import { logger } from './logger'

const app = createApp()

const server = app.listen(config.port, () => {
  logger.info(
    {
      port: config.port,
      nodeEnv: config.nodeEnv,
      chatMock: config.chatMock,
      hasDeepSeekKey: Boolean(config.deepseek.apiKey),
      hasWeatherKey: Boolean(config.seniverseKey),
      hasSearchKey: Boolean(config.bochaKey || config.tavilyKey),
      hasSiliconFlowKey: Boolean(config.siliconflowKey),
    },
    'h5-express server started',
  )

  if (!config.deepseek.apiKey && !config.chatMock) {
    logger.warn(
      'DEEPSEEK_API_KEY is empty. Copy server/.env.example to server/.env and fill in DEEPSEEK_API_KEY (or set CHAT_MOCK=true for offline demo).',
    )
  }
})

function shutdown(signal: string): void {
  logger.info({ signal }, 'Shutting down server gracefully')
  server.close(() => {
    logger.info('HTTP server closed')
    process.exit(0)
  })
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
