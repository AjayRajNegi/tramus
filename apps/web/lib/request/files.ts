import { formatLimit } from "@tramus/protocol";
import type { FileValue } from "@/lib/store/w/tab.store.types";

export function readFileValue(file: File): Promise<FileValue> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve({
        base64: result.slice(result.indexOf(",") + 1),
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
      });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export const formatBytes = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${(bytes / 1024 / 1024).toFixed(2)} MB`;

/** An error message if adding `incoming` bytes would pass `limit`, else null. */
export function sizeError(
  incoming: number,
  alreadyUsed: number,
  limit: number,
): string | null {
  if (alreadyUsed + incoming <= limit) return null;
  return alreadyUsed > 0
    ? `Files would total ${formatBytes(alreadyUsed + incoming)}, over the ${formatLimit(limit)} limit.`
    : `${formatBytes(incoming)} is over the ${formatLimit(limit)} limit.`;
}
