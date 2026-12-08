export const CLOUD_MODE = import.meta.env.MODE === "sites" || import.meta.env.VITE_SITES_FEEDS === "1";
export interface CloudUser { id: string; email: string; displayName: string }
export class CloudError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
export async function cloudJson<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(path, { ...options, credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(15000),
    headers: { "Content-Type": "application/json", ...options.headers } });
  if (response.status === 401 || response.redirected) throw new CloudError("请先登录后使用云端机位库", 401);
  if (!response.headers.get("content-type")?.includes("application/json")) throw new CloudError("云端响应无效，请重新登录或稍后重试", response.status);
  const value = await response.json();
  if (!response.ok) throw new CloudError(value.error || `云端服务返回 ${response.status}`, response.status);
  return value as T;
}
