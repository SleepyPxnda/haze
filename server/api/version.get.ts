export default defineEventHandler(() => {
  const config = useRuntimeConfig()
  return { version: config.public.appVersion, commit: config.public.appCommit }
})
