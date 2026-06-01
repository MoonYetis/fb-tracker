export interface Transaction {
  txid: string;
  blockHash: string | null;
  blockHeight: number | null;
  timestamp: number;
  amount: number; // in FB
  fee: number; // in sat
  feeRate: number; // sat/vB
  fromAddresses: string; // JSON string of string[] or comma separated
  toAddresses: string; // JSON string of string[] or comma separated
  isConfirmed: number; // 0 or 1
}

export interface AddressBalance {
  address: string;
  balance: number; // in FB
  lastUpdated: number;
}

export interface AddressFlow {
  address: string;
  txid: string;
  type: 'incoming' | 'outgoing';
  amount: number;
  timestamp: number;
  otherAddress: string;
}

export interface NetworkStats {
  totalSupply: number;
  totalVolume24h: number;
  activeAddresses: number;
  txCount24h: number;
  currentHeight: number;
  mempoolSize: number;
}

export interface WebSocketMessage {
  type: 'mempool_tx' | 'block_update' | 'stats_update';
  data: any;
}
