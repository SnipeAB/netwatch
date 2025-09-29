import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'

const mockDevices = [
  { id: 'a', name: 'Device A', ip: '10.0.0.1', mac: 'AA:BB:CC', online: true, cpu: { usage: 15 }, gpu: { usage: null } },
  { id: 'b', name: 'Device B', ip: '10.0.0.2', mac: null, online: false, cpu: { usage: null }, gpu: { usage: 42 } },
]

beforeEach(() => {
  vi.restoreAllMocks()
})

function mockFetchDevicesOnce(devices = mockDevices) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => devices }))
}

describe('App', () => {
  it('renders heading and loads devices', async () => {
    mockFetchDevicesOnce()
    render(<App />)
    expect(await screen.findByRole('heading', { name: /netwatch/i })).toBeInTheDocument()
    // One of the mocked rows should render
    expect(await screen.findByText('Device A')).toBeInTheDocument()
  })

  it('filters by search', async () => {
    mockFetchDevicesOnce()
    render(<App />)
    // Wait for rows
    await screen.findByText('Device A')
    const search = screen.getByRole('textbox', { name: /search devices/i })
    await userEvent.clear(search)
    await userEvent.type(search, '10.0.0.2')
    // Now only Device B's IP should be in the table
    expect(screen.queryByText('Device A')).not.toBeInTheDocument()
    const ipCell = await screen.findByText('10.0.0.2')
    expect(ipCell).toBeInTheDocument()
  })
})
