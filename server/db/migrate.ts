import { resolve } from 'node:path'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { client, db } from './index'

let ready: Promise<void> | undefined

export function runMigrations() {
  ready ??= client.execute('PRAGMA foreign_keys = ON')
    .then(() => migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') }))
  return ready
}
