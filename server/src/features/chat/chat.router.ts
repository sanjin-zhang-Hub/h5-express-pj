import { Router } from 'express'
import { methodNotAllowedChat, postChat } from './chat.controller'

export function createChatRouter(): Router {
  const router = Router()
  router.post('/', postChat)
  router.all('/', methodNotAllowedChat)
  return router
}
