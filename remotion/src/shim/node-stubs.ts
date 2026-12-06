// Browser stubs for node:fs, node:path, and node:url imported by film-studio libs
// (used only in ensureFontsLoaded() which is bypassed by GlobalFonts.families).

export function existsSync(): boolean {
  return false;
}

export function readdirSync(): string[] {
  return [];
}

export function readFileSync(): string {
  return '';
}

export function resolve(...parts: string[]): string {
  return parts.join('/');
}

export function dirname(p: string): string {
  const idx = p.lastIndexOf('/');
  return idx >= 0 ? p.slice(0, idx) : '.';
}

export function join(...parts: string[]): string {
  return parts.filter(Boolean).join('/');
}

export function fileURLToPath(url: string | URL): string {
  return typeof url === 'string' ? url.replace(/^file:\/\//, '') : url.pathname;
}

export default {
  existsSync,
  readdirSync,
  readFileSync,
  resolve,
  dirname,
  join,
  fileURLToPath,
};
