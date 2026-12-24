let appInstance = null;
let dbPromise = null;

async function ensureInitialized() {
  const [{ default: mongoose }, { connectDB }, { createApp }] = await Promise.all([
    import('mongoose'),
    import('../src/config/db.js'),
    import('../src/app.js'),
  ]);

  if (mongoose.connection.readyState !== 1) {
    if (!dbPromise) {
      dbPromise = connectDB().catch((err) => {
        dbPromise = null;
        throw err;
      });
    }
    await dbPromise;
  }

  if (!appInstance) {
    appInstance = createApp();
  }
  return appInstance;
}

export default async function handler(req, res) {
  try {
    const app = await ensureInitialized();
    return app(req, res);
  } catch (err) {
    console.error('Vercel function error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: err.message || 'Server initialization failed',
        code: 'FUNCTION_INIT_ERROR',
      })
    );
  }
}
