import os from 'os'
import { execFile as _execFile } from 'child_process'
import { promisify } from 'util'
import dns from 'dns'
import mdns from 'multicast-dns'

const execFile = promisify(_execFile)
const rdns = dns.promises

export interface DiscoveredDevice {
  id: string
  name: string
  ip: string
  mac: string | null
  online: boolean
}

function isPrivate(ip: string): boolean {
  const n = ipToInt(ip)
  // 10.0.0.0/8
  if ((n & 0xff000000) === 0x0a000000) return true
  // 172.16.0.0/12
  if ((n & 0xfff00000) === 0xac100000) return true
  // 192.168.0.0/16
  if ((n & 0xffff0000) === 0xc0a80000) return true
  return false
}

function ipToInt(ip: string): number {
  return ip.split('.').reduce((acc, oct) => (acc << 8) + (parseInt(oct, 10) & 0xff), 0) >>> 0
}

function intToIp(n: number): string {
  return [24, 16, 8, 0].map(shift => ((n >>> shift) & 0xff)).join('.')
}

async function getDefaultIPv4ViaRoutePrint(): Promise<string | null> {
  if (process.platform !== 'win32') return null
  try {
    const { stdout } = await execFile('route', ['PRINT'])
    // Find the IPv4 Route Table section and default route line (0.0.0.0  0.0.0.0)
    const lines = stdout.split(/\r?\n/)
    let inV4 = false
    for (const line of lines) {
      if (/^\s*IPv4 Route Table/i.test(line)) { inV4 = true; continue }
      if (inV4) {
        // Default route: Network Destination 0.0.0.0  Netmask 0.0.0.0
        // Columns typically: Destination  Netmask  Gateway  Interface  Metric
        const m = line.match(/\s*0\.0\.0\.0\s+0\.0\.0\.0\s+\S+\s+(\d+\.\d+\.\d+\.\d+)/)
        if (m) {
          return m[1] || null
        }
      }
    }
  } catch {
    // ignore
  }
  return null
}

async function getPrimaryIPv4(): Promise<{ address: string; netmask: string } | null> {
  // Try default route first (Windows): yields the interface IPv4 used for outbound traffic
  const viaRoute = await getDefaultIPv4ViaRoutePrint()
  const ifs = os.networkInterfaces()
  if (viaRoute && ifs) {
    for (const key of Object.keys(ifs)) {
      const list = ifs[key] || []
      for (const info of list) {
        if (info && info.family === 'IPv4' && info.address === viaRoute) {
          return { address: info.address, netmask: info.netmask }
        }
      }
    }
  }

  // Fallback: choose a private, non-internal address; prefer 192.168.* over 10.* if multiple
  let candidate: { address: string; netmask: string } | null = null
  for (const key of Object.keys(ifs)) {
    const list = ifs[key] || []
    for (const info of list) {
      if (info && info.family === 'IPv4' && !info.internal && isPrivate(info.address)) {
        const addr = info.address
        const prefScore = addr.startsWith('192.168.') ? 2 : addr.startsWith('172.') ? 1 : 0
        const candScore = candidate ? (candidate.address.startsWith('192.168.') ? 2 : candidate.address.startsWith('172.') ? 1 : 0) : -1
        if (!candidate || prefScore > candScore) {
          candidate = { address: info.address, netmask: info.netmask }
        }
      }
    }
  }
  return candidate
}

function calcRange(address: string, netmask: string): { start: number; end: number } {
  const addr = ipToInt(address)
  const mask = ipToInt(netmask)
  let network = (addr & mask) >>> 0
  let broadcast = (network | (~mask >>> 0)) >>> 0

  // Safety cap: if the subnet is larger than /24, limit to that /24 containing the host
  const hosts = (broadcast - network + 1) >>> 0
  if (hosts > 256) {
    network = (addr & 0xffffff00) >>> 0 // /24
    broadcast = (network | 0x000000ff) >>> 0
  }

  const start = (network + 1) >>> 0
  const end = (broadcast - 1) >>> 0
  return { start, end }
}

async function ping(ip: string, timeoutMs = 200): Promise<boolean> {
  try {
    // Windows ping: -n 1 (count), -w timeout (ms)
    const { stdout } = await execFile('ping', ['-n', '1', '-w', String(timeoutMs), ip])
    // Success typically contains 'TTL='
    return /ttl\=/i.test(stdout)
  } catch {
    return false
  }
}

async function parseArp(interfaceIp?: string): Promise<Record<string, string>> {
  const map: Record<string, string> = {}
  try {
    const { stdout } = await execFile('arp', ['-a'])
    const lines = stdout.split(/\r?\n/)
    let currentInterface: string | null = null
    for (const line of lines) {
      const hdr = line.match(/^\s*Interface:\s*(\d+\.\d+\.\d+\.\d+)/i)
      if (hdr) {
        currentInterface = hdr[1]
        continue
      }
      if (interfaceIp && currentInterface && currentInterface !== interfaceIp) {
        continue
      }
      const m = line.match(/\s*(\d+\.\d+\.\d+\.\d+)\s+([0-9a-f\-]{11,})\s+\w+/i)
      if (m) {
        const ip = m[1]
        const macRaw = m[2].toLowerCase()
        const mac = macRaw.includes('-') ? macRaw.replace(/-/g, ':') : macRaw
        map[ip] = mac
      }
    }
  } catch {
    // ignore
  }
  return map
}

async function reverseDns(ip: string, timeoutMs = 200): Promise<string | null> {
  try {
    const p = rdns.reverse(ip).then(names => names[0] || null).catch(() => null)
    const t = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))
    const r = await Promise.race<[string | null, null]>([p as any, t as any])
    return (Array.isArray(r) ? r[0] : r) as any
  } catch {
    return null
  }
}

async function reverseViaPingA(ip: string, timeoutMs = 500): Promise<string | null> {
  try {
    const { stdout } = await execFile('ping', ['-a', '-n', '1', '-w', String(timeoutMs), ip])
    const m = stdout.match(/Pinging\s+([^\s\[]+)\s+\[/i)
    return m ? m[1] : null
  } catch { return null }
}

async function reverseViaNbtstat(ip: string, timeoutMs = 800): Promise<string | null> {
  try {
    const p = execFile('nbtstat', ['-A', ip])
    const t = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs))
    const res = await Promise.race([p, t]) as any
    if (!res || !res.stdout) return null
    // Look for <00> UNIQUE entry (workstation service) as primary name
    const lines = String(res.stdout).split(/\r?\n/)
    for (const line of lines) {
      const m = line.match(/^\s*([A-Z0-9_-]{1,32})\s+<00>\s+UNIQUE/i)
      if (m) return m[1]
    }
    // Fallback: any NAME <00>
    for (const line of lines) {
      const m = line.match(/^\s*([A-Z0-9_-]{1,32})\s+<00>/i)
      if (m) return m[1]
    }
    return null
  } catch { return null }
}

interface ResolveOpts { deep?: boolean }
async function resolveName(ip: string, opts?: ResolveOpts): Promise<string | null> {
  const deep = Boolean(opts?.deep)
  // Try reverse DNS first
  const dnsName = await reverseDns(ip, deep ? 500 : 250)
  if (dnsName) return dnsName
  // Then ping -a (Windows can print the hostname)
  const pingName = await reverseViaPingA(ip, deep ? 1000 : 500)
  if (pingName) return pingName
  // Then NetBIOS name table
  const nbName = await reverseViaNbtstat(ip, deep ? 1500 : 800)
  return nbName
}

async function mdnsDiscover(timeoutMs: number): Promise<Map<string, string>> {
  const md = mdns()
  const mdMap = new Map<string, string>()
  const instances = new Set<string>()
  const srv = new Map<string, string>() // instance -> host.local
  const a = new Map<string, string>() // host.local -> ipv4

  const onResp = (res: any) => {
    const recs = [...(res.answers || []), ...(res.additionals || [])]
    for (const rr of recs) {
      const name = String((rr as any).name || '')
      const type = String((rr as any).type || '')
      if (type.toUpperCase() === 'PTR') {
        const data = String((rr as any).data || '')
        if (name.endsWith('._workstation._tcp.local') || name.endsWith('._device-info._tcp.local')) {
          if (data) instances.add(data)
        }
      } else if (type.toUpperCase() === 'SRV') {
        const data = (rr as any).data
        if (data && data.target) srv.set(name, String(data.target))
      } else if (type.toUpperCase() === 'A') {
        const ip = (rr as any).data
        if (typeof ip === 'string') a.set(name, ip)
      }
    }
  }

  md.on('response', onResp)

  try {
    md.query([{ name: '_workstation._tcp.local', type: 'PTR' }, { name: '_device-info._tcp.local', type: 'PTR' }])
  } catch {}

  await new Promise<void>(resolve => setTimeout(resolve, timeoutMs))

  try { md.removeListener('response', onResp); md.destroy() } catch {}

  // Compose IP->name from SRV/A chains
  for (const inst of instances) {
    const host = srv.get(inst)
    const ip = host ? a.get(host) : undefined
    if (ip) {
      const base = inst.replace('._workstation._tcp.local', '').replace('._device-info._tcp.local', '')
      mdMap.set(ip, base)
    }
  }
  // Fallback: any A record ending in .local
  for (const [host, ip] of a) {
    if (!mdMap.has(ip) && host.endsWith('.local')) {
      mdMap.set(ip, host.replace(/\.local\.?$/, ''))
    }
  }

  return mdMap
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length)
  let i = 0
  let active = 0
  return new Promise((resolve, reject) => {
    const next = () => {
      if (i === items.length && active === 0) return resolve(results)
      while (active < limit && i < items.length) {
        const idx = i++
        active++
        Promise.resolve(fn(items[idx], idx))
          .then((res) => { results[idx] = res as any })
          .catch(reject)
          .finally(() => { active--; next() })
      }
    }
    next()
  })
}

export interface ScanOptions { deep?: boolean }
export async function scanNetwork(opts?: ScanOptions): Promise<DiscoveredDevice[]> {
  const deep = Boolean(opts?.deep)
  const primary = await getPrimaryIPv4()
  if (!primary) {
    return [{ id: 'local-1', name: 'Localhost', ip: '127.0.0.1', mac: null, online: true }]
  }
  const { start, end } = calcRange(primary.address, primary.netmask)

  const ips: string[] = []
  for (let n = start; n <= end; n++) ips.push(intToIp(n))

  // Prefer to skip self IP in sweep
  const selfIdx = ips.indexOf(primary.address)
  if (selfIdx >= 0) ips.splice(selfIdx, 1)

  const concurrency = 64
  const pingTimeout = deep ? 500 : 200
  const pingResults = await mapLimit(ips, concurrency, async (ip) => ({ ip, ok: await ping(ip, pingTimeout) }))

  // Pull ARP after the sweep to populate MACs
  const arp = await parseArp(primary.address)

  // Compose device list from any host that responded to ping or appears in ARP
  const seen = new Map<string, DiscoveredDevice>()

  for (const { ip, ok } of pingResults) {
    if (!ok && !arp[ip]) continue
    seen.set(ip, {
      id: ip,
      name: ip, // will try to resolve below
      ip,
      mac: arp[ip] ?? null,
      online: ok || Boolean(arp[ip]),
    })
  }

  // mDNS discovery for hostnames
  try {
    const mdMap = await mdnsDiscover(deep ? 2000 : 800)
    for (const [ip, nm] of mdMap) {
      const d = seen.get(ip)
      if (d && (d.name === d.ip || !d.name)) d.name = nm
    }
  } catch {}

  // Best-effort hostnames: DNS -> ping -a -> NetBIOS; deeper scans allow more and slower timeouts
  const toName = Array.from(seen.keys()).filter(ip => {
    const d = seen.get(ip)!
    return d.name === d.ip
  }).slice(0, deep ? 500 : 200)
  const names = await mapLimit(toName, 10, async (ip) => ({ ip, name: await resolveName(ip, { deep }) }))
  for (const { ip, name } of names) {
    if (name && seen.has(ip)) {
      const d = seen.get(ip)!
      d.name = name
    }
  }

  // Determine local MAC from the selected interface
  const ifs = os.networkInterfaces()
  let selfMac: string | null = null
  for (const key of Object.keys(ifs)) {
    for (const info of (ifs[key] || [])) {
      if (info && info.family === 'IPv4' && info.address === primary.address && typeof (info as any).mac === 'string') {
        const macRaw = (info as any).mac as string
        selfMac = macRaw ? macRaw.toLowerCase() : null
      }
    }
  }

  // Ensure we include localhost entry for visibility, and enrich with hostname and MAC
  if (!seen.has(primary.address)) {
    seen.set(primary.address, {
      id: primary.address,
      name: os.hostname(),
      ip: primary.address,
      mac: selfMac || arp[primary.address] || null,
      online: true,
    })
  } else {
    const me = seen.get(primary.address)!
    me.name = os.hostname()
    me.mac = me.mac || selfMac || arp[primary.address] || null
  }

  return Array.from(seen.values()).sort((a, b) => a.ip.localeCompare(b.ip))
}