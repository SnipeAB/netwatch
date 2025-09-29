import { useEffect, useState } from 'react'
import './App.css'

interface Device {
  id: string;
  name: string;
  ip: string;
  mac: string | null;
  online: boolean;
  cpu: { usage: number | null };
  gpu: { usage: number | null };
}

function App() {
  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch('/api/devices')
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = await res.json()
        setDevices(data)
      } catch (e: any) {
        setError(e.message ?? 'Failed to load devices')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <div className="container">
      <h1>NetWatch</h1>
      {loading && <p>Loading devices…</p>}
      {error && <p style={{ color: 'red' }}>Error: {error}</p>}
      {!loading && !error && (
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>IP</th>
              <th>MAC</th>
              <th>Status</th>
              <th>CPU %</th>
              <th>GPU %</th>
            </tr>
          </thead>
          <tbody>
            {devices.map((d) => (
              <tr key={d.id}>
                <td>{d.name}</td>
                <td>{d.ip}</td>
                <td>{d.mac ?? '—'}</td>
                <td>{d.online ? 'Online' : 'Offline'}</td>
                <td>{d.cpu.usage ?? 'n/a'}</td>
                <td>{d.gpu.usage ?? 'n/a'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

export default App
