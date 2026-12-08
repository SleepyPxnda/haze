import { loadListSummaries } from '../../utils/shoppingList'

export default defineEventHandler(async () => {
  return await loadListSummaries()
})
