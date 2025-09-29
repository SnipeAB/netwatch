export interface Device {
  id: string
  name: string
  ip: string
  mac: string | null
  online: boolean
}
