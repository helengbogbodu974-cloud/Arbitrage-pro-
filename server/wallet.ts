import { WalletBalances } from '../src/types/arbitrage';

const SOLANA_RPC = 'https://api.mainnet-beta.solana.com';
const ETH_RPC = 'https://ethereum-rpc.publicnode.com';
const BSC_RPC = 'https://bsc-rpc.publicnode.com';
const POLYGON_RPC = 'https://polygon-bor-rpc.publicnode.com';

const SOL_USDT_MINT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
const SOL_USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

const EVM_TOKENS = {
  ethereum: {
    USDT: { address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6 },
    USDC: { address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6 },
  },
  bsc: {
    USDT: { address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
    USDC: { address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals: 18 },
  },
  polygon: {
    USDT: { address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6 },
    USDC: { address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', decimals: 6 },
  },
};

export function isValidSolanaAddress(addr: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr.trim());
}

export function isValidEvmAddress(addr: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(addr.trim());
}

export function isValidBitcoinAddress(addr: string): boolean {
  const trimmed = addr.trim();
  return /^(bc1[a-zA-HJ-NP-Z0-9]{25,60}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(trimmed);
}

async function rpcPost<T>(url: string, body: unknown, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchEvmNativeBalance(rpcUrl: string, address: string): Promise<number> {
  try {
    const res = await rpcPost<{ result?: string }>(rpcUrl, {
      jsonrpc: '2.0',
      id: 1,
      method: 'eth_getBalance',
      params: [address, 'latest'],
    });
    if (!res.result) return 0;
    const wei = BigInt(res.result);
    return Number(wei) / 1e18;
  } catch {
    return 0;
  }
}

async function fetchErc20Balance(
  rpcUrl: string,
  tokenAddress: string,
  ownerAddress: string,
  decimals: number
): Promise<number> {
  try {
    const cleanOwner = ownerAddress.toLowerCase().replace(/^0x/, '').padStart(64, '0');
    const data = `0x70a08231${cleanOwner}`;
    const res = await rpcPost<{ result?: string }>(rpcUrl, {
      jsonrpc: '2.0',
      id: 1,
      method: 'eth_call',
      params: [{ to: tokenAddress, data }, 'latest'],
    });
    if (!res.result || res.result === '0x') return 0;
    const raw = BigInt(res.result);
    return Number(raw) / Math.pow(10, decimals);
  } catch {
    return 0;
  }
}

async function fetchSolanaBalances(
  address: string
): Promise<{ sol: number; usdt: number; usdc: number }> {
  try {
    const [balRes, usdtRes, usdcRes] = await Promise.all([
      rpcPost<{ result?: { value?: number } }>(SOLANA_RPC, {
        jsonrpc: '2.0',
        id: 1,
        method: 'getBalance',
        params: [address],
      }),
      rpcPost<{ result?: { value?: Array<{ account?: { data?: { parsed?: { info?: { tokenAmount?: { uiAmount?: number } } } } } }> } }>(
        SOLANA_RPC,
        {
          jsonrpc: '2.0',
          id: 2,
          method: 'getTokenAccountsByOwner',
          params: [address, { mint: SOL_USDT_MINT }, { encoding: 'jsonParsed' }],
        }
      ),
      rpcPost<{ result?: { value?: Array<{ account?: { data?: { parsed?: { info?: { tokenAmount?: { uiAmount?: number } } } } } }> } }>(
        SOLANA_RPC,
        {
          jsonrpc: '2.0',
          id: 3,
          method: 'getTokenAccountsByOwner',
          params: [address, { mint: SOL_USDC_MINT }, { encoding: 'jsonParsed' }],
        }
      ),
    ]);

    const sol = (balRes.result?.value || 0) / 1e9;
    const usdt = (usdtRes.result?.value || []).reduce(
      (sum, acc) => sum + (acc.account?.data?.parsed?.info?.tokenAmount?.uiAmount || 0),
      0
    );
    const usdc = (usdcRes.result?.value || []).reduce(
      (sum, acc) => sum + (acc.account?.data?.parsed?.info?.tokenAmount?.uiAmount || 0),
      0
    );
    return { sol, usdt, usdc };
  } catch {
    return { sol: 0, usdt: 0, usdc: 0 };
  }
}

async function fetchBitcoinBalance(address: string): Promise<number> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`https://mempool.space/api/address/${encodeURIComponent(address)}`, {
      signal: controller.signal,
    });
    if (!res.ok) return 0;
    const data = (await res.json()) as {
      chain_stats?: { funded_txo_sum?: number; spent_txo_sum?: number };
      mempool_stats?: { funded_txo_sum?: number; spent_txo_sum?: number };
    };
    const confirmed = (data.chain_stats?.funded_txo_sum || 0) - (data.chain_stats?.spent_txo_sum || 0);
    const pending = (data.mempool_stats?.funded_txo_sum || 0) - (data.mempool_stats?.spent_txo_sum || 0);
    return Math.max(0, (confirmed + pending) / 1e8);
  } catch {
    return 0;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMultiChainBalances(addresses: {
  solana?: string;
  evm?: string;
  bitcoin?: string;
}): Promise<WalletBalances> {
  const solAddr = addresses.solana && isValidSolanaAddress(addresses.solana) ? addresses.solana.trim() : undefined;
  const evmAddr = addresses.evm && isValidEvmAddress(addresses.evm) ? addresses.evm.trim() : undefined;
  const btcAddr = addresses.bitcoin && isValidBitcoinAddress(addresses.bitcoin) ? addresses.bitcoin.trim() : undefined;

  const [solRes, btcBal, ethBal, bnbBal, polBal, ethUsdt, ethUsdc, bscUsdt, bscUsdc, polUsdt, polUsdc] =
    await Promise.all([
      solAddr ? fetchSolanaBalances(solAddr) : Promise.resolve({ sol: 0, usdt: 0, usdc: 0 }),
      btcAddr ? fetchBitcoinBalance(btcAddr) : Promise.resolve(0),
      evmAddr ? fetchEvmNativeBalance(ETH_RPC, evmAddr) : Promise.resolve(0),
      evmAddr ? fetchEvmNativeBalance(BSC_RPC, evmAddr) : Promise.resolve(0),
      evmAddr ? fetchEvmNativeBalance(POLYGON_RPC, evmAddr) : Promise.resolve(0),
      evmAddr ? fetchErc20Balance(ETH_RPC, EVM_TOKENS.ethereum.USDT.address, evmAddr, EVM_TOKENS.ethereum.USDT.decimals) : Promise.resolve(0),
      evmAddr ? fetchErc20Balance(ETH_RPC, EVM_TOKENS.ethereum.USDC.address, evmAddr, EVM_TOKENS.ethereum.USDC.decimals) : Promise.resolve(0),
      evmAddr ? fetchErc20Balance(BSC_RPC, EVM_TOKENS.bsc.USDT.address, evmAddr, EVM_TOKENS.bsc.USDT.decimals) : Promise.resolve(0),
      evmAddr ? fetchErc20Balance(BSC_RPC, EVM_TOKENS.bsc.USDC.address, evmAddr, EVM_TOKENS.bsc.USDC.decimals) : Promise.resolve(0),
      evmAddr ? fetchErc20Balance(POLYGON_RPC, EVM_TOKENS.polygon.USDT.address, evmAddr, EVM_TOKENS.polygon.USDT.decimals) : Promise.resolve(0),
      evmAddr ? fetchErc20Balance(POLYGON_RPC, EVM_TOKENS.polygon.USDC.address, evmAddr, EVM_TOKENS.polygon.USDC.decimals) : Promise.resolve(0),
    ]);

  const totalUsdt = solRes.usdt + ethUsdt + bscUsdt + polUsdt;
  const totalUsdc = solRes.usdc + ethUsdc + bscUsdc + polUsdc;

  return {
    SOL: Number(solRes.sol.toFixed(6)),
    BTC: Number(btcBal.toFixed(8)),
    ETH: Number(ethBal.toFixed(6)),
    BNB: Number(bnbBal.toFixed(6)),
    POL: Number(polBal.toFixed(4)),
    USDT: Number(totalUsdt.toFixed(2)),
    USDC: Number(totalUsdc.toFixed(2)),
    usdtBreakdown: {
      solana: Number(solRes.usdt.toFixed(2)),
      ethereum: Number(ethUsdt.toFixed(2)),
      bsc: Number(bscUsdt.toFixed(2)),
      polygon: Number(polUsdt.toFixed(2)),
    },
    usdcBreakdown: {
      solana: Number(solRes.usdc.toFixed(2)),
      ethereum: Number(ethUsdc.toFixed(2)),
      bsc: Number(bscUsdc.toFixed(2)),
      polygon: Number(polUsdc.toFixed(2)),
    },
    fetchedAt: Date.now(),
  };
}
