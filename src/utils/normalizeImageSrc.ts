export function normalizeImageSrc(src: string): string {
  const localUpload = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(\/uploads\/[^?#]+)(?:[?#].*)?$/i.exec(src);
  return localUpload?.[1] ?? src;
}
