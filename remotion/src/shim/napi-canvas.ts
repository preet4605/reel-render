export interface FontFamilyEntry {
  family: string;
}

const loadedFontUrls = new Set<string>();

export const GlobalFonts = {
  families: [
    { family: 'Noto Sans' },
    { family: 'Noto Sans Bold' },
    { family: 'Noto Sans Devanagari' },
  ] as FontFamilyEntry[],

  registerFromPath(fontPath: string, family?: string): boolean {
    if (typeof document === 'undefined' || typeof FontFace === 'undefined') {
      return false;
    }
    const base = fontPath.split(/[\\/]/).pop() || fontPath;
    const inferredFamily =
      family ||
      (base.includes('Devanagari')
        ? 'Noto Sans Devanagari'
        : 'Noto Sans');
    const weight = /bold/i.test(base) ? '700' : '400';
    const url = `/fonts/${base}`;

    if (!GlobalFonts.families.some((f) => f.family === inferredFamily)) {
      GlobalFonts.families.push({ family: inferredFamily });
    }

    if (!loadedFontUrls.has(`${inferredFamily}:${weight}:${url}`)) {
      loadedFontUrls.add(`${inferredFamily}:${weight}:${url}`);
      try {
        const face = new FontFace(inferredFamily, `url(${url})`, { weight });
        face
          .load()
          .then((loaded) => {
            document.fonts.add(loaded);
          })
          .catch(() => {});
      } catch {
        // Ignore font load errors in shim
      }
    }
    return true;
  },
};

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export const Image =
  typeof window !== 'undefined' ? window.Image : (class {} as unknown as typeof window.Image);

export const Path2D =
  typeof window !== 'undefined' ? window.Path2D : (class {} as unknown as typeof window.Path2D);

export default {
  createCanvas,
  GlobalFonts,
  loadImage,
  Image,
  Path2D,
};
