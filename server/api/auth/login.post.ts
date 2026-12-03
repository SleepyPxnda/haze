import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db } from '../../db'
import { user } from '../../db/schema'

const loginSchema = z.object({
  name: z.string().trim().min(1),
  password: z.string().min(1),
})

export default defineEventHandler(async (event) => {
  const { name, password } = await readValidatedBody(event, loginSchema.parse)

  const [account] = await db.select().from(user).where(eq(user.name, name))
  const matches = account ? await verifyPassword(account.passwordHash, password) : false

  if (!account || !matches) {
    throw createError({ statusCode: 401, statusMessage: 'Name oder Passwort ist falsch.' })
  }

  await setUserSession(event, { user: { name: account.name } })
  return { ok: true }
})
