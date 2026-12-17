export async function processBatch(items, handler) {
  const results = [];
  await Promise.all(
    items.map(async (item) => {
      const out = await handler(item);
      results.push(out);
    })
  );
  return results;
}
