import { useEffect, useState, useRef } from 'react';
import { 
  Activity, 
  Clock, 
  Wallet, 
  Database, 
  TrendingUp, 
  Zap, 
  Sparkles, 
  Globe, 
  ChevronRight, 
  ArrowRightLeft, 
  X, 
  RefreshCw,
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  Coins
} from 'lucide-react';
import FlowGraph from './components/FlowGraph';
import LiveFeed from './components/LiveFeed';
import TopHolders from './components/TopHolders';
import AddressSearch from './components/AddressSearch';

interface Stats {
  totalSupply: number;
  totalVolume24h: number;
  activeAddresses: number;
  txCount24h: number;
  currentHeight: number;
  mempoolSize: number;
  isSimulated: boolean;
  dbPath: string;
  uptime: string;
  version: string;
}

interface Holder {
  address: string;
  balance: number;
  share: number;
}

interface Tx {
  txid: string;
  from_addresses: string[];
  to_addresses: string[];
  amount: number;
  fee: number;
  fee_rate: number;
  timestamp: number;
}

interface Flow {
  id: number;
  address: string;
  txid: string;
  type: 'incoming' | 'outgoing';
  amount: number;
  timestamp: number;
  other_address: string;
}

interface AddressData {
  address: string;
  balance: number;
  transactions: Tx[];
}

export default function App() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [holders, setHolders] = useState<Holder[]>([]);
  const [liveTxs, setLiveTxs] = useState<Tx[]>([]);
  const [latestTxForGraph, setLatestTxForGraph] = useState<Tx | null>(null);

  // Address Inspector States
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);
  const [addressData, setAddressData] = useState<AddressData | null>(null);
  const [addressFlows, setAddressFlows] = useState<Flow[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // WebSocket statuses
  const [wsStatus, setWsStatus] = useState<'connecting' | 'open' | 'closed'>('connecting');
  const [apiLatency, setApiLatency] = useState<number>(12);

  // Poll for API Latency
  useEffect(() => {
    const measureLatency = async () => {
      const start = performance.now();
      try {
        await fetch('/api/stats');
        setApiLatency(Math.round(performance.now() - start));
      } catch (e) {
        // quiet ignore
      }
    };
    const interval = setInterval(measureLatency, 8000);
    return () => clearInterval(interval);
  }, []);

  // Fetch initial REST data
  const fetchData = async () => {
    try {
      const statsRes = await fetch('/api/stats');
      const statsJson = await statsRes.json();
      if (statsJson.success) setStats(statsJson.data);

      const holdersRes = await fetch('/api/top-holders');
      const holdersJson = await holdersRes.json();
      if (holdersJson.success) setHolders(holdersJson.data);

      const txsRes = await fetch('/api/tx/latest');
      const txsJson = await txsRes.json();
      if (txsJson.success) setLiveTxs(txsJson.data);
    } catch (err) {
      console.error('[API Error] Could not load initial state:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // WebSocket setup
  useEffect(() => {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}/ws`;
    
    console.log('[WS] Connecting to:', wsUrl);
    let socket: WebSocket;
    
    const connect = () => {
      socket = new WebSocket(wsUrl);
      setWsStatus('connecting');

      socket.onopen = () => {
        setWsStatus('open');
        console.log('[WS] Tunnel established successfully.');
      };

      socket.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data);
          const { type, data } = payload;

          if (type === 'welcome') {
            if (data.stats) setStats(data.stats);
          } else if (type === 'mempool_tx') {
            // Prepend new transaction
            setLiveTxs((prev) => {
              const updated = [data, ...prev];
              return updated.slice(0, 40); // cap at 40
            });
            // Feed graph
            setLatestTxForGraph(data);
            
            // Adjust local state stats counter lightly
            setStats((prev) => {
              if (!prev) return null;
              return {
                ...prev,
                mempoolSize: prev.mempoolSize + 1,
                totalVolume24h: prev.totalVolume24h + data.amount,
                txCount24h: prev.txCount24h + 1
              };
            });
          } else if (type === 'block_update') {
            console.log(`[WS BLOCK ALERT] New block ${data.height} detected.`);
            // Increment block height
            setStats((prev) => {
              if (!prev) return null;
              return {
                ...prev,
                currentHeight: data.height,
                mempoolSize: Math.max(0, prev.mempoolSize - 5) // Clear some mempool size
              };
            });
            // Reload database leaderboard
            fetchData();
          } else if (type === 'stats_update') {
            setStats(data);
          }
        } catch (jsonErr) {
          console.error('[WS JSON ERROR]', jsonErr);
        }
      };

      socket.onclose = () => {
        setWsStatus('closed');
        console.warn('[WS CLIENT] Connection closed. Retrying in 5s...');
        setTimeout(connect, 5000);
      };

      socket.onerror = (e) => {
        console.error('[WS SOCKET ERROR]', e);
        socket.close();
      };
    };

    connect();

    return () => {
      if (socket) {
        socket.close();
      }
    };
  }, []);

  // Handle Search and Address Inspect
  const inspectAddress = async (address: string) => {
    if (!address) return;
    setSearchLoading(true);
    setErrorMessage(null);
    setSelectedAddress(address);

    try {
      const addrRes = await fetch(`/api/address/${address}`);
      const addrJson = await addrRes.json();
      
      const flowRes = await fetch(`/api/flow/${address}`);
      const flowJson = await flowRes.json();

      if (addrJson.success && flowJson.success) {
        setAddressData(addrJson.data);
        setAddressFlows(flowJson.data);
      } else {
        setErrorMessage(addrJson.error || flowJson.error || 'Address lookup failed.');
      }
    } catch (e: any) {
      setErrorMessage(`Network error fetching address: ${e.message}`);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleInspectClose = () => {
    setSelectedAddress(null);
    setAddressData(null);
    setAddressFlows([]);
    setErrorMessage(null);
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-[#09090b] text-zinc-100">
      
      {/* HEADER SECTION */}
      <header className="header flex-none shrink-0 h-16 border-b border-[#27272a] bg-zinc-950/80 backdrop-blur-md px-6 flex items-center justify-between z-20">
        <div className="logo flex items-center gap-3">
          <div className="logo-icon w-6 h-6 bg-[#22d3ee] rounded flex items-center justify-center text-[#09090b] font-mono font-black text-xs select-none">
            MY
          </div>
          <span className="font-bold text-[#f4f4f5] text-sm tracking-tight">
            MoonYetis <span className="text-[#22d3ee]">FB Tracker</span>
          </span>
          <div className="hidden md:flex items-center gap-2 pl-2 border-l border-zinc-800 text-[10px] text-zinc-500 font-mono">
            <Coins className="w-3 h-3 text-cyan-500" />
            <span>FRACTAL BITCOIN ($FB) MAINNET</span>
          </div>
        </div>

        {/* SEARCH BOX */}
        <div className="flex-1 max-w-sm justify-center mx-4 hidden sm:flex">
          <AddressSearch onSearch={inspectAddress} isLoading={searchLoading} />
        </div>

        {/* TOP METRICS & NODE STATE */}
        <div className="node-status flex items-center gap-5 text-xs font-mono">
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-zinc-500 font-bold">HEIGHT:</span>
            <span className="text-[#f4f4f5] font-black tracking-wider">
              {stats ? stats.currentHeight.toLocaleString() : '1,813,020'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-zinc-500 font-bold">MODE:</span>
            {stats && stats.isSimulated ? (
              <span className="text-cyan-400 font-bold bg-cyan-950/40 border border-cyan-800/40 px-1.5 py-0.5 rounded text-[9px]">
                SIMULATOR
              </span>
            ) : (
              <span className="text-green-400 font-bold bg-green-950/40 border border-green-800/40 px-1.5 py-0.5 rounded text-[9px]">
                LIVE RPC
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 pl-3 border-l border-zinc-800">
            <span className={`w-2 h-2 rounded-full ${wsStatus === 'open' ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.4)]' : 'bg-amber-500 animate-pulse'}`}></span>
            <span className="text-[#f4f4f5] text-[10px] font-bold">
              {wsStatus === 'open' ? 'SYNCED' : 'CONNECTING'}
            </span>
          </div>
        </div>
      </header>

      {/* SEARCH BOX ON MOBILE */}
      <div className="px-6 py-2 border-b border-[#27272a] bg-zinc-950/50 flex sm:hidden">
        <AddressSearch onSearch={inspectAddress} isLoading={searchLoading} />
      </div>

      {/* DASHBOARD CORE */}
      <div className="flex-1 flex overflow-hidden w-full">
        
        {/* LEFT COLUMN: STATIC STATS & METRICS */}
        <aside className="w-64 border-r border-[#27272a] p-5 hidden lg:flex flex-col gap-5 bg-zinc-950/40 select-none">
          
          {/* STATS CARD */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Token Statistics</span>
            </div>
            <div className="p-4 flex flex-col gap-4">
              <div>
                <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-semibold">Total Supply</div>
                <div className="text-lg font-black font-mono text-zinc-100 flex items-baseline gap-1 mt-0.5">
                  {stats ? stats.totalSupply.toLocaleString() : '21,000,000'}{' '}
                  <span className="text-[#22d3ee] text-xs font-bold">FB</span>
                </div>
              </div>
              <div>
                <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-semibold">24h Volume est.</div>
                <div className="text-lg font-black font-mono text-zinc-100 flex items-baseline gap-1 mt-0.5">
                  {stats ? Math.round(stats.totalVolume24h).toLocaleString() : '482,901'}{' '}
                  <span className="text-[#22d3ee] text-xs font-bold">FB</span>
                </div>
              </div>
              <div>
                <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-semibold">Active Wallets</div>
                <div className="text-lg font-black font-mono text-zinc-100 mt-0.5">
                  {stats ? stats.activeAddresses.toLocaleString() : '12,492'}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-semibold font-mono">24h TX Count</div>
                <div className="text-sm font-bold font-mono text-cyan-400 mt-0.5 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  {stats ? stats.txCount24h : '1,942'} TXs
                </div>
              </div>
            </div>
          </div>

          {/* NETWORK CONFIG INFO CARD */}
          <div className="card">
            <div className="card-header">
              <span className="card-title">Network Parameters</span>
            </div>
            <div className="p-4 text-[11px] flex flex-col gap-3 font-mono">
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Daemon:</span>
                <span className="text-zinc-300 font-bold">{stats ? stats.version : '0.21.0-FB'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">RPC Port:</span>
                <span className="text-zinc-300">8332</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Active Mempool:</span>
                <span className="text-zinc-300 text-right accent-text font-bold">
                  {stats ? stats.mempoolSize : '2,842'} TXs
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-zinc-500">Uptime:</span>
                <span className="text-zinc-300">{stats ? stats.uptime : '42d 11h'}</span>
              </div>
            </div>
          </div>

          {/* POWERED BY CARD */}
          <div className="mt-auto p-4 rounded-lg bg-zinc-900/30 border border-zinc-800/40 text-[10px] font-mono text-zinc-500 flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-zinc-400">
              <Sparkles className="w-3.5 h-3.5 text-[#22d3ee] animate-pulse" />
              <span className="font-bold">INDEXER STATUS</span>
            </div>
            <span>Continuously indexing addresses with balances in excess of 1,000 FB. Output filters configured.</span>
          </div>
        </aside>

        {/* MIDDLE COLUMN: VISUALIZATION + DATA TABLE */}
        <main className="flex-1 flex flex-col p-6 overflow-hidden gap-6">
          
          {/* TOP INNER CARD: FB FLOW VISUALIZATION */}
          <div className="card h-1/2 md:h-1/2 lg:h-[45%] flex flex-col min-h-[220px]">
            <div className="card-header border-b border-[#27272a] bg-[#18181b]/50">
              <div className="flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-[#22d3ee]" />
                <span className="card-title">FB UTXO Flow Visualizer</span>
              </div>
              <div className="text-[9px] font-mono text-zinc-400 font-medium">
                SENDER → RECEIVER INTENSITY MATRIX
              </div>
            </div>
            
            {/* CANVAS CONTAINER */}
            <div className="flex-1 flex relative items-stretch min-h-0">
              <FlowGraph newTx={latestTxForGraph} />
            </div>
          </div>

          {/* BOTTOM INNER CARD: CONDITIONAL TOP HOLDERS OR INSPECT TARGET */}
          <div className="flex-1 min-h-[200px] flex flex-col overflow-hidden">
            {!selectedAddress ? (
              // Standard View: Show holders leaderboard
              <TopHolders 
                holders={holders} 
                onSelectAddress={inspectAddress} 
                selectedAddress={null} 
              />
            ) : (
              // Inspecting Target Wallet Details
              <div className="card flex-1 flex flex-col min-h-0 border-[#22d3ee]/30">
                <div className="card-header bg-[#22d3ee]/5 border-b border-[#22d3ee]/20 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-3.5 h-3.5 text-[#22d3ee]" />
                    <span className="text-[11px] font-mono text-[#22d3ee] uppercase font-black">
                      ADDRESS PROFILE INSPECTOR
                    </span>
                  </div>
                  <button 
                    onClick={handleInspectClose}
                    className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    title="Back to Holders List"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-5 flex flex-col gap-5">
                  {searchLoading ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-12 text-zinc-500 font-mono text-xs gap-3">
                      <svg className="animate-spin h-6 w-6 text-[#22d3ee]" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>SYNCING WALLET DATABASE HISTORIES...</span>
                    </div>
                  ) : errorMessage ? (
                    <div className="p-4 bg-red-950/30 border border-red-900/40 text-red-400 rounded-lg text-xs font-mono">
                      {errorMessage}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-6 animate-fade-in">
                      
                      {/* Address Card details */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="p-4 bg-zinc-900/60 rounded-lg border border-zinc-800/80 md:col-span-2">
                          <div className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider font-mono">Inspection Target Address</div>
                          <div className="text-xs font-mono text-zinc-200 mt-1 select-all break-all pr-2 font-bold select-all bg-[#09090b] p-1.5 rounded border border-zinc-900">
                            {selectedAddress}
                          </div>
                        </div>

                        <div className="p-4 bg-zinc-900/60 rounded-lg border border-[#22d3ee]/20 flex flex-col justify-center">
                          <div className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider font-mono">FB Balance</div>
                          <div className="text-xl font-mono font-black text-[#22d3ee] mt-1">
                            {addressData ? addressData.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : '0.00'}{' '}
                            <span className="text-xs">FB</span>
                          </div>
                        </div>
                      </div>

                      {/* Flows Visual Graph representation */}
                      <div>
                        <h4 className="text-[10px] text-zinc-400 font-mono font-black uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
                          <ArrowRightLeft className="w-3.5 h-3.5 text-[#22d3ee]" />
                          UTXO Flow Analysis (Inbound vs Outbound Vectors)
                        </h4>
                        
                        {addressFlows.length === 0 ? (
                          <div className="p-3 text-center text-xs text-zinc-600 bg-[#09090b] rounded border border-zinc-900">
                            No flow history found for this address. Transfer assets to seed vectors.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
                            {addressFlows.map((flow) => (
                              <div 
                                id={`flow-item-${flow.id}`}
                                key={flow.id} 
                                className="p-2.5 rounded bg-[#09090b] border border-zinc-900 hover:border-zinc-800 transition-colors flex items-center justify-between text-[11px]"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {flow.type === 'incoming' ? (
                                    <ArrowDownLeft className="w-3.5 h-3.5 text-green-500 shrink-0" />
                                  ) : (
                                    <ArrowUpRight className="w-3.5 h-3.5 text-[#22d3ee] shrink-0" />
                                  )}
                                  <div className="min-w-0">
                                    <div className="text-[10px] text-zinc-500 font-mono uppercase">
                                      {flow.type === 'incoming' ? 'FROM SENDER' : 'TO RECIPIENT'}
                                    </div>
                                    <div 
                                      onClick={() => inspectAddress(flow.other_address)}
                                      className="font-mono text-[9px] text-zinc-300 truncate max-w-[120px] md:max-w-[150px] hover:text-[#22d3ee] hover:underline cursor-pointer font-bold"
                                      title={flow.other_address}
                                    >
                                      {flow.other_address}
                                    </div>
                                  </div>
                                </div>
                                <div className="text-right shrink-0 ml-2">
                                  <div className={`font-mono font-bold ${flow.type === 'incoming' ? 'text-green-400' : 'text-cyan-400'}`}>
                                    {flow.type === 'incoming' ? '+' : '-'}{flow.amount.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })} FB
                                  </div>
                                  <div className="text-[8px] text-zinc-600 font-mono">
                                    {new Date(flow.timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Transaction entries ledger */}
                      <div>
                        <h4 className="text-[10px] text-zinc-400 font-mono font-black uppercase tracking-wider mb-2 flex items-center gap-1">
                          <Activity className="w-3.5 h-3.5 text-[#22d3ee]" />
                          Address Ledger (Confirmed & Unconfirmed)
                        </h4>
                        
                        {addressData && addressData.transactions.length === 0 ? (
                          <div className="p-3 text-center text-xs text-zinc-600 bg-[#09090b] rounded border border-zinc-900">
                            No ledger entries found on-chain.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="data-table text-[11px]">
                              <thead>
                                <tr>
                                  <th>Tx Hash</th>
                                  <th>Role / Channel</th>
                                  <th className="text-right">Volume</th>
                                  <th className="text-right font-mono">Fee Rate / State</th>
                                </tr>
                              </thead>
                              <tbody>
                                {addressData?.transactions.map((tx) => {
                                  const isSender = tx.from_addresses.includes(selectedAddress);
                                  return (
                                    <tr id={`inspect-tx-${tx.txid}`} key={tx.txid} className="hover:bg-zinc-900/30">
                                      <td className="mono truncate max-w-[120px] select-all font-bold text-zinc-300">
                                        {tx.txid}
                                      </td>
                                      <td>
                                        <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-mono font-bold ${
                                          isSender 
                                            ? 'bg-zinc-800 text-zinc-400' 
                                            : 'bg-green-950/40 text-green-400 border border-green-900/50'
                                        }`}>
                                          {isSender ? 'SENDER' : 'RECIPIENT'}
                                        </span>
                                      </td>
                                      <td className={`text-right mono font-bold ${isSender ? 'text-zinc-400' : 'text-green-400'}`}>
                                        {isSender ? '-' : '+'}{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 4 })} FB
                                      </td>
                                      <td className="text-right mono text-zinc-500 font-bold">
                                        <div className="text-[10px] text-zinc-300">{tx.fee_rate} sat/vB</div>
                                        <div className="text-[8px] font-bold text-zinc-600">FEES: {tx.fee} sat</div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

        </main>

        {/* RIGHT COLUMN: LIVE TRANSACTION FEED */}
        <aside className="w-80 border-l border-[#27272a] hidden md:flex flex-col h-full bg-zinc-950/10 shrink-0">
          <LiveFeed 
            transactions={liveTxs} 
            onSelectAddress={inspectAddress} 
          />
        </aside>

      </div>

      {/* FOOTER SECTION */}
      <footer className="footer flex-none shrink-0 h-8 border-t border-[#27272a] bg-[#09090b] px-6 flex items-center justify-between text-[10px] text-zinc-500 z-20 select-none">
        <div className="flex items-center gap-5">
          <div className="flex items-center gap-1.5 font-bold">
            <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.4)]"></span>
            <span>SYNCER ACTIVE</span>
          </div>
          <div className="hidden lg:block">
            DB STAGE: <span className="text-zinc-400 font-mono font-bold">{stats ? stats.dbPath : '/home/nodo/.fractal/node_data.db'}</span>
          </div>
        </div>

        <div className="flex items-center gap-6 font-mono text-zinc-500 font-medium">
          <div>NODE LATENCY: <span className="text-cyan-400 font-bold">{apiLatency}ms</span></div>
          <div>BUILD: <span className="text-zinc-400">V 1.0.42-STABLE</span></div>
        </div>
      </footer>

    </div>
  );
}
