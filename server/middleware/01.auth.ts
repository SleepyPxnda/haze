export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname
  if (!path.startsWith('/api/')) return
  if (path === '/api/health') return
  if (path === '/api/version') return
  if (path.startsWith('/api/auth/')) return

  const session = await getUserSession(event)
  if (!session.user) {
    throw createError({ statusCode: 401, statusMessage: 'Nicht angemeldet' })
  }
})
