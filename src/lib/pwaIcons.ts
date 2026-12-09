const ICON_VERSION_KEY = 'maktabah_pwa_icon_version';
const ICON_SOURCE_KEY = 'maktabah_pwa_icon_source';
const ICON_RENDER_VERSION = '2';
const DEFAULT_ICON = '/icon.svg';

interface PwaIconStatus {
  version: string;
  ready: boolean;
  logo?: string;
  generatedFor?: string | null;
}

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Gagal memuat gambar ikon: ${src}`));
    image.src = src;
  });

const renderIcon = (
  image: HTMLImageElement,
  size: number,
  contentRatio: number,
  background: string
): string => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D tidak tersedia');

  context.fillStyle = background;
  context.fillRect(0, 0, size, size);

  const maxSide = size * contentRatio;
  const scale = Math.min(maxSide / image.width, maxSide / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);

  return canvas.toDataURL('image/png');
};

// Must match the server's sha256(source).slice(0, 10) signature.
const hashSource = async (value: string): Promise<string> => {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 10);
};

const applyIconLinks = (version: string) => {
  const cacheBuster = version || 'default';

  let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!iconLink) {
    iconLink = document.createElement('link');
    iconLink.rel = 'icon';
    document.head.appendChild(iconLink);
  }
  iconLink.type = 'image/png';
  iconLink.href = `/icons/icon-192.png?v=${cacheBuster}`;

  let touchLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (!touchLink) {
    touchLink = document.createElement('link');
    touchLink.rel = 'apple-touch-icon';
    document.head.appendChild(touchLink);
  }
  touchLink.href = `/icons/icon-192.png?v=${cacheBuster}`;
};

const generateIcons = async (logoUrl?: string) => {
  const image = await loadImage(logoUrl || DEFAULT_ICON);
  return {
    icon192: renderIcon(image, 192, 0.84, '#ffffff'),
    icon512: renderIcon(image, 512, 0.84, '#ffffff'),
    maskable512: renderIcon(image, 512, 0.6, '#ffffff'),
  };
};

let syncChain: Promise<void> = Promise.resolve();

const runSync = async (logoUrl?: string) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  let status: PwaIconStatus;
  try {
    const response = await fetch('/api/pwa-icons/status', { cache: 'no-store' });
    if (!response.ok) return;
    status = await response.json();
  } catch {
    return;
  }

  const version = typeof status?.version === 'string' ? status.version : '';
  const ready = status?.ready === true;
  const source = typeof logoUrl === 'string' && logoUrl.length > 0 ? logoUrl : 'default';
  const sourceHash = await hashSource(`${source}|${ICON_RENDER_VERSION}`);

  applyIconLinks(version);

  // The logo lives in synced settings: on a device that has not loaded them yet
  // (logoUrl empty while the server already has a logo), never overwrite the
  // server's real icons with the default artwork.
  if (!logoUrl && ready && status.logo && status.logo !== 'default') return;

  // Older servers do not report generatedFor; fall back to this device's record.
  const sameSource =
    typeof status.generatedFor === 'string'
      ? status.generatedFor === sourceHash
      : localStorage.getItem(ICON_SOURCE_KEY) === sourceHash;
  if (ready && sameSource) {
    localStorage.setItem(ICON_VERSION_KEY, version);
    localStorage.setItem(ICON_SOURCE_KEY, sourceHash);
    return;
  }

  let icons: { icon192: string; icon512: string; maskable512: string };
  try {
    icons = await generateIcons(logoUrl);
  } catch (err) {
    console.warn('[pwa] gagal membuat ikon aplikasi:', err);
    return;
  }

  try {
    const response = await fetch('/api/pwa-icons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...icons, source: sourceHash }),
    });
    if (!response.ok) return;
    const result = await response.json().catch(() => null);
    const nextVersion = typeof result?.version === 'string' ? result.version : version;
    applyIconLinks(nextVersion);
    localStorage.setItem(ICON_VERSION_KEY, nextVersion);
    localStorage.setItem(ICON_SOURCE_KEY, sourceHash);
  } catch (err) {
    console.warn('[pwa] gagal mengunggah ikon aplikasi:', err);
  }
};

export const syncPwaIcons = (logoUrl?: string): Promise<void> => {
  syncChain = syncChain.then(() => runSync(logoUrl)).catch(() => undefined);
  return syncChain;
};
