const base = '' as const

async function fetchJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`HTTP ${res.status}${text ? `: ${text}` : ''}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  getDevices: () => fetchJSON<import('../types').Device[]>('/api/devices'),
  getHealth: () => fetchJSON<{ status: string; time: string }>('/api/health'),
  scanNow: () => fetchJSON<import('../types').Device[]>('/api/scan', { method: 'POST' }),
}
