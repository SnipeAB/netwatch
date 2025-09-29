import type { Device } from '../types'

export function StatusBadge({ online }: { online: Device['online'] }) {
  return (
    <span className={`badge ${online ? 'green' : 'red'}`}>
      {online ? 'Online' : 'Offline'}
    </span>
  )
}
