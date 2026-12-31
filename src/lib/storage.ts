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

/**
 * Cofre no D1 (produção Cloudflare, R2 não habilitado): arquivo fatiado
 * em base64 na tabela documento_chunks. Limite prático: arquivos de
 * certidão (PDFs pequenos). Para arquivos grandes, habilitar R2 depois.
 */
const D1_CHUNK_BYTES = 256 * 1024;

interface D1Like {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      run(): Promise<unknown>;
      all<T>(): Promise<{ results: T[] }>;
    };
  };
}

function getD1(): D1Like {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { getCloudflareContext } = require("@opennextjs/cloudflare");
  const env = getCloudflareContext().env as { DB?: D1Like };
  if (!env.DB) throw new Error("Binding D1 'DB' não configurado no Worker.");
  return env.DB;
}

export class D1ChunkStorageProvider implements StorageProvider {
  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    const orgFolder = sanitizeFileName(input.organizationId || "default");
    const safeFileName = sanitizeFileName(input.fileName);
    const key = `${orgFolder}/${crypto.randomUUID()}-${safeFileName}`;
    const d1 = getD1();
    const totalChunks = Math.max(
      1,
      Math.ceil(input.buffer.length / D1_CHUNK_BYTES),
    );
    for (let i = 0; i < totalChunks; i++) {
      const slice = input.buffer.subarray(
        i * D1_CHUNK_BYTES,
        (i + 1) * D1_CHUNK_BYTES,
      );
      await d1
        .prepare(
          "INSERT INTO documento_chunks (id, storage_key, chunk_index, data_base64, created_at) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(
          crypto.randomUUID(),
          key,
          i,
          slice.toString("base64"),
          Date.now(),
        )
        .run();
    }
    return { key, url: `d1://${key}` };
  }

  async getBuffer(key: string): Promise<Buffer> {
    const cleanKey = key.startsWith("d1://") ? key.slice("d1://".length) : key;
    const { results } = await getD1()
      .prepare(
        "SELECT data_base64 FROM documento_chunks WHERE storage_key = ? ORDER BY chunk_index ASC",
      )
      .bind(cleanKey)
      .all<{ data_base64: string }>();
    if (results.length === 0) {
      throw new Error("Arquivo não encontrado no cofre D1.");
    }
    return Buffer.concat(
      results.map((r) => Buffer.from(r.data_base64, "base64")),
    );
  }

  async getStream(
    key: string,
  ): Promise<{ stream: NodeJS.ReadableStream; size?: number }> {
    const buffer = await this.getBuffer(key);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Readable } = require("node:stream");
    return { stream: Readable.from(buffer), size: buffer.length };
  }

  async delete(key: string): Promise<void> {
    const cleanKey = key.startsWith("d1://") ? key.slice("d1://".length) : key;
    await getD1()
      .prepare("DELETE FROM documento_chunks WHERE storage_key = ?")
      .bind(cleanKey)
      .run();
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
    case "d1":
      cachedProvider = new D1ChunkStorageProvider();
      return cachedProvider;
    case "local":
    default:
      cachedProvider = new LocalDiskStorageProvider();
      return cachedProvider;
  }
}
