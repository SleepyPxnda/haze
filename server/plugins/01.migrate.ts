import { runMigrations } from '../db/migrate'

export default defineNitroPlugin(() => {
  runMigrations()
    .then(() => console.info('[haze] Migrationen angewendet'))
    .catch((error) => {
      console.error('[haze] Migration fehlgeschlagen', error)
      process.exit(1)
    })
})
