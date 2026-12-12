/**
 * Client-side WebP compression (DESIGN.md §2/§5): decode with
 * `createImageBitmap`, draw onto Canvas/OffscreenCanvas entirely in
 * the browser, and emit WebP — zero bytes flow through the Worker.
 *
 * Avatars are center-cropped squares (≤200 KB); project thumbnails
 * preserve aspect ratio with the longest side capped (≤250 KB). Both
 * share the single encoder below (quality-stepping lives in one place).
 */

export const MAX_RAW_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_COMPRESSED_AVATAR_BYTES = 200 * 1024; // 200 KB
export const MAX_COMPRESSED_THUMBNAIL_BYTES = 250 * 1024; // 250 KB
export const ALLOWED_AVATAR_MIME_TYPES: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export interface ImageFileLike {
  type: string;
  size: number;
  name?: string;
}

export interface ValidateImageFileResult {
  valid: boolean;
  ok: boolean;
  error: string | null;
}

export function validateImageFile(file: ImageFileLike): ValidateImageFileResult {
  if (!file || typeof file.type !== "string") {
    return { valid: false, ok: false, error: "No file selected" };
  }
  if (!ALLOWED_AVATAR_MIME_TYPES.includes(file.type)) {
    return {
      valid: false,
      ok: false,
      error: "Please choose a JPEG, PNG, or WebP image",
    };
  }
  if (typeof file.size !== "number" || !Number.isFinite(file.size) || file.size < 0) {
    return { valid: false, ok: false, error: "Could not read that file" };
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return {
      valid: false,
      ok: false,
      error: "Image is too large — please choose one under 5 MB",
    };
  }
  if (file.size === 0) {
    return { valid: false, ok: false, error: "That file is empty" };
  }
  return { valid: true, ok: true, error: null };
}

export interface CompressAvatarOptions {
  /** Output square edge in pixels. */
  size?: number;
  /** Starting WebP quality (0–1); stepped down while over 200 KB. */
  quality?: number;
}

export interface CompressThumbnailOptions {
  /** Longest output side in pixels (aspect ratio preserved, never upscaled). */
  maxDimension?: number;
  /** Starting WebP quality (0–1); stepped down while over 250 KB. */
  quality?: number;
}

export interface CompressedImage {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
}

/** Backwards-compatible alias for the avatar result shape. */
export type CompressedAvatar = CompressedImage;
export type CompressedThumbnail = CompressedImage;

type CanvasLike = HTMLCanvasElement | OffscreenCanvas;

function makeCanvas(width: number, height: number): CanvasLike {
  const Offscreen = (globalThis as { OffscreenCanvas?: typeof OffscreenCanvas }).OffscreenCanvas;
  if (typeof Offscreen === "function") {
    return new Offscreen(width, height);
  }
  const doc = (globalThis as { document?: Document }).document;
  if (!doc) throw new Error("Canvas is not available in this environment");
  const canvas = doc.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function canvasToBlob(canvas: CanvasLike, quality: number): Promise<Blob> {
  const offscreen = canvas as OffscreenCanvas;
  if (typeof offscreen.convertToBlob === "function") {
    return offscreen.convertToBlob({ type: "image/webp", quality });
  }
  const htmlCanvas = canvas as HTMLCanvasElement;
  return new Promise<Blob>((resolve, reject) => {
    htmlCanvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode image as WebP"))),
      "image/webp",
      quality,
    );
  });
}

function blobToDataUrl(blob: Blob, canvas: CanvasLike, quality: number): Promise<string> {
  const FileReaderCtor = (globalThis as { FileReader?: typeof FileReader }).FileReader;
  if (typeof FileReaderCtor === "function") {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReaderCtor();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not read compressed image"));
      reader.readAsDataURL(blob);
    });
  }
  const htmlCanvas = canvas as HTMLCanvasElement;
  if (typeof htmlCanvas.toDataURL === "function") {
    return Promise.resolve(htmlCanvas.toDataURL("image/webp", quality));
  }
  return Promise.reject(new Error("Could not read compressed image"));
}

interface DecodedImage {
  bitmap: ImageBitmap;
  width: number;
  height: number;
}

async function decodeImage(file: File | ImageFileLike): Promise<DecodedImage> {
  const bitmapCtor = (globalThis as { createImageBitmap?: typeof createImageBitmap })
    .createImageBitmap;
  if (typeof bitmapCtor !== "function") {
    throw new Error("Image decoding is not available in this browser");
  }
  const bitmap = await bitmapCtor(file as Blob);
  return { bitmap, width: bitmap.width, height: bitmap.height };
}

function canvasContext(canvas: CanvasLike): CanvasRenderingContext2D {
  const ctx = (canvas as HTMLCanvasElement).getContext("2d") as CanvasRenderingContext2D | null;
  if (!ctx) throw new Error("Canvas 2D is not available in this browser");
  return ctx;
}

interface EncodeOptions {
  startQuality: number;
  maxBytes: number;
  width: number;
  height: number;
}

/**
 * Shared WebP encoder: steps quality down from `startQuality` in 0.15
 * increments (floor 0.4) until the blob fits `maxBytes`, then returns
 * the blob + data URL. Used by both avatar and thumbnail compression.
 */
export async function encodeWebpWithQualitySteps(
  canvas: CanvasLike,
  options: EncodeOptions,
): Promise<CompressedImage> {
  const startQuality = Math.min(1, Math.max(0.1, options.startQuality));

  const qualities: number[] = [];
  for (let q = startQuality; q >= 0.4; q -= 0.15) {
    qualities.push(Number(q.toFixed(2)));
  }
  if (qualities[qualities.length - 1] !== 0.4) qualities.push(0.4);

  let chosenQuality = qualities[qualities.length - 1];
  let blob: Blob | null = null;
  for (const q of qualities) {
    blob = await canvasToBlob(canvas, q);
    chosenQuality = q;
    if (blob.size <= options.maxBytes) break;
  }
  if (!blob) throw new Error("Could not encode image as WebP");
  const dataUrl = await blobToDataUrl(blob, canvas, chosenQuality);
  return { blob, dataUrl, width: options.width, height: options.height };
}

function assertValidImageFile(file: File | ImageFileLike): void {
  const check = validateImageFile(file);
  if (!check.valid) {
    throw new Error(check.error ?? "Invalid image file");
  }
}

/**
 * Center-crop `file` to a square and output WebP at `size`px.
 * Quality steps down from the starting value until the blob is
 * ≤ 200 KB (or the lowest step is reached).
 */
export async function compressAvatarToWebp(
  file: File | ImageFileLike,
  options: CompressAvatarOptions = {},
): Promise<CompressedAvatar> {
  assertValidImageFile(file);

  const size = Math.max(1, Math.round(options.size ?? 400));
  const startQuality = options.quality ?? 0.85;

  const { bitmap } = await decodeImage(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = Math.floor((bitmap.width - side) / 2);
    const sy = Math.floor((bitmap.height - side) / 2);

    const canvas = makeCanvas(size, size);
    const ctx = canvasContext(canvas);
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);

    return encodeWebpWithQualitySteps(canvas, {
      startQuality,
      maxBytes: MAX_COMPRESSED_AVATAR_BYTES,
      width: size,
      height: size,
    });
  } finally {
    bitmap.close?.();
  }
}

/**
 * Scale `file` so its longest side is ≤ `maxDimension` (aspect ratio
 * preserved, never upscaled) and output WebP. Quality steps down from
 * the starting value until the blob is ≤ 250 KB.
 */
export async function compressThumbnailToWebp(
  file: File | ImageFileLike,
  options: CompressThumbnailOptions = {},
): Promise<CompressedThumbnail> {
  assertValidImageFile(file);

  const maxDimension = Math.max(1, Math.round(options.maxDimension ?? 800));
  const startQuality = options.quality ?? 0.85;

  const { bitmap } = await decodeImage(file);
  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    const scale = longest > maxDimension ? maxDimension / longest : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = makeCanvas(width, height);
    const ctx = canvasContext(canvas);
    ctx.drawImage(bitmap, 0, 0, bitmap.width, bitmap.height, 0, 0, width, height);

    return encodeWebpWithQualitySteps(canvas, {
      startQuality,
      maxBytes: MAX_COMPRESSED_THUMBNAIL_BYTES,
      width,
      height,
    });
  } finally {
    bitmap.close?.();
  }
}
