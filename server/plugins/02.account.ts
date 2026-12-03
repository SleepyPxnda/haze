import { eq } from 'drizzle-orm'
import { validateAccountCredentials } from '#shared/utils/credentials'
import { db } from '../db'
import { runMigrations } from '../db/migrate'
import { user } from '../db/schema'

export default defineNitroPlugin(async () => {
  await runMigrations()

  const { valid, name } = validateAccountCredentials(process.env.HAZE_USERNAME, process.env.HAZE_PASSWORD)

  if (!valid) {
    console.error('[haze] HAZE_USERNAME und HAZE_PASSWORD fehlen oder sind ungültig – kein Konto eingerichtet.')
    return
  }

  const password = process.env.HAZE_PASSWORD!
  const [existing] = await db.select().from(user).where(eq(user.name, name))

  if (!existing) {
    await db.insert(user).values({ name, passwordHash: await hashPassword(password) })
    console.info('[haze] Konto angelegt:', name)
    return
  }

  const matches = await verifyPassword(existing.passwordHash, password)
  if (!matches) {
    await db.update(user).set({ passwordHash: await hashPassword(password) }).where(eq(user.id, existing.id))
    console.info('[haze] Passwort aktualisiert:', name)
  }
})
