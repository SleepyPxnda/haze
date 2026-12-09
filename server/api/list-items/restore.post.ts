export default defineEventHandler(async (event) => {
  const data = await readValidatedBody(event, listItemRestoreSchema.parse)

  await ensureListExists(data.listId)

  const restoredId = await restoreListItem(data)

  return await loadListItem(restoredId)
})
