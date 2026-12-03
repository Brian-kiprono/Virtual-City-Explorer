import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Simple in-memory rate limiter for /api routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function rateLimitApi(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);

  if (!bucket || bucket.resetAt < now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    next();
    return;
  }

  bucket.count += 1;
  if (bucket.count > 90) {
    res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment and retry.' });
    return;
  }
  next();
}

// Cache OSM Overpass responses in memory for 15 minutes
const osmCache = new Map<string, { expiresAt: number; data: unknown }>();

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    if (IS_PROD) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use('/api', rateLimitApi);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/status', (_req, res) => {
    const supabaseConfigured = Boolean(
      process.env.VITE_SUPABASE_URL && process.env.VITE_SUPABASE_ANON_KEY,
    );
    res.json({
      supabaseConfigured,
      postgisReady: supabaseConfigured,
      authMode: supabaseConfigured ? 'supabase' : 'local_demo',
      mapTileProvider: process.env.VITE_MAP_STYLE_URL ? 'custom_style' : 'carto_osm_free',
      routingProvider: 'osrm_public',
      geocodingProvider: 'nominatim_osm',
      weatherProvider: 'open_meteo_free',
      serverOnline: true,
    });
  });

  // Safe server-side OpenStreetMap Overpass proxy with strict coordinate validation
  app.get('/api/osm/buildings', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radius = Math.min(450, Math.max(80, Number(req.query.radius || 220)));

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85 || Math.abs(lng) > 180) {
      res.status(400).json({ error: 'Invalid lat/lng coordinates.' });
      return;
    }

    const cacheKey = `${lat.toFixed(4)}:${lng.toFixed(4)}:${radius}`;
    const cached = osmCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.data);
      return;
    }

    const query = `[out:json][timeout:10];(way["building"](around:${radius},${lat},${lng}););out body 120;>;out skel qt;`;
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      const upstream = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        res.status(502).json({ error: 'OpenStreetMap Overpass unavailable', elements: [] });
        return;
      }

      const json = (await upstream.json()) as { elements?: unknown[] };
      const payload = {
        source: 'openstreetmap_overpass',
        attribution: '© OpenStreetMap contributors (ODbL)',
        elements: Array.isArray(json.elements) ? json.elements.slice(0, 600) : [],
      };
      osmCache.set(cacheKey, { expiresAt: Date.now() + 15 * 60_000, data: payload });
      res.json(payload);
    } catch {
      res.json({
        source: 'fallback',
        attribution: 'Local fallback active',
        elements: [],
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Virtual City Explorer running on http://localhost:${PORT}`);
  });
}

void startServer();
