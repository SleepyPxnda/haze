import { db } from '../../db'
import { user } from '../../db/schema'

export default defineEventHandler(async () => {
  const [account] = await db.select().from(user).limit(1)
  return { accountConfigured: Boolean(account) }
})
