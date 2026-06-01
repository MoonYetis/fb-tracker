import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import { dbOps, getDbPath } from './db.js';
import { startSyncer, setBroadcastCallback } from './syncer.js';
import { isRpcSimulated } from './rpc.js';

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.json());

// Setup CORS headers manually for API requests
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  next();
});

// Clients set for WebSocket broadcast
const activeClients = new Set<WebSocket>();

wss.on('connection', (ws) => {
  activeClients.add(ws);
  console.log(`[WS] Client connected. Total clients: ${activeClients.size}`);

  // Send initial welcome message and current stats
  const welcomeMessage = {
    type: 'welcome',
    data: {
      message: 'MoonYetis FB Tracker WebSockets Active',
      stats: dbOps.getStats(),
      isSimulated: isRpcSimulated()
    }
  };
  ws.send(JSON.stringify(welcomeMessage));

  ws.on('close', () => {
    activeClients.delete(ws);
    console.log(`[WS] Client disconnected. Total clients: ${activeClients.size}`);
  });

  ws.on('error', (err) => {
    console.error('[WS ERROR]', err);
    activeClients.delete(ws);
  });
});

// Configure the syncer to broadcast events to all active WebSocket clients
setBroadcastCallback((event, data) => {
  const payload = JSON.stringify({
    type: event,
    data: data
  });

  for (const client of activeClients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  }
});

// ==========================================
// REST API ENDPOINTS
// ==========================================

// 1. GET /api/stats -> supply total, tx count, volume
app.get('/api/stats', (req, res) => {
  try {
    const stats = dbOps.getStats();
    res.json({
      success: true,
      data: {
        ...stats,
        isSimulated: isRpcSimulated(),
        dbPath: getDbPath(),
        uptime: '42d 11h', // Static network design parameter
        version: '0.21.0-FB'
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 2. GET /api/address/:addr -> balance + últimas tx
app.get('/api/address/:addr', (req, res) => {
  const address = req.params.addr;
  try {
    const balanceInfo = dbOps.getBalance(address) || { address, balance: 0 };
    const transactions = dbOps.getAddressTransactions(address, 30);
    res.json({
      success: true,
      data: {
        address: balanceInfo.address,
        balance: balanceInfo.balance,
        transactions
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 3. GET /api/top-holders -> top 100 wallets por balance
app.get('/api/top-holders', (req, res) => {
  try {
    const holders = dbOps.getTopHolders(100);
    res.json({
      success: true,
      data: holders
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 4. GET /api/flow/:addr -> historial de flujos entrada/salida
app.get('/api/flow/:addr', (req, res) => {
  const address = req.params.addr;
  try {
    const flows = dbOps.getAddressFlows(address, 50);
    res.json({
      success: true,
      data: flows
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 5. GET /api/tx/latest -> helper endpoint for latest confirmed transactions
app.get('/api/tx/latest', (req, res) => {
  try {
    const txs = dbOps.getLatestTransactions(40);
    res.json({
      success: true,
      data: txs
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ==========================================
// FRONTEND SERVING (Vite Pipeline Integration)
// ==========================================

const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  // Start the syncer loop
  await startSyncer();

  if (!isProd) {
    // Development mode: Integrate Vite Middleware Mode
    console.log('[SERVER] Running in DEVELOPMENT mode. Loading Vite dev middleware...');
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production mode: Serve pre-built static files from /dist
    console.log('[SERVER] Running in PRODUCTION mode. Serving static build directory...');
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[SERVER] MoonYetis FB Tracker listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[SERVER CRASH] Failed to bootstrap application server:', err);
});
