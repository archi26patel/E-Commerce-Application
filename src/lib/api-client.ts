export async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const details = payload?.error?.details
      ? payload.error.details
          .map((d: { path: string; message: string }) => `${d.path}: ${d.message}`)
          .join('; ')
      : null;
    throw new Error(details || payload?.error?.message || `Request failed (${res.status})`);
  }
  return payload.data as T;
}
