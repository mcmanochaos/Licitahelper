import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { sanitizeFileName } from "@/lib/documentos/validation";

export interface StorageUploadInput {
  organizationId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}

export interface StorageUploadResult {
  key: string;
  url: string;
}

export interface StorageProvider {
  upload(input: StorageUploadInput): Promise<StorageUploadResult>;
  getStream(
    key: string,
  ): Promise<{ stream: NodeJS.ReadableStream; size?: number }>;
  getBuffer(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
}

const LOCAL_PREFIX = "local://";

function normalizeStorageKey(keyOrUrl: string): string {
  return keyOrUrl.startsWith(LOCAL_PREFIX)
    ? keyOrUrl.slice(LOCAL_PREFIX.length)
    : keyOrUrl;
}

export class LocalDiskStorageProvider implements StorageProvider {
  private readonly baseDir: string;

  constructor(baseDir?: string) {
    this.baseDir = path.resolve(
      process.cwd(),
      baseDir ?? process.env.LOCAL_UPLOAD_DIR ?? "./uploads",
    );
  }

  private resolveSafePath(rawKey: string): string {
    const key = normalizeStorageKey(rawKey).replace(/\\/g, "/");
    const target = path.resolve(this.baseDir, key);
    const normalizedBase = this.baseDir.endsWith(path.sep)
      ? this.baseDir
      : `${this.baseDir}${path.sep}`;
    if (!target.startsWith(normalizedBase)) {
      throw new Error("Caminho de storage inválido.");
    }
    return target;
  }

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    const orgFolder = sanitizeFileName(input.organizationId || "default");
    const safeFileName = sanitizeFileName(input.fileName);
    const key = `${orgFolder}/${crypto.randomUUID()}-${safeFileName}`;
    const targetPath = this.resolveSafePath(key);

    await fsp.mkdir(path.dirname(targetPath), { recursive: true });
    await fsp.writeFile(targetPath, input.buffer);

    return {
      key,
      url: `${LOCAL_PREFIX}${key}`,
    };
  }

  async getStream(
    key: string,
  ): Promise<{ stream: NodeJS.ReadableStream; size?: number }> {
    const targetPath = this.resolveSafePath(key);
    const stat = await fsp.stat(targetPath);
    return {
      stream: fs.createReadStream(targetPath),
      size: stat.size,
    };
  }

  async getBuffer(key: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(key);
    return fsp.readFile(targetPath);
  }

  async delete(key: string): Promise<void> {
    const targetPath = this.resolveSafePath(key);
    try {
      await fsp.unlink(targetPath);
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code !== "ENOENT") {
        throw err;
      }
    }
  }
}

let cachedProvider: StorageProvider | null = null;

/**
 * Factory do provider de storage.
 * Para trocar para S3 ou Supabase Storage, adicione um novo adapter
 * implementando `StorageProvider` e selecione via `STORAGE_DRIVER`.
 */
export function getStorageProvider(): StorageProvider {
  if (cachedProvider) return cachedProvider;
  const driver = (process.env.STORAGE_DRIVER ?? "local").toLowerCase();

  switch (driver) {
    case "local":
    default:
      cachedProvider = new LocalDiskStorageProvider();
      return cachedProvider;
  }
}
