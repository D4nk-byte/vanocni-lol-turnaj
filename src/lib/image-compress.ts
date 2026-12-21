/**
 * Automatically resizes and compresses large raster images (PNG/JPG/WEBP)
 * in the browser before upload so users never hit size errors while keeping
 * logos crisp (256x256 Retina) and super lightweight (~15-30 KB).
 * Animated GIFs and SVGs are returned untouched.
 */
export async function compressImageForUpload(
  file: File,
  maxDim = 256,
  quality = 0.85
): Promise<File> {
  if (
    typeof window === "undefined" ||
    file.type === "image/gif" ||
    file.type === "image/svg+xml" ||
    !file.type.startsWith("image/")
  ) {
    return file;
  }

  // Already small enough (< 80 KB) — no need to re-encode
  if (file.size <= 80 * 1024) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/webp", quality)
    );
    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "icon";
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
}
