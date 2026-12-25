/** Turns a failed load into null so one broken source does not break the page. */
export async function attempt<T>(load: () => Promise<T>): Promise<T | null> {
  try {
    return await load();
  } catch (error) {
    console.error("[data]", error);
    return null;
  }
}
