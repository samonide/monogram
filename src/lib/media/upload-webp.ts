export interface UploadPresignResponse {
  uploadUrl?: unknown;
  publicUrl?: unknown;
  requiredHeaders?: unknown;
  error?: unknown;
}

export async function uploadWebpBlob(
  blob: Blob,
  kind: "avatar" | "project" | "gallery",
  itemId?: string,
  imageId?: string,
): Promise<string> {
  const res = await fetch("/api/media/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind,
      ...(itemId ? { itemId } : {}),
      ...(imageId ? { imageId } : {}),
      contentType: "image/webp",
      sizeBytes: blob.size,
    }),
  });
  const body = (await res.json().catch(() => ({}))) as UploadPresignResponse;
  if (!res.ok || typeof body.uploadUrl !== "string" || typeof body.publicUrl !== "string") {
    throw new Error(
      typeof body.error === "string" ? body.error : "Could not start the photo upload.",
    );
  }
  const headers: Record<string, string> = {};
  if (body.requiredHeaders && typeof body.requiredHeaders === "object") {
    for (const [name, value] of Object.entries(body.requiredHeaders as Record<string, unknown>)) {
      if (typeof value === "string") headers[name] = value;
    }
  }
  const put = await fetch(body.uploadUrl, { method: "PUT", headers, body: blob });
  if (!put.ok) throw new Error("Photo upload failed — please try again.");
  return body.publicUrl;
}
