import { Wallet } from 'lucide-react';

interface Holder {
  address: string;
  balance: number;
  share: number;
}

interface TopHoldersProps {
  holders: Holder[];
  onSelectAddress: (address: string) => void;
  selectedAddress: string | null;
}

export default function TopHolders({ holders, onSelectAddress, selectedAddress }: TopHoldersProps) {
  return (
    <div className="card flex-1 flex flex-col min-h-0">
      <div className="card-header flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wallet className="w-3.5 h-3.5 text-[#22d3ee]" />
          <span className="card-title">Top $FB Holders (Over 1,000 FB)</span>
        </div>
        <span className="text-[10px] text-zinc-500 font-mono">COUNT: {holders.length}</span>
      </div>
      
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {holders.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-zinc-500 text-xs">
            <span>No holders indexed yet</span>
            <span className="text-[10px] text-zinc-600 mt-1">Starting syncer backfill...</span>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th className="sticky top-0 bg-[#18181b] z-10 w-2/5">Address</th>
                <th className="sticky top-0 bg-[#18181b] z-10 text-right w-1/4">Balance (FB)</th>
                <th className="sticky top-0 bg-[#18181b] z-10 text-right w-1/3">Network Share</th>
              </tr>
            </thead>
            <tbody>
              {holders.map((holder, index) => {
                const isSelected = selectedAddress === holder.address;
                return (
                  <tr
                    id={`holder-row-${index}`}
                    key={holder.address}
                    onClick={() => onSelectAddress(holder.address)}
                    className={`cursor-pointer transition-colors duration-150 ${
                      isSelected
                        ? 'bg-[#22d3ee]/10 text-white border-l-2 border-[#22d3ee]'
                        : 'hover:bg-zinc-800/40'
                    }`}
                  >
                    <td className="mono truncate max-w-[120px] sm:max-w-[180px] md:max-w-[240px]">
                      <span className="text-zinc-500 font-bold mr-1.5">{index + 1}.</span>
                      <span className={isSelected ? 'text-[#22d3ee]' : 'text-zinc-300'}>
                        {holder.address}
                      </span>
                    </td>
                    <td className="mono font-bold text-right text-zinc-200">
                      {holder.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-2.5">
                        <span className="mono text-[10px] text-zinc-400 font-bold">
                          {holder.share.toFixed(3)}%
                        </span>
                        {/* Stakes visual sparkline gauge */}
                        <div className="w-14 h-1 bg-[#27272a] rounded overflow-hidden hidden sm:block">
                          <div
                            id={`holder-share-gauge-${index}`}
                            className="h-full bg-gradient-to-r from-cyan-600 to-[#22d3ee]"
                            style={{ width: `${Math.min(100, holder.share * 15)}%` }} // Scaled for higher visibility
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
