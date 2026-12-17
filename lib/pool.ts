/** Runs `work` on every item, at most `size` at a time. */
export async function runPool<T>(items: T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items]
  await Promise.all(Array.from({ length: size }, async () => {
    while (queue.length) await work(queue.shift()!)
  }))
}
