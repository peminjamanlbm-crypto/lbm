import express from 'express';
import { generateVAPIDKeys, setVapidDetails, sendNotification } from 'web-push';
import { createHash } from 'node:crypto';
import * as fsSync from 'node:fs';
import * as fs from 'node:fs/promises';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUSH_KEYS_FILE = path.join(DATA_DIR, 'push-keys.json');
const PUSH_SUBS_FILE = path.join(DATA_DIR, 'push-subscriptions.json');
const PWA_ICON_DIR = path.join(DATA_DIR, 'pwa-icons');
const PWA_ICON_FILES = ['icon-192.png', 'icon-512.png', 'maskable-512.png'] as const;
const PWA_ICON_SOURCE_FILE = path.join(PWA_ICON_DIR, 'source.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const DEV = process.argv.includes('--dev');

type DataType = 'santri' | 'kitab' | 'peminjaman' | 'pengaturan';

interface DbState {
  version: number;
  santri: unknown[];
  kitab: unknown[];
  peminjaman: unknown[];
  pengaturan: unknown | null;
}

const emptyState = (): DbState => ({
  version: 0,
  santri: [],
  kitab: [],
  peminjaman: [],
  pengaturan: null,
});

const workspaceStates = new Map<string, DbState>();
const state: DbState = emptyState();
workspaceStates.set('default', state);

let writeChain: Promise<void> = Promise.resolve();

function normalizeWorkspaceId(raw: unknown): string {
  if (typeof raw !== 'string') return 'default';
  const trimmed = raw.trim();
  if (!trimmed || !/^[a-zA-Z0-9_-]{1,64}$/.test(trimmed)) return 'default';
  return trimmed;
}

function getWorkspaceDbFile(workspaceId: string): string {
  return workspaceId === 'default' ? DB_FILE : path.join(DATA_DIR, `ws-${workspaceId}.json`);
}

function isServerEmpty(s: DbState): boolean {
  return (
    s.santri.length === 0 &&
    s.kitab.length === 0 &&
    s.peminjaman.length === 0 &&
    s.pengaturan === null
  );
}

async function getWorkspaceState(workspaceId: string): Promise<DbState> {
  const safeId = normalizeWorkspaceId(workspaceId);
  const existing = workspaceStates.get(safeId);
  if (existing) return existing;

  const wsState = emptyState();
  const dbFile = getWorkspaceDbFile(safeId);
  try {
    const raw = await fs.readFile(dbFile, 'utf8');
    const parsed = JSON.parse(raw);
    wsState.version = Number(parsed.version) || 0;
    wsState.santri = Array.isArray(parsed.santri) ? parsed.santri : [];
    wsState.kitab = Array.isArray(parsed.kitab) ? parsed.kitab : [];
    wsState.peminjaman = Array.isArray(parsed.peminjaman) ? parsed.peminjaman : [];
    wsState.pengaturan = parsed.pengaturan ?? null;
  } catch (err: any) {
    if (err?.code !== 'ENOENT') {
      console.warn(`[db:${safeId}] read failed, starting empty:`, err?.message || err);
    }
  }
  workspaceStates.set(safeId, wsState);
  return wsState;
}

async function loadState(): Promise<void> {
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    state.version = Number(parsed.version) || 0;
    state.santri = Array.isArray(parsed.santri) ? parsed.santri : [];
    state.kitab = Array.isArray(parsed.kitab) ? parsed.kitab : [];
    state.peminjaman = Array.isArray(parsed.peminjaman) ? parsed.peminjaman : [];
    state.pengaturan = parsed.pengaturan ?? null;
    console.log(`[db] loaded ${DB_FILE} (version ${state.version})`);
  } catch (err: any) {
    if (err?.code !== 'ENOENT') {
      console.warn('[db] read failed, starting empty:', err?.message || err);
    }
    await persist('default');
  }
}

function persist(workspaceId: string = 'default'): Promise<void> {
  const safeId = normalizeWorkspaceId(workspaceId);
  const targetState = workspaceStates.get(safeId) || state;
  const dbFile = getWorkspaceDbFile(safeId);
  const snapshot = JSON.stringify(targetState, null, 2);
  writeChain = writeChain
    .then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmpFile = `${dbFile}.tmp`;
      await fs.writeFile(tmpFile, snapshot, 'utf8');
      await fs.rename(tmpFile, dbFile);
    })
    .catch((err) => console.error(`[db:${safeId}] write error:`, err));
  return writeChain;
}

const sseClients = new Map<express.Response, string>();

interface PushSubscriptionRecord {
  endpoint: string;
  keys?: { p256dh: string; auth: string };
}

let vapidKeys: { publicKey: string; privateKey: string } | null = null;
let pushSubscriptions: PushSubscriptionRecord[] = [];
let pushWriteChain: Promise<void> = Promise.resolve();

function savePushSubscriptions(): void {
  const snapshot = JSON.stringify(pushSubscriptions, null, 2);
  pushWriteChain = pushWriteChain
    .then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(PUSH_SUBS_FILE, snapshot, 'utf8');
    })
    .catch((err) => console.error('[push] subscription write error:', err));
}

async function initPush(): Promise<void> {
  try {
    const raw = await fs.readFile(PUSH_KEYS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed?.publicKey && parsed?.privateKey) {
      vapidKeys = parsed;
    }
  } catch {
    // Keys are generated below on first run.
  }

  if (!vapidKeys) {
    vapidKeys = generateVAPIDKeys();
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(PUSH_KEYS_FILE, JSON.stringify(vapidKeys, null, 2), 'utf8');
    } catch (err) {
      console.warn('[push] failed saving VAPID keys:', err);
    }
  }

  setVapidDetails('mailto:admin@lbm-mhmtq.local', vapidKeys.publicKey, vapidKeys.privateKey);

  try {
    const raw = await fs.readFile(PUSH_SUBS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) pushSubscriptions = parsed;
  } catch {
    // No subscriptions yet.
  }

  console.log(`[push] VAPID ready, ${pushSubscriptions.length} subscription(s) loaded`);
}

function computeLoanChanges(previous: any[], next: any[]): Array<{ kind: 'pinjam' | 'kembali'; loan: any }> {
  const previousById = new Map(previous.map((loan) => [loan.id, loan]));
  const changes: Array<{ kind: 'pinjam' | 'kembali'; loan: any }> = [];
  for (const loan of next) {
    const before = previousById.get(loan.id);
    if (!before) {
      changes.push({ kind: 'pinjam', loan });
    } else if (before.status !== 'kembali' && loan.status === 'kembali') {
      changes.push({ kind: 'kembali', loan });
    }
  }
  return changes;
}

async function sendLoanPushes(changes: Array<{ kind: 'pinjam' | 'kembali'; loan: any }>): Promise<void> {
  if (!vapidKeys || pushSubscriptions.length === 0 || changes.length === 0) return;

  for (const { kind, loan } of changes) {
    const names: string[] = Array.isArray(loan.kitabList)
      ? loan.kitabList.map((item: any) => item?.nama).filter(Boolean)
      : [];
    const kitab = names.length > 1 ? `${names[0]} +${names.length - 1} kitab lain` : names[0] || '-';
    const payload = JSON.stringify({
      title: kind === 'pinjam' ? 'Peminjaman Baru' : 'Pengembalian Kitab',
      body:
        kind === 'pinjam'
          ? `${loan.santriNama} (${loan.santriKelas}) meminjam ${kitab}.`
          : `${loan.santriNama} mengembalikan ${kitab}.`,
      tag: `maktabah-${kind}-${loan.id}`,
      url: '/?role=pemantau',
      icon: `/icons/icon-192.png?v=${getPwaIconVersion()}`,
    });

    await Promise.all(
      pushSubscriptions.map(async (subscription) => {
        try {
          await sendNotification(subscription as any, payload);
        } catch (err: any) {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            pushSubscriptions = pushSubscriptions.filter((item) => item.endpoint !== subscription.endpoint);
            savePushSubscriptions();
          } else {
            console.warn('[push] send failed:', err?.statusCode || err?.message || err);
          }
        }
      })
    );
  }
}

function broadcast(workspaceId: string = 'default'): void {
  const safeId = normalizeWorkspaceId(workspaceId);
  const wsState = workspaceStates.get(safeId) || state;
  const payload = `event: changed\ndata: ${JSON.stringify({ workspaceId: safeId, version: wsState.version })}\n\n`;
  for (const [client, clientWs] of sseClients.entries()) {
    if (clientWs === safeId) {
      client.write(payload);
    }
  }
}

setInterval(() => {
  for (const client of sseClients.keys()) {
    client.write(': ping\n\n');
  }
}, 25000).unref();

const app = express();
app.use(express.json({ limit: '50mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, version: state.version });
});

app.get('/api/state', async (req, res) => {
  const wsId = normalizeWorkspaceId(req.query.workspace);
  const wsState = await getWorkspaceState(wsId);
  res.set('Cache-Control', 'no-store');
  res.json(wsState);
});

app.get('/api/push/public-key', (_req, res) => {
  res.json({ publicKey: vapidKeys?.publicKey || '' });
});

app.post('/api/push/subscribe', (req, res) => {
  const subscription = req.body;
  if (
    !subscription ||
    typeof subscription.endpoint !== 'string' ||
    !subscription.keys ||
    typeof subscription.keys.p256dh !== 'string' ||
    typeof subscription.keys.auth !== 'string'
  ) {
    res.status(400).json({ error: 'invalid push subscription' });
    return;
  }

  pushSubscriptions = pushSubscriptions.filter((item) => item.endpoint !== subscription.endpoint);
  pushSubscriptions.push({ endpoint: subscription.endpoint, keys: subscription.keys });
  savePushSubscriptions();
  res.status(201).json({ ok: true });
});

app.post('/api/push/unsubscribe', (req, res) => {
  const endpoint = req.body?.endpoint;
  if (typeof endpoint !== 'string') {
    res.status(400).json({ error: 'endpoint is required' });
    return;
  }

  pushSubscriptions = pushSubscriptions.filter((item) => item.endpoint !== endpoint);
  savePushSubscriptions();
  res.json({ ok: true });
});

function getPwaLogoHash(): string {
  const logo = (state.pengaturan as { logoUrl?: unknown } | null)?.logoUrl;
  const source = typeof logo === 'string' && logo.length > 0 ? logo : 'default';
  return createHash('sha256').update(source).digest('hex').slice(0, 10);
}

// Version follows the icon bytes so a regenerated icon always gets a fresh URL.
function getPwaIconVersion(): string {
  try {
    const hash = createHash('sha256');
    for (const file of PWA_ICON_FILES) {
      hash.update(fsSync.readFileSync(path.join(PWA_ICON_DIR, file)));
    }
    return hash.digest('hex').slice(0, 10);
  } catch {
    return getPwaLogoHash();
  }
}

async function getPwaIconSource(): Promise<string | null> {
  try {
    const parsed = JSON.parse(await fs.readFile(PWA_ICON_SOURCE_FILE, 'utf8'));
    return typeof parsed?.source === 'string' ? parsed.source : null;
  } catch {
    return null;
  }
}

function parsePngDataUrl(value: unknown): Buffer | null {
  if (typeof value !== 'string') return null;
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/.exec(value);
  if (!match) return null;
  const buffer = Buffer.from(match[1], 'base64');
  if (buffer.length < 8 || buffer.length > 4 * 1024 * 1024) return null;
  if (buffer.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  return buffer;
}

app.get('/icons/:file', async (req, res, next) => {
  const file = req.params.file;
  if (!PWA_ICON_FILES.includes(file as (typeof PWA_ICON_FILES)[number])) {
    next();
    return;
  }
  try {
    const data = await fs.readFile(path.join(PWA_ICON_DIR, file));
    res.set('Content-Type', 'image/png');
    res.set(
      'Cache-Control',
      req.query.v ? 'public, max-age=31536000, immutable' : 'public, max-age=3600'
    );
    res.end(data);
  } catch (err: any) {
    if (err?.code === 'ENOENT') next();
    else next(err);
  }
});

app.get('/api/pwa-icons/status', async (_req, res) => {
  let ready = true;
  try {
    await Promise.all(PWA_ICON_FILES.map((file) => fs.access(path.join(PWA_ICON_DIR, file))));
  } catch {
    ready = false;
  }
  const generatedFor = await getPwaIconSource();
  res.set('Cache-Control', 'no-store');
  res.json({
    version: getPwaIconVersion(),
    ready,
    logo: getPwaLogoHash(),
    generatedFor,
  });
});

app.post('/api/pwa-icons', async (req, res) => {
  if (req.body?.renderVersion !== 3) {
    res.json({ ok: true, ignored: 'stale-render-version', version: getPwaIconVersion() });
    return;
  }
  const icon192 = parsePngDataUrl(req.body?.icon192);
  const icon512 = parsePngDataUrl(req.body?.icon512);
  const maskable512 = parsePngDataUrl(req.body?.maskable512);
  if (!icon192 || !icon512 || !maskable512) {
    res.status(400).json({ error: 'icon192, icon512, and maskable512 must be PNG data URLs' });
    return;
  }
  const source =
    typeof req.body?.source === 'string' && /^[a-z0-9]+$/.test(req.body.source)
      ? req.body.source
      : 'default';
  try {
    await fs.mkdir(PWA_ICON_DIR, { recursive: true });
    await Promise.all([
      fs.writeFile(path.join(PWA_ICON_DIR, 'icon-192.png'), icon192),
      fs.writeFile(path.join(PWA_ICON_DIR, 'icon-512.png'), icon512),
      fs.writeFile(path.join(PWA_ICON_DIR, 'maskable-512.png'), maskable512),
    ]);
    await fs.writeFile(
      PWA_ICON_SOURCE_FILE,
      JSON.stringify({ source, updatedAt: new Date().toISOString() }),
      'utf8'
    );
    res.json({ ok: true, version: getPwaIconVersion() });
  } catch (err) {
    console.error('[icons] save failed:', err);
    res.status(500).json({ error: 'failed to save app icons' });
  }
});

const sendWebManifest = (_req: express.Request, res: express.Response) => {
  const version = getPwaIconVersion();
  res.set('Content-Type', 'application/manifest+json');
  res.set('Cache-Control', 'no-cache');
  res.json({
    id: '/',
    name: 'LBM MHMTQ - Peminjaman Kitab',
    short_name: 'LBM MHMTQ',
    description: 'Sistem Peminjaman Kitab LBM MHMTQ Offline-First Realtime',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#064e3b',
    theme_color: '#064e3b',
    orientation: 'any',
    icons: [
      {
        src: `/icons/icon-192.png?v=${version}`,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `/icons/icon-512.png?v=${version}`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: `/icons/maskable-512.png?v=${version}`,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  });
};

app.get('/manifest.webmanifest', sendWebManifest);
app.get('/manifest.json', sendWebManifest);

app.get('/api/events', async (req, res) => {
  const wsId = normalizeWorkspaceId(req.query.workspace);
  const wsState = await getWorkspaceState(wsId);
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();
  res.write(`event: ready\ndata: ${JSON.stringify({ workspaceId: wsId, version: wsState.version })}\n\n`);
  sseClients.set(res, wsId);
  req.on('close', () => {
    sseClients.delete(res);
  });
});

app.put('/api/data/:type', async (req, res) => {
  const wsId = normalizeWorkspaceId(req.query.workspace);
  const wsState = await getWorkspaceState(wsId);
  const type = req.params.type as DataType;
  const body = req.body;
  let loanChanges: Array<{ kind: 'pinjam' | 'kembali'; loan: any }> = [];

  if (type === 'pengaturan') {
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'pengaturan must be an object' });
      return;
    }
    wsState.pengaturan = body;
  } else if (type === 'santri' || type === 'kitab' || type === 'peminjaman') {
    if (!Array.isArray(body)) {
      res.status(400).json({ error: `${type} must be an array` });
      return;
    }
    if (type === 'peminjaman') {
      loanChanges = computeLoanChanges(wsState.peminjaman, body);
    }
    wsState[type] = body;
  } else {
    res.status(400).json({ error: 'unknown data type' });
    return;
  }

  wsState.version += 1;
  await persist(wsId);
  broadcast(wsId);
  void sendLoanPushes(loanChanges);
  res.json({ ok: true, workspaceId: wsId, version: wsState.version });
});

app.put('/api/seed', async (req, res) => {
  const wsId = normalizeWorkspaceId(req.query.workspace);
  const wsState = await getWorkspaceState(wsId);
  if (!isServerEmpty(wsState)) {
    res.status(409).json({ error: 'server already has data', state: wsState });
    return;
  }

  const body = req.body || {};
  wsState.santri = Array.isArray(body.santri) ? body.santri : [];
  wsState.kitab = Array.isArray(body.kitab) ? body.kitab : [];
  wsState.peminjaman = Array.isArray(body.peminjaman) ? body.peminjaman : [];
  wsState.pengaturan =
    body.pengaturan && typeof body.pengaturan === 'object' && !Array.isArray(body.pengaturan)
      ? body.pengaturan
      : null;
  wsState.version += 1;

  await persist(wsId);
  broadcast(wsId);
  res.json({ ok: true, workspaceId: wsId, version: wsState.version });
});

const httpServer = http.createServer(app);

async function setupFrontend(): Promise<void> {
  if (DEV) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: ROOT_DIR,
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use(async (req, res, next) => {
      if (req.method !== 'GET') {
        next();
        return;
      }
      try {
        const template = await fs.readFile(path.join(ROOT_DIR, 'index.html'), 'utf8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }
}

await loadState();
await initPush();
await setupFrontend();

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`\nMaktabah local server ready (${DEV ? 'dev' : 'production'})`);
  console.log(`  Local:   http://localhost:${PORT}/`);
  const interfaces = os.networkInterfaces();
  for (const [name, addresses] of Object.entries(interfaces)) {
    for (const address of addresses || []) {
      if (address.family === 'IPv4' && !address.internal) {
        console.log(`  Network: http://${address.address}:${PORT}/  (${name})`);
      }
    }
  }
  console.log(`  Data:    ${DB_FILE}\n`);
});
