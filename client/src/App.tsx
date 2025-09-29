import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import type { Device } from './types'
import { api } from './api/client'
import { StatusBadge } from './components/StatusBadge'
import { DeviceDetailPanel } from './components/DeviceDetailPanel'


type SortKey = 'name' | 'ip' | 'online'

type SortDir = 'asc' | 'desc'

function App() {
  const [devices, setDevices] = useState<Device[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'offline'>('all')
  const [sortKey, setSortKey] = useState<SortKey>('name')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [selected, setSelected] = useState<Device | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const intervalRef = useRef<number | null>(null)

  const load = async () => {
    try {
      setIsRefreshing(true)
      const data = await api.getDevices()
      setDevices(data)
      setError(null)
      setLastUpdated(new Date())
    } catch (e: any) {
      setError(e.message ?? 'Failed to load devices')
    } finally {
      setLoading(false)
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    load()
    intervalRef.current = window.setInterval(() => { load() }, 15000)
    return () => { if (intervalRef.current) window.clearInterval(intervalRef.current) }
  }, [])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    let list = devices
    if (q) {
      list = list.filter(d =>
        d.name.toLowerCase().includes(q) ||
        d.ip.toLowerCase().includes(q) ||
        (d.mac ?? '').toLowerCase().includes(q)
      )
    }
    if (statusFilter !== 'all') {
      const on = statusFilter === 'online'
      list = list.filter(d => d.online === on)
    }
    const sorted = [...list].sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1
      switch (sortKey) {
        case 'name':
          return a.name.localeCompare(b.name) * dir
        case 'ip':
          return a.ip.localeCompare(b.ip) * dir
        case 'online':
          return (Number(a.online) - Number(b.online)) * dir
        default:
          return 0
      }
    })
    return sorted
  }, [devices, search, statusFilter, sortKey, sortDir])

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const scanNow = async () => {
    try {
      setIsScanning(true)
      const data = await api.scanNow()
      setDevices(data)
      setError(null)
      setLastUpdated(new Date())
    } catch (e: any) {
      setError(e.message ?? 'Scan failed')
    } finally {
      setIsScanning(false)
    }
  }

  return (
    <div className="container">
      <header className="header">
        <h1>NetWatch</h1>
        <div className="header-actions">
          <input
            aria-label="Search devices"
            className="input"
            placeholder="Search name, IP, MAC"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            aria-label="Filter status"
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
          >
            <option value="all">All</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
          </select>
          <button className="btn" onClick={() => load()} disabled={isRefreshing || isScanning}>
            {isRefreshing ? 'Refreshing…' : 'Refresh'}
          </button>
          <button className="btn" onClick={scanNow} disabled={isScanning}>
            {isScanning ? 'Scanning…' : 'Scan now'}
          </button>
          <span className="meta">
            {lastUpdated && (
              <>Updated {lastUpdated.toLocaleTimeString()}</>
            )}
          </span>
        </div>
      </header>

      {loading && <p className="muted">Loading devices…</p>}
      {error && <p className="error">Error: {error}</p>}

      {!loading && !error && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>
                  <button className="th-btn" onClick={() => toggleSort('name')}>
                    Name {sortKey === 'name' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </button>
                </th>
                <th>
                  <button className="th-btn" onClick={() => toggleSort('ip')}>
                    IP {sortKey === 'ip' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </button>
                </th>
                <th>MAC</th>
                <th>
                  <button className="th-btn" onClick={() => toggleSort('online')}>
                    Status {sortKey === 'online' ? (sortDir === 'asc' ? '▲' : '▼') : ''}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id} className="row" onClick={() => setSelected(d)}>
                  <td>{d.name}</td>
                  <td>{d.ip}</td>
                  <td>{d.mac ?? '—'}</td>
                  <td><StatusBadge online={d.online} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <DeviceDetailPanel device={selected} onClose={() => setSelected(null)} />
    </div>
  )
}

export default App
