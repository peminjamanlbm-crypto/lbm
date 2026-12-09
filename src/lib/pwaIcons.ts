const ICON_VERSION_KEY = 'maktabah_pwa_icon_version';
const ICON_SOURCE_KEY = 'maktabah_pwa_icon_source';
const ICON_RENDER_VERSION = '3';
const DEFAULT_ICON = '/logo.png';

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

const applyIconLinks = (version: string, isCustomLogo = true) => {
  const cacheBuster = version || 'default';

  let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"][sizes="192x192"]');
  if (!iconLink) {
    iconLink = document.createElement('link');
    iconLink.rel = 'icon';
    iconLink.sizes = '192x192';
    document.head.appendChild(iconLink);
  }
  iconLink.type = 'image/png';
  iconLink.href = isCustomLogo ? `/icons/icon-192.png?v=${cacheBuster}` : '/icons/icon-192.png';

  let touchLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (!touchLink) {
    touchLink = document.createElement('link');
    touchLink.rel = 'apple-touch-icon';
    document.head.appendChild(touchLink);
  }
  touchLink.href = isCustomLogo ? `/icons/icon-192.png?v=${cacheBuster}` : '/apple-touch-icon.png';
};

const generateIcons = async (logoUrl?: string) => {
  const image = await loadImage(logoUrl || DEFAULT_ICON);
  return {
    icon192: renderIcon(image, 192, 0.86, '#ffffff'),
    icon512: renderIcon(image, 512, 0.86, '#ffffff'),
    maskable512: renderIcon(image, 512, 0.72, '#ffffff'),
  };
};

let syncChain: Promise<void> = Promise.resolve();

const runSync = async (logoUrl?: string) => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const isCustomLogo = Boolean(logoUrl && logoUrl !== DEFAULT_ICON);
  if (!isCustomLogo) {
    applyIconLinks('default', false);
    return;
  }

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

  applyIconLinks(version, true);

  if (!logoUrl && ready && status.logo && status.logo !== 'default') return;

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
      body: JSON.stringify({ ...icons, source: sourceHash, renderVersion: Number(ICON_RENDER_VERSION) }),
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
