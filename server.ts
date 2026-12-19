import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const isProd = process.env.NODE_ENV === 'production';

// Keep legacy backup download route working
app.get('/download-zip', (_req, res) => {
  const zipPath = path.join(__dirname, 'JD-Deutsch.zip');
  if (fs.existsSync(zipPath)) {
    res.download(zipPath, 'JD-Deutsch.zip');
  } else {
    res.status(404).json({ error: 'Archive not found' });
  }
});

// Download route for the current modern React + TypeScript version
app.get('/download-modern-zip', (_req, res) => {
  const zipPath = path.join(__dirname, 'JD-Deutsch-Modern.zip');
  if (fs.existsSync(zipPath)) {
    res.download(zipPath, 'JD-Deutsch-Modern.zip');
  } else {
    res.status(404).json({ error: 'Archive not found' });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir, { dotfiles: 'deny' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`JD Deutsch running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
