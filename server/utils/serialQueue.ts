export function createSerialQueue() {
  let lastTask: Promise<unknown> = Promise.resolve()

  return function runInOrder<Result>(task: () => Promise<Result>): Promise<Result> {
    const currentTask = lastTask.then(task)
    lastTask = currentTask.catch(() => undefined)
    return currentTask
  }
}
