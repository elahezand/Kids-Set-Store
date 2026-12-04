import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { readStoredImage } from "@/utils/serverFile";

const UPLOAD_DIR = path.join(process.cwd(), "public/uploads");

const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path ?? [];
  const file = path.join(UPLOAD_DIR, ...parts);

  if (!file.startsWith(UPLOAD_DIR + path.sep)) return new Response("Not found", { status: 404 });

  const type = TYPES[path.extname(file).toLowerCase()];
  if (!type) return new Response("Not found", { status: 404 });

  let body: Uint8Array<ArrayBuffer>;
  try {
    const info = await stat(file);
    if (!info.isFile()) return new Response("Not found", { status: 404 });
    body = new Uint8Array(await readFile(file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    if (process.env.VERCEL !== "1" || parts.length !== 1 || !/^\d+-[a-f0-9]{8}\.(jpg|png|webp|avif)$/.test(parts[0])) {
      return new Response("Not found", { status: 404 });
    }

    const stored = await readStoredImage(parts[0]);
    if (!stored) return new Response("Not found", { status: 404 });
    body = new Uint8Array(stored);
  }

  return new Response(body, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(body.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
