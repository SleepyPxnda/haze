export default defineEventHandler(async (event) => {
  const { list } = await getValidatedQuery(event, listItemQuerySchema.parse)

  await ensureListExists(list)

  return await loadListItems(list)
})
