/** Shares in-flight and successful immutable asset loads without taking ownership of their disposal. */
export function createAsyncResourceCache<T>(load: (key: string) => Promise<T>): (key: string) => Promise<T> {
  const resources = new Map<string, Promise<T>>();

  return (key) => {
    const existing = resources.get(key);
    if (existing) return existing;

    const pending = load(key).catch((error: unknown) => {
      if (resources.get(key) === pending) resources.delete(key);
      throw error;
    });
    resources.set(key, pending);
    return pending;
  };
}
