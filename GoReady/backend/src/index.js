import express from 'express';
import cors from 'cors';
import { getPool } from '../../lib/db.js';
import { ensureSchema, seedIfEmpty } from '../../lib/schema.js';
import toursRouter from './routes/tours.js';
import bookingsRouter from './routes/bookings.js';
import usersRouter from './routes/users.js';
import imagesRouter from './routes/images.js';
import chuyenDiRouter from './routes/chuyenDi.js';
import articlesRouter from './routes/articles.js';
import communityRouter from './routes/community.js';
import adminRouter from './routes/admin.js';
import sellerRouter, { sellerFilesRouter } from './routes/seller.js';

const app = express();
const PORT = process.env.PORT || 4000;
const pool = getPool();

app.use(cors());

// Before the global JSON parser below: uploads carry a photo (base64), so this route sets its own, larger body limit
app.use('/api/images', imagesRouter(pool));

app.use('/api/seller/files', sellerFilesRouter); // file lớn (10MB): trước bộ đọc JSON 2MB

app.use(express.json({ limit: '2mb' })); // allow base64 avatar uploads

app.use('/api/tours', toursRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/users', usersRouter);
app.use('/api/chuyen-di', chuyenDiRouter);
app.use('/api/community', communityRouter);
app.use('/api/articles', articlesRouter);
app.use('/api/seller', sellerRouter);
app.use('/api/admin', adminRouter);


app.get('/api/health', (_req, res) => res.json({ ok: true }));

// Errors forwarded by the route handlers: answer with JSON (the client shows `error`) instead of crashing
app.use((err, _req, res, _next) => {
  console.error('[api]', err);
  res.status(err.status || 500).json({ error: err instanceof Error ? err.message : 'Server error' });
});

await ensureSchema(pool);
await seedIfEmpty(pool);

app.listen(PORT, () => {
  console.log(`GoReady backend (local dev, Postgres) listening on http://localhost:${PORT}`);
});
