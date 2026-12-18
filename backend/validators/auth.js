import { z } from 'zod'

export const loginSchema = z.object({
  username: z.string({ error: 'Loginni kiriting.' }).trim().min(1, 'Loginni kiriting.').max(64, 'Login juda uzun.'),
  // Upper bound stops very long inputs from being hashed (bcrypt uses 72 bytes anyway).
  password: z.string({ error: 'Parolni kiriting.' }).min(1, 'Parolni kiriting.').max(256, 'Parol juda uzun.'),
})
