// Server entry point for POS-Chang-Dang
const path = require('path');
if (!process.env.VERCEL) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
}

// Catch uncaught exceptions and unhandled rejections to prevent server crash on connection timeouts
process.on('unhandledRejection', (reason, promise) => {
  console.error('⚠️ Unhandled Rejection at:', promise, 'reason:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught Exception thrown:', err);
});

const express = require('express');
const cors = require('cors');
const { initDatabase } = require('./config/database');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// ─── Middleware ────────────────────────────────────────────
// Cache CORS preflight (OPTIONS) in browser to avoid 2x Vercel invocations
app.use(cors({ maxAge: 86400 }));

// Vercel Edge handles Brotli/Gzip compression and static assets outside the Function
if (!process.env.VERCEL) {
  const compression = require('compression');
  app.use(compression());
}

// JSON parser for all other routes
app.use(express.json({ limit: '10mb' }));

// Static files (PWA) - served from root dist/ folder in self-hosted/local mode
if (!process.env.VERCEL) {
  app.use(express.static(path.join(__dirname, '..', 'dist'), {
    maxAge: '365d',
    immutable: true,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('index.html') || filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
        res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.set('Pragma', 'no-cache');
        res.set('Expires', '0');
      }
    }
  }));
}

// Health check endpoint for UptimeRobot / Render keep-alive
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// ─── API Routes ───────────────────────────────────────────
app.use('/api/images', require('./routes/images'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/menu', require('./routes/menu'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/stock', require('./routes/stock'));
app.use('/api/modifiers', require('./routes/modifiers'));
app.use('/api/expenses', require('./routes/expenses'));
app.use('/api/activities', require('./routes/activities'));
app.use('/api/cash-drawers', require('./routes/cash_drawers'));
app.use('/api/employees', require('./routes/employees'));
app.use('/api/central-kitchen', require('./routes/central_kitchen'));

// ─── SPA Fallback ─────────────────────────────────────────
app.get('*', (req, res) => {
  res.set({
    'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
    'Pragma': 'no-cache',
    'Expires': '0'
  });
  res.sendFile(path.join(__dirname, '..', 'dist', 'index.html'));
});

// ─── Error Handler ────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.message);
  res.status(err.status || 500).json({
    success: false,
    error: err.message || 'Internal Server Error'
  });
});

// ─── Initialize ───────────────────────────────────────────
// Skip automatic database initialization in production or cloud deployment to prevent a cold-start query storm
const skipDbInit = process.env.VERCEL || process.env.SKIP_INIT_DB === 'true' || process.env.NODE_ENV === 'production';
if (!skipDbInit) {
  initDatabase().catch(err => {
    console.error('❌ Failed to initialize database:', err.message);
  });
} else {
  console.log('  🗄️  Production/Serverless Mode: Skipping automatic database initialization.');
}

// ─── Start Server ─────────────────────────────────────────
if (!process.env.VERCEL) {
app.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  🍗 ══════════════════════════════════════════');
  console.log(`  🍗  POS ร้านไก่ทอดช้างแดง`);
  console.log(`  🍗  Running on http://localhost:${PORT}`);
  console.log('  🍗 ══════════════════════════════════════════');
  console.log('');
});
}

module.exports = app;
