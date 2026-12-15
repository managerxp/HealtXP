// Retries until the database answers, so a slow start or recovery does not kill the server.
export async function waitForDatabase(pool, { attempts = 120, delayMs = 5000 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    try {
      await pool.query("SELECT 1");
      return;
    } catch (error) {
      if (i === attempts) throw error;
      console.log(`Database not ready (${error.message}). Retry ${i}/${attempts} in ${delayMs / 1000}s`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}
