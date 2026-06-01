import { exec } from 'child_process';
import { promisify } from 'util';

const execPromise = promisify(exec);

// Path to the Fractal Bitcoin configuration file requested by context
const BITCOIN_CLI_CMD = 'bitcoin-cli -conf=/home/nodo/.fractal/bitcoin.conf';

let useSimulation = false;

// Simulated State
let simHeight = 1813020;
const simMempoolTxIds: string[] = [];
const simKnownAddresses: Map<string, number> = new Map([
  ['bc1p9h6g3u9hswu2qg4u0m8rkmz84smq5h30g5p0j28s', 1240500.00],
  ['bc1pxqz827sw0u6qg6zm8rkmz84smq5h30g5p0jk73f', 892100.22],
  ['bc1pzm9g0q3hswu2qgmu0m8rkmz84smq5h30g5p0j29nx', 450000.00],
  ['bc1pw00h6g3hswu2qgmu0m8rkmz84smq5h30g5p0jla8q', 320119.50],
  ['bc1pyy7g6x3hswu2qgmu0m8rkmz84smq5h30g5p20jx7u', 185200.00],
  ['bc1pd43g2u8hswu2qgmu0m8rkmz84smq5h30g5p88sc9', 95300.00],
  ['bc1phh6g3u9hswu2qg4u0m8rkmz84smq5h30g5p0kk8z', 75000.00],
  ['bc1pqxx237sw0u6qg6zm8rkmz84smq5h30g5p0jp9qq', 45200.12],
  ['bc1paaa999hswu2qgmu0m8rkmz84smq5h30g5p0j89yy', 28100.00],
  ['bc1pfff888swu2qg4u0m8rkmz84smq5h30g5p0juu22', 15400.00],
]);

// Helper to generate a random Taproot address
export function generateRandomAddress(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = 'bc1p';
  for (let i = 0; i < 38; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Helper to generate random txid
export function generateRandomTxid(): string {
  const chars = '0123456789abcdef';
  let result = '';
  for (let i = 0; i < 64; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Generate an initial pool of mempool transactions
for (let i = 0; i < 50; i++) {
  simMempoolTxIds.push(generateRandomTxid());
}

// Simple RPC runner
export async function runRpc(cmd: string): Promise<any> {
  if (useSimulation) {
    return runSimulatedRpc(cmd);
  }

  try {
    const fullCommand = `${BITCOIN_CLI_CMD} ${cmd}`;
    const { stdout } = await execPromise(fullCommand);
    return JSON.parse(stdout.trim());
  } catch (error: any) {
    // If the real node fails or was never there, switch to dry-run/simulation automatically
    if (!useSimulation) {
      console.warn(`[RPC INFO] Real node RPC failed or isn't accessible, switching to high-fidelity Simulator... Error: ${error.message}`);
      useSimulation = true;
    }
    return runSimulatedRpc(cmd);
  }
}

// Helper to check if RPC is using simulator
export function isRpcSimulated(): boolean {
  return useSimulation;
}

// Simulated RPC engine
function runSimulatedRpc(args: string): any {
  const parts = args.split(' ');
  const command = parts[0];

  switch (command) {
    case 'getblockcount':
      return simHeight;

    case 'getblockhash': {
      const height = parseInt(parts[1], 10);
      return `sim_hash_${height}_${generateRandomTxid().substring(0, 8)}`;
    }

    case 'getblock': {
      const hash = parts[1];
      const verbose = parts[2] === '2' || parts[2] === 'true' || args.includes('verbose=2');
      const height = simHeight - Math.floor(Math.random() * 5); // realistic block heights
      
      // Let's create transactions inside the block
      const txs: any[] = [];
      const txCount = 5 + Math.floor(Math.random() * 10);

      for (let i = 0; i < txCount; i++) {
        const txAmount = Number((Math.random() * 2500 + 10).toFixed(4));
        const fee = Math.floor(Math.random() * 5000 + 400);
        const fromAddr = Array.from(simKnownAddresses.keys())[Math.floor(Math.random() * simKnownAddresses.size)] || generateRandomAddress();
        const toAddr = Math.random() > 0.4 
          ? Array.from(simKnownAddresses.keys())[Math.floor(Math.random() * simKnownAddresses.size)]
          : generateRandomAddress();

        // Ensure we know the To address and adjust balances if they are target of simulation
        if (toAddr && !simKnownAddresses.has(toAddr)) {
          simKnownAddresses.set(toAddr, (simKnownAddresses.get(toAddr) || 0) + txAmount);
        }
        
        // Deduct from sender if simulated balance
        const fromBal = simKnownAddresses.get(fromAddr) || 12000;
        simKnownAddresses.set(fromAddr, Math.max(0, fromBal - txAmount));

        txs.push({
          txid: generateRandomTxid(),
          hash: generateRandomTxid(),
          version: 2,
          size: 154,
          vsize: 112,
          weight: 448,
          locktime: 0,
          vin: [{
            txid: generateRandomTxid(),
            vout: 0,
            scriptSig: { asm: '', hex: '' },
            txinwitness: [''],
            sequence: 4294967295
          }],
          vout: [
            {
              value: txAmount,
              n: 0,
              scriptPubKey: {
                asm: '',
                hex: '5120' + generateRandomTxid().substring(0, 40),
                address: toAddr,
                type: 'witness_v1_taproot'
              }
            },
            {
              value: Number((Math.random() * 5).toFixed(4)), // Change or dynamic output
              n: 1,
              scriptPubKey: {
                asm: '',
                hex: '5120' + generateRandomTxid().substring(0, 40),
                address: fromAddr,
                type: 'witness_v1_taproot'
              }
            }
          ],
          hex: ''
        });
      }

      return {
        hash,
        confirmations: 1,
        size: 8520,
        height,
        version: 536870912,
        versionHex: '20000000',
        merkleroot: generateRandomTxid(),
        time: Math.floor(Date.now() / 1000) - (simHeight - height) * 40,
        mediantime: Math.floor(Date.now() / 1000) - (simHeight - height) * 40,
        nonce: 12490214,
        bits: '1d00ffff',
        difficulty: 1,
        chainwork: '000000000000000000000000000000000000000000000000000000000000c2a8',
        nTx: txs.length,
        previousblockhash: `sim_hash_${height - 1}`,
        nextblockhash: `sim_hash_${height + 1}`,
        tx: txs
      };
    }

    case 'getrawmempool': {
      // Just return our list of transaction ids
      const verbose = parts[1] === 'true';
      if (!verbose) {
        return simMempoolTxIds;
      }
      // Verbose mode mapping
      const result: any = {};
      for (const txid of simMempoolTxIds) {
        result[txid] = {
          vsize: Math.floor(Math.random() * 200 + 100),
          fee: Number((Math.random() * 0.0001 + 0.00002).toFixed(6)),
          time: Math.floor(Date.now() / 1000) - Math.floor(Math.random() * 120),
          height: simHeight,
          descendantcount: 1,
          descendantsize: 140,
          descendantfees: 200,
          ancestorcount: 1,
          ancestorsize: 140,
          ancestorfees: 200,
          depends: []
        };
      }
      return result;
    }

    case 'getrawtransaction': {
      const txid = parts[1];
      const verbose = parts[2] === 'true' || parts[2] === '1';
      
      const txAmount = Number((Math.random() * 1450 + 1).toFixed(4));
      const sender = Array.from(simKnownAddresses.keys())[Math.floor(Math.random() * simKnownAddresses.size)] || generateRandomAddress();
      const receiver = Array.from(simKnownAddresses.keys())[Math.floor(Math.random() * (simKnownAddresses.size - 1))] || generateRandomAddress();

      if (verbose) {
        return {
          txid,
          hash: txid,
          version: 2,
          size: 154,
          vsize: 110,
          weight: 440,
          locktime: 0,
          vin: [{
            txid: generateRandomTxid(),
            vout: 0,
            scriptSig: { asm: '', hex: '' },
            txinwitness: [ '30440220...' ],
            sequence: 4294967295
          }],
          vout: [
            {
              value: txAmount,
              n: 0,
              scriptPubKey: {
                asm: '',
                hex: '5120' + generateRandomTxid().substring(0, 40),
                address: receiver,
                type: 'witness_v1_taproot'
              }
            },
            {
              value: Number((Math.random() * 20).toFixed(4)),
              n: 1,
              scriptPubKey: {
                asm: '',
                hex: '5120' + generateRandomTxid().substring(0, 40),
                address: sender,
                type: 'witness_v1_taproot'
              }
            }
          ],
          blockhash: `sim_hash_${simHeight - 1}`,
          confirmations: 1,
          time: Math.floor(Date.now() / 1000) - 20,
          blocktime: Math.floor(Date.now() / 1000) - 20
        };
      } else {
        return '01000000000101...';
      }
    }

    case 'getaddressinfo': {
      const addr = parts[1];
      return {
        address: addr,
        scriptPubKey: '5120' + generateRandomTxid().substring(0, 40),
        ismine: false,
        iswatchonly: false,
        solvable: true,
        desc: `raw(5120${addr})#abcdef12`,
        isscript: false,
        iswitness: true,
        witness_version: 1,
        witness_program: generateRandomTxid().substring(0, 40),
        pubkey: generateRandomTxid().substring(0, 64),
        ischange: false,
        timestamp: Math.floor(Date.now() / 1000) - 86400 * 30
      };
    }

    default:
      return null;
  }
}

// Function to trigger simulation tick (add block or transactions)
export function simTriggerTick(): {
  newTx: any | null;
  newBlock: any | null;
} {
  const actions: { newTx: any | null; newBlock: any | null } = {
    newTx: null,
    newBlock: null
  };

  // 1. Sometimes add new transaction to mempool
  if (Math.random() > 0.3) {
    const freshTxId = generateRandomTxid();
    simMempoolTxIds.push(freshTxId);
    
    const amount = Number((Math.random() * 920 + 0.1).toFixed(4));
    const fee = Math.floor(Math.random() * 1500 + 200);
    const feeRate = Number((fee / 110).toFixed(1)); // sat/vB
    const fromAddr = Array.from(simKnownAddresses.keys())[Math.floor(Math.random() * simKnownAddresses.size)] || generateRandomAddress();
    const toAddr = generateRandomAddress();

    // Optionally index sender/receiver changes
    if (Math.random() > 0.7) {
      simKnownAddresses.set(toAddr, amount);
    }
    const fromBal = simKnownAddresses.get(fromAddr) || 12000;
    simKnownAddresses.set(fromAddr, Math.max(0, fromBal - amount));

    actions.newTx = {
      txid: freshTxId,
      from_addresses: [fromAddr],
      to_addresses: [toAddr],
      amount,
      fee,
      fee_rate: feeRate,
      timestamp: Math.floor(Date.now() / 1000),
      is_confirmed: 0
    };
  }

  // 2. Sometimes mined a block (clears some mempool transactions)
  // Let's mine a block 15% of ticks
  if (Math.random() > 0.85) {
    simHeight += 1;
    const minedTxIds = simMempoolTxIds.splice(0, Math.min(simMempoolTxIds.length, 5));
    
    actions.newBlock = {
      height: simHeight,
      hash: `sim_hash_${simHeight}_` + generateRandomTxid().substring(0, 8),
      txCount: minedTxIds.length + 1, // + coinbase
      timestamp: Math.floor(Date.now() / 1000)
    };
  }

  return actions;
}
