/**
 * Client-side mobile photo compressor for Work Orders.
 * Shrinks 5-10 MB iOS/Android camera photos down to ~60-90 KB JPEG data URLs
 * so live SSE sync and mobile data usage stay instantaneous.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1200,
  quality = 0.76
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Fotoğraf okunamadı.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Geçersiz görsel verisi.'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(result);
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed.length < result.length ? compressed : result);
        } catch {
          resolve(result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export interface AttachmentPayload {
  name: string;
  dataUrl: string;
  mime: string;
}

const MAX_DOC_BYTES = 3.5 * 1024 * 1024; // 3.5 MB safe JSON payload ceiling

/**
 * Reads an uploaded attachment (image or PDF/Word/Excel/TXT document) for Announcements & Requests.
 * Images are automatically compressed for mobile speed; documents are base64 data URL encoded.
 */
export async function readAttachmentFile(file: File): Promise<AttachmentPayload> {
  if (file.type.startsWith('image/')) {
    const dataUrl = await compressImageFile(file, 1400, 0.8);
    return {
      name: file.name,
      dataUrl,
      mime: 'image/jpeg',
    };
  }
  if (file.size > MAX_DOC_BYTES) {
    throw new Error('Dosya boyutu en fazla 3.5 MB olabilir.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Geçersiz dosya formatı.'));
        return;
      }
      resolve({
        name: file.name,
        dataUrl: reader.result,
        mime: file.type || 'application/octet-stream',
      });
    };
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return new Blob([], { type: fallbackMime });
  const header = dataUrl.slice(0, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const mimeMatch = /^data:([^;,]+)/i.exec(header);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const isBase64 = /;base64/i.test(header);
  if (isBase64) {
    const bin = atob(body);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}

/**
 * Safely opens a data: URL attachment in a new tab via a temporary Blob URL
 * (avoids Chrome & iOS Safari top-frame navigation blocking on data: URLs).
 */
export function openAttachmentSafely(dataUrl: string, fileName = 'ek-dosya', mime?: string): void {
  try {
    const blob = dataUrlToBlob(dataUrl, mime);
    const blobUrl = URL.createObjectURL(blob);
    const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
    if (!win) {
      downloadAttachmentSafely(dataUrl, fileName, mime);
    }
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  } catch {
    downloadAttachmentSafely(dataUrl, fileName, mime);
  }
}

/**
 * Safely triggers a file download for a data: URL attachment via Blob URL.
 */
export function downloadAttachmentSafely(dataUrl: string, fileName = 'ek-dosya', mime?: string): void {
  try {
    const blob = dataUrlToBlob(dataUrl, mime);
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName || 'ek-dosya';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15_000);
  } catch {
    // fallback no-op
  }
}
