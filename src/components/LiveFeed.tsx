import { useEffect, useState } from 'react';
import { Activity, Clock } from 'lucide-react';

interface Tx {
  txid: string;
  from_addresses: string[];
  to_addresses: string[];
  amount: number;
  fee: number;
  fee_rate: number;
  timestamp: number;
}

interface LiveFeedProps {
  transactions: Tx[];
  onSelectAddress: (address: string) => void;
}

export default function LiveFeed({ transactions, onSelectAddress }: LiveFeedProps) {
  const [now, setNow] = useState(Math.floor(Date.now() / 1000));

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimeElapsed = (timestamp: number) => {
    const diff = now - timestamp;
    if (diff < 5) return 'Just now';
    if (diff < 60) return `${diff}s ago`;
    const minutes = Math.floor(diff / 60);
    if (minutes < 60) return `${minutes}m ago`;
    return new Date(timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="card h-full flex flex-col min-h-0 bg-[#18181b]/50">
      <div className="card-header flex items-center justify-between border-b border-[#27272a] bg-[#18181b]">
        <div className="flex items-center gap-2">
          <Activity className="w-3.5 h-3.5 text-[#22d3ee] animate-pulse" />
          <span className="card-title">Live Feed (Mempool & Block-Tx)</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] bg-cyan-950/40 border border-cyan-800/30 text-[#22d3ee] font-mono px-2 py-0.5 rounded-full">
          <span className="w-1.5 h-1.5 rounded-full bg-[#22d3ee] animate-ping" />
          <span>LIVE STREAM</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar division-y division-[#27272a]/40">
        {transactions.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-8 text-zinc-500 text-xs h-64">
            <Clock className="w-5 h-5 text-zinc-600 mb-2 stroke-[1.5]" />
            <span>Listening for transactions...</span>
            <span className="text-[10px] text-zinc-600 mt-1">Simulated or block tx will appear here</span>
          </div>
        ) : (
          transactions.map((tx, index) => {
            const isFresh = now - tx.timestamp < 3;
            return (
              <div
                id={`live-tx-${tx.txid}`}
                key={`${tx.txid}-${index}`}
                className={`mempool-row transition-all duration-300 ${
                  isFresh ? 'bg-[#22d3ee]/10 animate-fade-in border-l-2 border-[#22d3ee]' : ''
                }`}
              >
                {/* Header row: TXID and Time */}
                <div className="flex justify-between items-center text-[11px] mb-1">
                  <span className="accent-text mono font-medium text-xs select-all">
                    {tx.txid.substring(0, 6)}...{tx.txid.substring(tx.txid.length - 6)}
                  </span>
                  <span className="text-zinc-500 font-mono text-[10px]">
                    {formatTimeElapsed(tx.timestamp)}
                  </span>
                </div>

                {/* Sub headers: From-To links */}
                <div className="text-[10px] text-zinc-400 font-mono flex items-center gap-1.5 truncate mb-1">
                  <span
                    onClick={() => onSelectAddress(tx.from_addresses[0])}
                    className="hover:text-[#22d3ee] hover:underline cursor-pointer text-zinc-500 truncate max-w-[80px]"
                    title={tx.from_addresses[0]}
                  >
                    {tx.from_addresses[0] ? `${tx.from_addresses[0].substring(0, 5)}...` : 'N/A'}
                  </span>
                  <span className="text-zinc-600">→</span>
                  <span
                    onClick={() => onSelectAddress(tx.to_addresses[0])}
                    className="hover:text-[#22d3ee] hover:underline cursor-pointer text-zinc-300 truncate max-w-[80px]"
                    title={tx.to_addresses[0]}
                  >
                    {tx.to_addresses[0] ? `${tx.to_addresses[0].substring(0, 5)}...` : 'N/A'}
                  </span>
                  {tx.to_addresses.length > 1 && (
                    <span className="text-zinc-600 text-[9px] font-sans">
                      +{tx.to_addresses.length - 1} more
                    </span>
                  )}
                </div>

                {/* Value row: amount and fee */}
                <div className="flex justify-between items-end mt-1.5">
                  <span className="text-xs font-bold font-mono text-zinc-100 flex items-center gap-0.5">
                    {tx.amount.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 4 })}{' '}
                    <span className="text-[#22d3ee] text-[10px]">FB</span>
                  </span>
                  <div className="text-[9px] text-zinc-500 text-right font-mono">
                    <div>{tx.fee_rate} sat/vB</div>
                    <div className="text-[8px] text-zinc-600 font-bold">FEES: {tx.fee} sat</div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
