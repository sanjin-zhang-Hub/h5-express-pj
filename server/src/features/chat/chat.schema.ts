import { z } from 'zod'

export const chatMessageSchema = z.object({
  role: z.enum(['system', 'user', 'assistant']),
  content: z.string().trim().min(1, '消息内容不能为空').max(8000, '单条消息过长'),
})

export const chatRequestSchema = z.object({
  messages: z
    .array(chatMessageSchema)
    .min(1, 'messages 不能为空数组')
    .max(50, '单次最多携带 50 条历史消息'),
})
