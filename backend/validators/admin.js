import { z } from 'zod'
import { queryFlag } from './common.js'

export const searchQuery = z.object({
  q: z.string({ error: 'Qidiruv so‘zini kiriting.' }).trim().min(2, 'Kamida 2 ta belgi kiriting.').max(100),
})

export const notificationListQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  unread: queryFlag,
  type: z.enum(['application', 'payment_due', 'debt', 'new_student', 'system']).optional(),
})

export const notificationReadBody = z.object({
  isRead: z.boolean({ error: 'isRead true yoki false bo‘lishi kerak.' }),
})
