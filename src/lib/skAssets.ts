const KOP_IMAGE_KEY = 'sk_kop_sekolah_image_v1';
const KOP_ENABLED_KEY = 'sk_kop_sekolah_enabled_v1';
const CUSTOM_PERIODES_KEY = 'sk_custom_periodes_v1';
const TTD_IMAGE_KEY = 'sk_ttd_image_v1';
const TTD_ENABLED_KEY = 'sk_ttd_enabled_v1';
const STEMPEL_IMAGE_KEY = 'sk_stempel_image_v1';
const STEMPEL_ENABLED_KEY = 'sk_stempel_enabled_v1';

// Strictly below Firestore's 350,000-char rule limit & 1 MiB document ceiling
const MAX_FIRESTORE_IMAGE_CHARS = 320_000;

function readFileAsDataUrl(file: File, label: string): Promise<string> {
  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error(`File ${label} harus berupa gambar (PNG, JPG, atau WebP).`));
  }
  if (file.size > 10 * 1024 * 1024) {
    return Promise.reject(new Error(`Ukuran file ${label} maksimal 10 MB.`));
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error(`Gagal membaca file ${label}.`));
    };
    reader.onerror = () => reject(new Error(`Gagal membaca file ${label}.`));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string, label: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Format gambar ${label} tidak dapat diproses.`));
    el.src = src;
  });
}

function fitBounds(w: number, h: number, maxW: number, maxH: number): { width: number; height: number } {
  let width = w;
  let height = h;
  if (width > maxW) {
    const ratio = maxW / width;
    width = maxW;
    height = Math.round(height * ratio);
  }
  if (height > maxH) {
    const ratio = maxH / height;
    height = maxH;
    width = Math.round(width * ratio);
  }
  return { width: Math.max(1, width), height: Math.max(1, height) };
}

export function loadKopImage(): string | null {
  try {
    return window.localStorage.getItem(KOP_IMAGE_KEY);
  } catch {
    return null;
  }
}

export function cacheKopImage(dataUrl: string | null): void {
  try {
    if (dataUrl) {
      window.localStorage.setItem(KOP_IMAGE_KEY, dataUrl);
    } else {
      window.localStorage.removeItem(KOP_IMAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadKopEnabled(): boolean {
  try {
    const val = window.localStorage.getItem(KOP_ENABLED_KEY);
    return val === null ? true : val === '1';
  } catch {
    return true;
  }
}

export function saveKopEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(KOP_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function clearKopImage(): void {
  cacheKopImage(null);
}

/**
 * Compress & cache an uploaded Kop Sekolah image as a compact JPEG data URL
 * (<= 320 KB chars) suitable for both F4 PDF export and Firestore multi-device sync.
 */
export async function saveKopImageFile(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file, 'Kop Sekolah');
  const img = await loadHtmlImage(rawDataUrl, 'Kop Sekolah');
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= 0 || natH <= 0) {
    throw new Error('Dimensi gambar tidak valid.');
  }

  let { width, height } = fitBounds(natW, natH, 1280, 420);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Gagal memproses kanvas gambar.');

  const qualities = [0.85, 0.74, 0.62, 0.5, 0.4];
  let output = '';
  for (let scaleAttempt = 0; scaleAttempt < 4; scaleAttempt++) {
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const q of qualities) {
      output = canvas.toDataURL('image/jpeg', q);
      if (output.length <= MAX_FIRESTORE_IMAGE_CHARS) break;
    }
    if (output.length <= MAX_FIRESTORE_IMAGE_CHARS) break;

    width = Math.max(320, Math.round(width * 0.8));
    height = Math.max(100, Math.round(height * 0.8));
  }

  if (output.length > MAX_FIRESTORE_IMAGE_CHARS) {
    throw new Error('Gambar Kop terlalu besar setelah dikompresi. Gunakan gambar beresolusi lebih kecil.');
  }

  cacheKopImage(output);
  saveKopEnabled(true);
  return output;
}

export function loadCustomPeriodes(): string[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_PERIODES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x): x is string => typeof x === 'string' && x.trim().length >= 4)
      .map((x) => x.trim().slice(0, 80))
      .slice(0, 30);
  } catch {
    return [];
  }
}

export function cacheCustomPeriodes(list: string[]): void {
  const clean = list
    .map((x) => x.trim().slice(0, 80))
    .filter((x) => x.length >= 4)
    .slice(0, 30);
  try {
    window.localStorage.setItem(CUSTOM_PERIODES_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage errors
  }
}

export function addCustomPeriode(value: string, baseList?: string[]): string[] {
  const clean = value.trim().slice(0, 80);
  const current = baseList ? [...baseList] : loadCustomPeriodes();
  if (clean.length < 4) return current;
  if (current.some((p) => p.toLowerCase() === clean.toLowerCase())) {
    return current;
  }
  const next = [clean, ...current].slice(0, 30);
  cacheCustomPeriodes(next);
  return next;
}

export function removeCustomPeriode(value: string, baseList?: string[]): string[] {
  const current = baseList ? [...baseList] : loadCustomPeriodes();
  const next = current.filter((p) => p !== value);
  cacheCustomPeriodes(next);
  return next;
}

// =========================================================================
// Tanda Tangan & Stempel (PNG transparent-preserving, <= 320 KB chars)
// =========================================================================

async function compressTransparentPng(
  file: File,
  initialMaxW: number,
  initialMaxH: number,
  label: string
): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file, label);
  const img = await loadHtmlImage(rawDataUrl, label);
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= 0 || natH <= 0) {
    throw new Error(`Dimensi gambar ${label} tidak valid.`);
  }

  let { width, height } = fitBounds(natW, natH, initialMaxW, initialMaxH);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(`Gagal memproses kanvas ${label}.`);

  let output = '';
  for (let attempt = 0; attempt < 5; attempt++) {
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    output = canvas.toDataURL('image/png');
    if (output.length <= MAX_FIRESTORE_IMAGE_CHARS) {
      return output;
    }
    width = Math.max(120, Math.round(width * 0.78));
    height = Math.max(60, Math.round(height * 0.78));
  }

  // Fallback to WebP (still supports transparency) if PNG stays above budget
  output = canvas.toDataURL('image/webp', 0.82);
  if (output.length <= MAX_FIRESTORE_IMAGE_CHARS) {
    return output;
  }
  output = canvas.toDataURL('image/webp', 0.65);
  if (output.length <= MAX_FIRESTORE_IMAGE_CHARS) {
    return output;
  }

  throw new Error(
    `Gambar ${label} terlalu besar setelah diproses. Gunakan gambar PNG transparan beresolusi lebih kecil.`
  );
}

export function loadTtdImage(): string | null {
  try {
    return window.localStorage.getItem(TTD_IMAGE_KEY);
  } catch {
    return null;
  }
}

export function cacheTtdImage(dataUrl: string | null): void {
  try {
    if (dataUrl) {
      window.localStorage.setItem(TTD_IMAGE_KEY, dataUrl);
    } else {
      window.localStorage.removeItem(TTD_IMAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadTtdEnabled(): boolean {
  try {
    const val = window.localStorage.getItem(TTD_ENABLED_KEY);
    return val === null ? true : val === '1';
  } catch {
    return true;
  }
}

export function saveTtdEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(TTD_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function clearTtdImage(): void {
  cacheTtdImage(null);
}

export async function saveTtdImageFile(file: File): Promise<string> {
  const output = await compressTransparentPng(file, 600, 260, 'Tanda Tangan');
  cacheTtdImage(output);
  saveTtdEnabled(true);
  return output;
}

export function loadStempelImage(): string | null {
  try {
    return window.localStorage.getItem(STEMPEL_IMAGE_KEY);
  } catch {
    return null;
  }
}

export function cacheStempelImage(dataUrl: string | null): void {
  try {
    if (dataUrl) {
      window.localStorage.setItem(STEMPEL_IMAGE_KEY, dataUrl);
    } else {
      window.localStorage.removeItem(STEMPEL_IMAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadStempelEnabled(): boolean {
  try {
    const val = window.localStorage.getItem(STEMPEL_ENABLED_KEY);
    return val === null ? true : val === '1';
  } catch {
    return true;
  }
}

export function saveStempelEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STEMPEL_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function clearStempelImage(): void {
  cacheStempelImage(null);
}

export async function saveStempelImageFile(file: File): Promise<string> {
  const output = await compressTransparentPng(file, 380, 380, 'Stempel');
  cacheStempelImage(output);
  saveStempelEnabled(true);
  return output;
}

const PENDAFTAR_MAP_KEY = 'induk_pendaftar_per_tahun_v1';

export function loadCachedPendaftarMap(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(PENDAFTAR_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (/^\d{4}(_(DKV|KPR|TSM))?$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        out[k] = Math.round(v);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function cachePendaftarMap(map: Record<string, number>): void {
  try {
    window.localStorage.setItem(PENDAFTAR_MAP_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

