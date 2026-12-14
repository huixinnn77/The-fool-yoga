export async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(`API ${response.status}: ${JSON.stringify(body?.detail ?? '請查看後端日誌')}`);
  }
  return response.status === 204 ? null : response.json();
}
