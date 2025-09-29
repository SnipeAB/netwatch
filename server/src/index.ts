import express, { Request, Response } from 'express';
import cors from 'cors';
import { scanNetwork } from './network/scan';

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Network discovery: fast LAN sweep + ARP parsing
app.get('/api/devices', async (_req: Request, res: Response) => {
  try {
    const devices = await scanNetwork();
    res.json(devices);
  } catch (e: any) {
    console.error('scan error', e);
    res.status(500).json({ error: e?.message ?? 'scan failed' });
  }
});

// Deep scan on demand
app.post('/api/scan', async (req: Request, res: Response) => {
  try {
    const devices = await scanNetwork({ deep: true });
    res.json(devices);
  } catch (e: any) {
    console.error('deep scan error', e);
    res.status(500).json({ error: e?.message ?? 'scan failed' });
  }
});

app.listen(PORT, () => {
  console.log(`netwatch server listening on http://localhost:${PORT}`);
});
