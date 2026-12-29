const KOP_IMAGE_KEY = 'sk_kop_sekolah_image_v1';
const KOP_ENABLED_KEY = 'sk_kop_sekolah_enabled_v1';
const CUSTOM_PERIODES_KEY = 'sk_custom_periodes_v1';

export function loadKopImage(): string | null {
  try {
    return window.localStorage.getItem(KOP_IMAGE_KEY);
  } catch {
    return null;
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
  try {
    window.localStorage.removeItem(KOP_IMAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Compress & persist an uploaded Kop Sekolah image (PNG/JPEG/WebP) as a data URL
 * suitable for crisp A4 portrait PDF export (~1400px max width).
 */
export async function saveKopImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (PNG, JPG, atau WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file gambar maksimal 10 MB.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca file gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
    el.src = rawDataUrl;
  });

  const maxW = 1400;
  const maxH = 480;
  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  if (targetW <= 0 || targetH <= 0) {
    throw new Error('Dimensi gambar tidak valid.');
  }

  if (targetW > maxW) {
    const ratio = maxW / targetW;
    targetW = maxW;
    targetH = Math.round(targetH * ratio);
  }
  if (targetH > maxH) {
    const ratio = maxH / targetH;
    targetH = maxH;
    targetW = Math.round(targetW * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Gagal memproses kanvas gambar.');
  }

  // Paint white background so transparent PNGs print cleanly on PDF
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const output = canvas.toDataURL('image/jpeg', 0.9);
  if (output.length > 2_500_000) {
    throw new Error('Gambar Kop terlalu besar setelah dikompresi. Gunakan gambar beresolusi lebih kecil.');
  }

  try {
    window.localStorage.setItem(KOP_IMAGE_KEY, output);
    window.localStorage.setItem(KOP_ENABLED_KEY, '1');
  } catch {
    throw new Error('Penyimpanan browser penuh. Coba gunakan gambar Kop dengan ukuran lebih kecil.');
  }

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
      .map((x) => x.trim().slice(0, 80));
  } catch {
    return [];
  }
}

export function addCustomPeriode(value: string): string[] {
  const clean = value.trim().slice(0, 80);
  if (clean.length < 4) return loadCustomPeriodes();
  const current = loadCustomPeriodes();
  if (current.some((p) => p.toLowerCase() === clean.toLowerCase())) {
    return current;
  }
  const next = [clean, ...current].slice(0, 30);
  try {
    window.localStorage.setItem(CUSTOM_PERIODES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function removeCustomPeriode(value: string): string[] {
  const next = loadCustomPeriodes().filter((p) => p !== value);
  try {
    window.localStorage.setItem(CUSTOM_PERIODES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

// =========================================================================
// Tanda Tangan & Stempel (PNG transparent-preserving in localStorage)
// =========================================================================

const TTD_IMAGE_KEY = 'sk_ttd_image_v1';
const TTD_ENABLED_KEY = 'sk_ttd_enabled_v1';
const STEMPEL_IMAGE_KEY = 'sk_stempel_image_v1';
const STEMPEL_ENABLED_KEY = 'sk_stempel_enabled_v1';

async function compressTransparentPng(
  file: File,
  maxW: number,
  maxH: number,
  label: string
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`File ${label} harus berupa gambar (PNG, JPG, atau WebP).`);
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error(`Ukuran file ${label} maksimal 10 MB.`);
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error(`Gagal membaca file ${label}.`));
    };
    reader.onerror = () => reject(new Error(`Gagal membaca file ${label}.`));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Format gambar ${label} tidak dapat diproses.`));
    el.src = rawDataUrl;
  });

  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;
  if (targetW <= 0 || targetH <= 0) {
    throw new Error(`Dimensi gambar ${label} tidak valid.`);
  }
  if (targetW > maxW) {
    const ratio = maxW / targetW;
    targetW = maxW;
    targetH = Math.round(targetH * ratio);
  }
  if (targetH > maxH) {
    const ratio = maxH / targetH;
    targetH = maxH;
    targetW = Math.round(targetW * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error(`Gagal memproses kanvas ${label}.`);

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const output = canvas.toDataURL('image/png');
  if (output.length > 1_500_000) {
    throw new Error(`Gambar ${label} terlalu besar setelah diproses. Gunakan gambar beresolusi lebih kecil.`);
  }
  return output;
}

export function loadTtdImage(): string | null {
  try {
    return window.localStorage.getItem(TTD_IMAGE_KEY);
  } catch {
    return null;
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
  try {
    window.localStorage.removeItem(TTD_IMAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function saveTtdImageFile(file: File): Promise<string> {
  const output = await compressTransparentPng(file, 640, 280, 'Tanda Tangan');
  try {
    window.localStorage.setItem(TTD_IMAGE_KEY, output);
    window.localStorage.setItem(TTD_ENABLED_KEY, '1');
  } catch {
    throw new Error('Penyimpanan browser penuh. Gunakan gambar tanda tangan lebih kecil.');
  }
  return output;
}

export function loadStempelImage(): string | null {
  try {
    return window.localStorage.getItem(STEMPEL_IMAGE_KEY);
  } catch {
    return null;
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
  try {
    window.localStorage.removeItem(STEMPEL_IMAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function saveStempelImageFile(file: File): Promise<string> {
  const output = await compressTransparentPng(file, 420, 420, 'Stempel');
  try {
    window.localStorage.setItem(STEMPEL_IMAGE_KEY, output);
    window.localStorage.setItem(STEMPEL_ENABLED_KEY, '1');
  } catch {
    throw new Error('Penyimpanan browser penuh. Gunakan gambar stempel lebih kecil.');
  }
  return output;
}

