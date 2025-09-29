export interface Device {
  id: string
  name: string
  ip: string
  mac: string | null
  online: boolean
  cpu: { usage: number | null }
  gpu: { usage: number | null }
}
