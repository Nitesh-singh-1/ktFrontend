const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export interface UploadedFileRef {
  /** Canonical MinIO/S3 object key — persist this in the owning row's documentPath. */
  objectKey: string;
  /** Absolute serve URL for display (<img src> / preview). */
  url: string;
  contentType: string;
}

/**
 * Uploads a document to tenant-aware object storage (MinIO/S3) via POST /api/files and
 * returns its object key + serve URL. Money-critical documents (bilty invoice scans,
 * PODs) go through here instead of being base64-embedded in the request body.
 *
 * Uses a bare fetch (not baseService) because the request is multipart/form-data — the
 * browser must set the Content-Type boundary itself, so we must NOT send a JSON header.
 */
async function upload(
  file: File,
  documentType: string,
  reference?: string,
): Promise<UploadedFileRef> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const tenantId = typeof window !== "undefined" ? localStorage.getItem("tenantId") : null;

  const form = new FormData();
  form.append("file", file);
  form.append("documentType", documentType);
  if (reference) form.append("reference", reference);

  const res = await fetch(`${BASE_URL}/files`, {
    method: "POST",
    headers: {
      // Intentionally no Content-Type — the browser sets the multipart boundary.
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(tenantId ? { "X-Tenant-ID": tenantId } : {}),
    },
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.message || `Upload failed (${res.status}).`);
  }

  return res.json();
}

/**
 * Fetch a stored document by its object key, sending the bearer token (the serve
 * endpoint is tenant-private, so a bare <img src> would 401). Returns a local blob
 * object URL for rendering/preview and whether it's an image. Caller should
 * URL.revokeObjectURL() when done.
 */
async function fetchObjectUrl(objectKey: string): Promise<{ url: string; isImage: boolean }> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const tenantId = typeof window !== "undefined" ? localStorage.getItem("tenantId") : null;

  const res = await fetch(`${BASE_URL}/files/${objectKey}`, {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(tenantId ? { "X-Tenant-ID": tenantId } : {}),
    },
  });
  if (!res.ok) throw new Error(`Could not load document (${res.status}).`);

  const blob = await res.blob();
  return { url: URL.createObjectURL(blob), isImage: blob.type.startsWith("image/") };
}

export const filesService = { upload, fetchObjectUrl };
