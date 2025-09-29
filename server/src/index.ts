import express, { Request, Response } from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Temporary stub: returns sample data. Replace with real network scan logic later.
app.get('/api/devices', (_req: Request, res: Response) => {
  const sample = [
    {
      id: 'local-1',
      name: 'Localhost',
      ip: '127.0.0.1',
      mac: null,
      online: true,
      cpu: { usage: 12 },
      gpu: { usage: null },
    },
  ];
  res.json(sample);
});

app.listen(PORT, () => {
  console.log(`netwatch server listening on http://localhost:${PORT}`);
});
