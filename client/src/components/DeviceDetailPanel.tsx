import { Device } from '../types'

interface Props {
  device: Device | null
  onClose: () => void
}

export function DeviceDetailPanel({ device, onClose }: Props) {
  if (!device) return null
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true">
      <div className="modal">
        <header>
          <h3 style={{ margin: 0 }}>{device.name}</h3>
          <button className="close" onClick={onClose} aria-label="Close">Close</button>
        </header>
        <div>
          <dl>
            <div style={{ display: 'flex', gap: 8 }}>
              <dt style={{ minWidth: 80 }}>IP</dt>
              <dd>{device.ip}</dd>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <dt style={{ minWidth: 80 }}>MAC</dt>
              <dd>{device.mac ?? '—'}</dd>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <dt style={{ minWidth: 80 }}>Status</dt>
              <dd>{device.online ? 'Online' : 'Offline'}</dd>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <dt style={{ minWidth: 80 }}>CPU</dt>
              <dd>{device.cpu.usage ?? 'n/a'}%</dd>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <dt style={{ minWidth: 80 }}>GPU</dt>
              <dd>{device.gpu.usage ?? 'n/a'}%</dd>
            </div>
          </dl>
          <hr style={{ borderColor: 'var(--border)', borderStyle: 'solid', borderWidth: 1, borderBottom: 0, margin: '12px 0' }} />
          <p className="muted">Future: actions (ping, wake-on-LAN), historical metrics, tags, notes.</p>
        </div>
      </div>
    </div>
  )
}
