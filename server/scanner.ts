import {
  ArbitrageOpportunity,
  AssetCategory,
  GasPriority,
  NetworkId,
  ScannerSnapshot,
} from '../src/types/arbitrage';

interface TokenTarget {
  address: string;
  symbol: string;
  name: string;
  network: NetworkId;
  category: AssetCategory;
}

const SOLANA_TOKENS: TokenTarget[] = [
  { address: 'So11111111111111111111111111111111111111112', symbol: 'SOL', name: 'Solana', network: 'solana', category: 'SOL' },
  { address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', symbol: 'JUP', name: 'Jupiter', network: 'solana', category: 'OTHER' },
  { address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK', name: 'Bonk', network: 'solana', category: 'OTHER' },
  { address: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', symbol: 'WIF', name: 'dogwifhat', network: 'solana', category: 'OTHER' },
  { address: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', symbol: 'RAY', name: 'Raydium', network: 'solana', category: 'OTHER' },
  { address: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE', symbol: 'ORCA', name: 'Orca', network: 'solana', category: 'OTHER' },
  { address: '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr', symbol: 'POPCAT', name: 'Popcat', network: 'solana', category: 'OTHER' },
  { address: '2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv', symbol: 'PENGU', name: 'Pudgy Penguins', network: 'solana', category: 'OTHER' },
  { address: '6p6xgHyF7AeE6TZkSmFsko444wqoP15icUSqi2jfGiPN', symbol: 'TRUMP', name: 'Official Trump', network: 'solana', category: 'OTHER' },
  { address: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', symbol: 'PYTH', name: 'Pyth Network', network: 'solana', category: 'OTHER' },
  { address: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', symbol: 'JTO', name: 'Jito', network: 'solana', category: 'OTHER' },
  { address: 'MEW1gQWJ3nEXg2qgERiKu7FAFj79PHvQVREQUzScPP5', symbol: 'MEW', name: 'cat in a dogs world', network: 'solana', category: 'OTHER' },
  { address: 'ukHH6c7mMyiWCf1b9pnWe25TSpkDDt3H5pQZgZ74J82', symbol: 'BOME', name: 'BOOK OF MEME', network: 'solana', category: 'OTHER' },
  { address: '9BB6NFEcjBCtnNLFko2FqVQBq8HHM13kCyYcdQbgpump', symbol: 'FARTCOIN', name: 'Fartcoin', network: 'solana', category: 'OTHER' },
  { address: 'HeLp6NuQkmYB4pYWo2zYs22mESHXPQYzXbB8n4V98jwC', symbol: 'AI16Z', name: 'ai16z', network: 'solana', category: 'OTHER' },
  { address: '2qEHjDLDLbuBgRYvsxhc5D6uDWAivNFZGan56P1tpump', symbol: 'PNUT', name: 'Peanut the Squirrel', network: 'solana', category: 'OTHER' },
  { address: 'ED5nyyWEzpPPiWimP8vYm7sD7TD3LAt3Q3gRTWHzPJBY', symbol: 'MOODENG', name: 'Moo Deng', network: 'solana', category: 'OTHER' },
  { address: '63LfDmNb3MQ8mw9MtZ2To9bEA2M71kZUUGq5tiJxcqj9', symbol: 'GIGA', name: 'GIGA', network: 'solana', category: 'OTHER' },
  { address: 'rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof', symbol: 'RENDER', name: 'Render Token', network: 'solana', category: 'OTHER' },
  { address: '85VBFQZC9TZkfaptBWjvUw7YbZjy52A6mjtPGjstQAmQ', symbol: 'W', name: 'Wormhole', network: 'solana', category: 'OTHER' },
  { address: 'hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux', symbol: 'HNT', name: 'Helium', network: 'solana', category: 'OTHER' },
  { address: 'KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS', symbol: 'KMNO', name: 'Kamino', network: 'solana', category: 'OTHER' },
  { address: 'DriFtupJYLTosbwoN8koMbEYSx54aFAVLddWsbksjwg7', symbol: 'DRIFT', name: 'Drift Protocol', network: 'solana', category: 'OTHER' },
  { address: 'TNSRxcUxoT9xBG3de7PiJyTDYu7kskLqcpddxnEJAS6', symbol: 'TNSR', name: 'Tensor', network: 'solana', category: 'OTHER' },
  { address: 'cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij', symbol: 'cbBTC', name: 'Coinbase Wrapped BTC (Solana)', network: 'solana', category: 'BTC' },
  { address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', symbol: 'USDC', name: 'USD Coin (Solana)', network: 'solana', category: 'USDC' },
  { address: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', symbol: 'USDT', name: 'Tether USD (Solana)', network: 'solana', category: 'USDT' },
];

const ETHEREUM_TOKENS: TokenTarget[] = [
  { address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', symbol: 'WETH', name: 'Wrapped Ether', network: 'ethereum', category: 'ETH' },
  { address: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599', symbol: 'WBTC', name: 'Wrapped Bitcoin (Ethereum)', network: 'ethereum', category: 'BTC' },
  { address: '0x6982508145454Ce325dDbE47a25d4ec3d2311933', symbol: 'PEPE', name: 'Pepe', network: 'ethereum', category: 'OTHER' },
  { address: '0x95aD61b0a150d79219dCF64E1E6Cc01f0B64C4cE', symbol: 'SHIB', name: 'Shiba Inu', network: 'ethereum', category: 'OTHER' },
  { address: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984', symbol: 'UNI', name: 'Uniswap', network: 'ethereum', category: 'OTHER' },
  { address: '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9', symbol: 'AAVE', name: 'Aave', network: 'ethereum', category: 'OTHER' },
  { address: '0x514910771AF9Ca656af840dff83E8264EcF986CA', symbol: 'LINK', name: 'Chainlink', network: 'ethereum', category: 'OTHER' },
  { address: '0x5A98FcBEA516Cf06857215779Fd812CA3beF1B32', symbol: 'LDO', name: 'Lido DAO', network: 'ethereum', category: 'OTHER' },
  { address: '0xfAbA6f8e4a5E8Ab82F62fe7C39859FA577269BE3', symbol: 'ONDO', name: 'Ondo Finance', network: 'ethereum', category: 'OTHER' },
  { address: '0x57e114B691Db790C35207b2e685D4A43181e6061', symbol: 'ENA', name: 'Ethena', network: 'ethereum', category: 'OTHER' },
  { address: '0xaaee1a9723aadb7afa2810263653a34ba2c21c7a', symbol: 'MOG', name: 'Mog Coin', network: 'ethereum', category: 'OTHER' },
  { address: '0xE0f63A424a4439cBE457D80E4f4b51aD25b2c56C', symbol: 'SPX', name: 'SPX6900', network: 'ethereum', category: 'OTHER' },
  { address: '0x6B3595068778DD592e39A122f4f5a5cF09C90fE2', symbol: 'SUSHI', name: 'SushiSwap', network: 'ethereum', category: 'OTHER' },
  { address: '0x808507121B80c02388fAd14726482e061B8da827', symbol: 'PENDLE', name: 'Pendle', network: 'ethereum', category: 'OTHER' },
  { address: '0xec53bF9167f50cDEB3Ae105f56099aaaB9061F83', symbol: 'EIGEN', name: 'EigenLayer', network: 'ethereum', category: 'OTHER' },
  { address: '0xD533a949740bb3306d119CC777fa900bA034cd52', symbol: 'CRV', name: 'Curve DAO', network: 'ethereum', category: 'OTHER' },
  { address: '0xcf0C122c6b73ff809C693DB761e7BaeBe62b6a2E', symbol: 'FLOKI', name: 'FLOKI (Ethereum)', network: 'ethereum', category: 'OTHER' },
  { address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', symbol: 'USDT', name: 'Tether USD (Ethereum)', network: 'ethereum', category: 'USDT' },
  { address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', symbol: 'USDC', name: 'USD Coin (Ethereum)', network: 'ethereum', category: 'USDC' },
  { address: '0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2', symbol: 'MKR', name: 'Maker', network: 'ethereum', category: 'OTHER' },
  { address: '0xc00e94Cb662C3520282E6f5717214004A7f26888', symbol: 'COMP', name: 'Compound', network: 'ethereum', category: 'OTHER' },
  { address: '0x111111111117dC0aa78b770fA6A738034120C302', symbol: '1INCH', name: '1inch Network', network: 'ethereum', category: 'OTHER' },
  { address: '0xc944E90C64B2c07662A292be6244BDf05Cda44a7', symbol: 'GRT', name: 'The Graph', network: 'ethereum', category: 'OTHER' },
];

const BSC_TOKENS: TokenTarget[] = [
  { address: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', symbol: 'WBNB', name: 'Wrapped BNB', network: 'bsc', category: 'BNB' },
  { address: '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82', symbol: 'CAKE', name: 'PancakeSwap', network: 'bsc', category: 'OTHER' },
  { address: '0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c', symbol: 'BTCB', name: 'Bitcoin BEP20 (BSC)', network: 'bsc', category: 'BTC' },
  { address: '0x2170Ed0880ac9A755fd29B2688956BD959F933F8', symbol: 'ETH', name: 'Ethereum BEP20 (BSC)', network: 'bsc', category: 'ETH' },
  { address: '0x1D2F0da169ceB9fC7B3144628dB156f3F6c60dBE', symbol: 'XRP', name: 'XRP (BNB Smart Chain)', network: 'bsc', category: 'OTHER' },
  { address: '0xBf5140A22578168FD562DCcF235E5D43A02ce9B1', symbol: 'UNI', name: 'Uniswap (BNB Smart Chain)', network: 'bsc', category: 'OTHER' },
  { address: '0xF8A0BF9cF54Bb92F17374d9e9A321E6a111a51bD', symbol: 'LINK', name: 'Chainlink (BNB Smart Chain)', network: 'bsc', category: 'OTHER' },
  { address: '0xbA2aE424d960c26247Dd6c32edC70B295c744C43', symbol: 'DOGE', name: 'Dogecoin (BNB Smart Chain)', network: 'bsc', category: 'OTHER' },
  { address: '0x3EE2200Efb3400fAbB9AacF31297cBdD1d435D47', symbol: 'ADA', name: 'Cardano (BNB Smart Chain)', network: 'bsc', category: 'OTHER' },
  { address: '0xfb5B838b6cfEEdC2873aB27866079AC55363D37E', symbol: 'FLOKI', name: 'Floki', network: 'bsc', category: 'OTHER' },
  { address: '0x4B0F1812e5Df2A09796481Ff14017e6005508003', symbol: 'TWT', name: 'Trust Wallet Token', network: 'bsc', category: 'OTHER' },
  { address: '0xcF6BB5389c92Bdda8a3747Ddb454cB7a64626C63', symbol: 'XVS', name: 'Venus', network: 'bsc', category: 'OTHER' },
  { address: '0xE02dF9e3e627aaBd7c5fb12216e69570fF053FE6', symbol: 'BAKE', name: 'BakeryToken', network: 'bsc', category: 'OTHER' },
  { address: '0xF4C8E32EaDEC4BFe97E0F595AdD0f4450a863a11', symbol: 'THE', name: 'Thena', network: 'bsc', category: 'OTHER' },
  { address: '0x965F527D9159dCe6288a2219DB51fc6Eef120dD1', symbol: 'BSW', name: 'Biswap', network: 'bsc', category: 'OTHER' },
  { address: '0x55d398326f99059fF775485246999027B3197955', symbol: 'USDT', name: 'Tether USD (BSC)', network: 'bsc', category: 'USDT' },
  { address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', symbol: 'USDC', name: 'USD Coin (BSC)', network: 'bsc', category: 'USDC' },
];

const POLYGON_TOKENS: TokenTarget[] = [
  { address: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270', symbol: 'WPOL', name: 'Wrapped POL', network: 'polygon', category: 'POL' },
  { address: '0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6', symbol: 'WBTC', name: 'Wrapped Bitcoin (Polygon)', network: 'polygon', category: 'BTC' },
  { address: '0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619', symbol: 'WETH', name: 'Wrapped Ether (Polygon)', network: 'polygon', category: 'ETH' },
  { address: '0x0b3F868E0BE5597D5DB7fEB59E1CADBb0fdDa50a', symbol: 'SUSHI', name: 'SushiSwap (Polygon)', network: 'polygon', category: 'OTHER' },
  { address: '0xb33EaAd8d922B1083446DC23f610c2567fB5180f', symbol: 'UNI', name: 'Uniswap (Polygon)', network: 'polygon', category: 'OTHER' },
  { address: '0x172370d5Cd63279eFa6d502DAB29171933a610AF', symbol: 'CRV', name: 'Curve DAO (Polygon)', network: 'polygon', category: 'OTHER' },
  { address: '0xB5C064F955D8e7F38fE0460C556a72987494eE17', symbol: 'QUICK', name: 'QuickSwap', network: 'polygon', category: 'OTHER' },
  { address: '0xD6DF932A45C0f255f85145f286eA0b292B21C90B', symbol: 'AAVE', name: 'Aave (Polygon)', network: 'polygon', category: 'OTHER' },
  { address: '0xBbba073C31bF03b8ACf7c28EF0738DeCF3695683', symbol: 'SAND', name: 'The Sandbox', network: 'polygon', category: 'OTHER' },
  { address: '0x385Eeac5cB85A38A9a07A70c73e0a3271CfB54A7', symbol: 'GHST', name: 'Aavegotchi', network: 'polygon', category: 'OTHER' },
  { address: '0x53E0bca35eC356BD5ddDFebbD1Fc0fD03FaBad39', symbol: 'LINK', name: 'Chainlink (Polygon)', network: 'polygon', category: 'OTHER' },
  { address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', symbol: 'USDT', name: 'Tether USD (Polygon)', network: 'polygon', category: 'USDT' },
  { address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', symbol: 'USDC', name: 'USD Coin (Polygon)', network: 'polygon', category: 'USDC' },
];

const ALL_TOKENS: TokenTarget[] = [
  ...SOLANA_TOKENS,
  ...ETHEREUM_TOKENS,
  ...BSC_TOKENS,
  ...POLYGON_TOKENS,
];

const TOKEN_LOOKUP = new Map<string, TokenTarget>(
  ALL_TOKENS.map((t) => [`${t.network}:${t.address.toLowerCase()}`, t])
);

const NETWORK_LABELS: Record<NetworkId, string> = {
  solana: 'Solana',
  bitcoin: 'Bitcoin',
  ethereum: 'Ethereum',
  bsc: 'BNB Smart Chain',
  polygon: 'Polygon',
};

const MIN_CAPITAL_DISPLAY: Record<NetworkId, number> = {
  solana: 0.01,
  bitcoin: 0.001,
  ethereum: 0.02,
  bsc: 0.05,
  polygon: 10,
};

interface DexPairRaw {
  chainId: string;
  dexId: string;
  url?: string;
  pairAddress: string;
  labels?: string[];
  baseToken: { address: string; name: string; symbol: string };
  quoteToken: { address: string; name: string; symbol: string };
  priceUsd?: string;
  liquidity?: { usd?: number };
  volume?: { h24?: number };
  txns?: { h24?: { buys?: number; sells?: number } };
}

interface RaydiumPoolRaw {
  type?: string;
  id?: string;
  mintA?: { address: string; symbol: string; name?: string; decimals?: number };
  mintB?: { address: string; symbol: string; name?: string; decimals?: number };
  price?: number;
  tvl?: number;
  day?: { volume?: number };
}

interface OrcaPoolRaw {
  address?: string;
  tokenA?: { address: string; symbol: string; name?: string };
  tokenB?: { address: string; symbol: string; name?: string };
  price?: string | number;
  tvlUsdc?: string | number;
  stats?: { '24h'?: { volume?: string | number } };
}

interface NormalizedPool {
  network: NetworkId;
  tokenAddress: string;
  symbol: string;
  name: string;
  quoteSymbol: string;
  dexName: string;
  priceUsd: number;
  liquidityUsd: number;
  volume24h: number;
  url?: string;
}

function normalizeChainId(chainId: string): NetworkId | null {
  switch (chainId.toLowerCase()) {
    case 'solana':
      return 'solana';
    case 'ethereum':
      return 'ethereum';
    case 'bsc':
      return 'bsc';
    case 'polygon':
      return 'polygon';
    default:
      return null;
  }
}

function formatDexName(network: NetworkId, dexId: string, labels?: string[]): string | null {
  const d = dexId.toLowerCase();
  const ver = labels?.[0] ? ` ${labels[0].toUpperCase()}` : '';
  if (network === 'solana') {
    if (d.includes('raydium')) return `Raydium${ver}`;
    if (d.includes('orca')) return `Orca${ver}`;
    if (d.includes('meteora')) return `Meteora${ver}`;
    if (d.includes('jupiter')) return 'Jupiter';
    if (d.includes('pumpswap')) return 'PumpSwap';
    return null;
  }
  if (network === 'ethereum') {
    if (d.includes('uniswap')) return `Uniswap${ver}`;
    if (d.includes('sushiswap')) return `SushiSwap${ver}`;
    if (d.includes('pancakeswap')) return `PancakeSwap${ver}`;
    if (d.includes('shibaswap')) return `ShibaSwap${ver}`;
    if (d.includes('kyberswap')) return `KyberSwap${ver}`;
    if (d.includes('curve')) return 'Curve';
    if (d.includes('balancer')) return `Balancer${ver}`;
    if (d.includes('metric')) return 'Metric';
    return null;
  }
  if (network === 'bsc') {
    if (d.includes('pancakeswap')) return `PancakeSwap${ver}`;
    if (d.includes('thena')) return 'Thena';
    if (d.includes('biswap')) return 'Biswap';
    if (d.includes('babyswap')) return 'BabySwap';
    if (d.includes('apeswap')) return 'ApeSwap';
    if (d.includes('squadswap')) return 'SquadSwap';
    if (d.includes('uniswap')) return `Uniswap BSC${ver}`;
    if (d.includes('metric')) return 'Metric';
    return null;
  }
  if (network === 'polygon') {
    if (d.includes('quickswap')) return `QuickSwap${ver}`;
    if (d.includes('uniswap')) return `Uniswap${ver}`;
    if (d.includes('sushiswap')) return `SushiSwap${ver}`;
    if (d.includes('balancer')) return `Balancer${ver}`;
    if (d.includes('apeswap')) return 'ApeSwap';
    if (d.includes('kyberswap')) return `KyberSwap${ver}`;
    return null;
  }
  return null;
}

function getDexFeeRate(dexName: string): number {
  const lower = dexName.toLowerCase();
  if (lower.includes('meteora') || lower.includes('jupiter')) return 0.002;
  if (
    lower.includes('raydium') ||
    lower.includes('orca') ||
    lower.includes('pancakeswap') ||
    lower.includes('pumpswap')
  ) {
    return 0.0025;
  }
  if (lower.includes('thorchain') || lower.includes('maya')) return 0.003;
  return 0.003;
}

class HttpStatusError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function fetchJsonWithTimeout<T>(url: string, init?: RequestInit, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) {
      throw new HttpStatusError(res.status, `HTTP ${res.status} from ${url}`);
    }
    const text = await res.text();
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(`Invalid JSON from ${url}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

export class LiveArbitrageScanner {
  private snapshot: ScannerSnapshot = {
    opportunities: [],
    totalScannedTokens: ALL_TOKENS.length + 1,
    totalPoolsEvaluated: 0,
    qualifyingCount: 0,
    lastScanAt: 0,
    nextScanAt: 0,
    scanCycleCount: 0,
    nativeUsdPrices: {
      SOL: 71.0,
      BTC: 60700.0,
      ETH: 1700.0,
      BNB: 555.0,
      POL: 0.13,
      USDT: 1.0,
      USDC: 1.0,
    },
    networkGasGweiOrSats: {
      solanaLamports: 15000,
      ethereumGwei: 12,
      bscGwei: 1,
      polygonGwei: 35,
      bitcoinSatPerVb: 14,
    },
    degradedReason: null,
  };

  private isScanning = false;
  private scanTimer: NodeJS.Timeout | null = null;
  private lastPricesAt = 0;
  private lastGasAt = 0;
  private lastTrendingAt = 0;
  private lastSearchAt = 0;
  private searchCursor = 0;
  private lastGtAt = 0;
  private gtNetCursor = 0;
  private lastRaydiumAt = 0;
  private raydiumPage = 1;
  private lastOrcaAt = 0;
  private dexScreenerBackoffUntil = 0;
  private searchDiscoveredAddresses: TokenTarget[] = [];
  private dynamicTrendingAddresses: TokenTarget[] = [];
  private solanaNativeDiscoveredAddresses: TokenTarget[] = [];
  private gtDiscoveredAddresses: TokenTarget[] = [];
  private solanaNativePools = new Map<string, Map<string, NormalizedPool & { updatedAt: number }>>();
  private solanaMintDecimals = new Map<string, number>([
    ['so11111111111111111111111111111111111111112', 9],
    ['dezxaz8z7pnrnrjjz3wxborgixca6xjnb7yab1ppb263', 5],
    ['cbbtcf3aa214zxhbiazqwf4122fbybrandfqgw4imij', 8],
    ['rndrizkt3mk1iimdxrdwabcf7zg7ar5t4nud4ekhbof', 8],
  ]);
  private jupPricesCache = new Map<string, { price: number; fetchedAt: number }>();
  private tokenPairsCache = new Map<string, { fetchedAt: number; pairs: DexPairRaw[] }>();
  private tokenDexQuality = new Map<string, { dexCount: number; lastCheckedAt: number }>();
  private scanCursor = 0;
  private jupCursor = 0;

  public start(): void {
    if (this.scanTimer) return;
    void this.runScanCycle();
    this.scanTimer = setInterval(() => {
      void this.runScanCycle();
    }, 5000);
  }

  public stop(): void {
    if (this.scanTimer) {
      clearInterval(this.scanTimer);
      this.scanTimer = null;
    }
  }

  public getSnapshot(gasPriority: GasPriority = 'standard', minLiquidityUsd = 1500): ScannerSnapshot {
    const multiplier = gasPriority === 'turbo' ? 1.65 : gasPriority === 'fast' ? 1.25 : 1.0;
    const adjustedOpps = this.snapshot.opportunities
      .filter((opp) => opp.buyLiquidityUsd >= minLiquidityUsd && opp.sellLiquidityUsd >= minLiquidityUsd)
      .map((opp) => {
        if (multiplier === 1.0) return opp;
        const gasNative = Number((opp.estimatedGasFeeNative * multiplier).toFixed(8));
        const gasUsd = Number((opp.estimatedGasFeeUsd * multiplier).toFixed(4));
        const grossUsd = opp.minCapitalUsd * (opp.spreadPct / 100);
        const netUsd = Number((grossUsd - gasUsd - opp.estimatedTradingFeeUsd).toFixed(4));
        const nativePrice = this.snapshot.nativeUsdPrices[opp.minCapitalAsset] || 1;
        const netNative = Number((netUsd / nativePrice).toFixed(8));
        return {
          ...opp,
          estimatedGasFeeNative: gasNative,
          estimatedGasFeeUsd: gasUsd,
          estimatedNetProfitUsd: netUsd,
          estimatedNetProfitNative: netNative,
        };
      });

    return {
      ...this.snapshot,
      opportunities: adjustedOpps,
      qualifyingCount: adjustedOpps.length,
    };
  }

  private async refreshNativeUsdPrices(): Promise<void> {
    if (Date.now() - this.lastPricesAt < 15000) return;
    try {
      const data = await fetchJsonWithTimeout<Record<string, { usd?: number }>>(
        'https://api.coingecko.com/api/v3/simple/price?ids=solana,bitcoin,ethereum,binancecoin,matic-network,tether,usd-coin&vs_currencies=usd',
        undefined,
        4000
      );
      this.snapshot.nativeUsdPrices = {
        SOL: data.solana?.usd || this.snapshot.nativeUsdPrices.SOL,
        BTC: data.bitcoin?.usd || this.snapshot.nativeUsdPrices.BTC,
        ETH: data.ethereum?.usd || this.snapshot.nativeUsdPrices.ETH,
        BNB: data.binancecoin?.usd || this.snapshot.nativeUsdPrices.BNB,
        POL: data['matic-network']?.usd || this.snapshot.nativeUsdPrices.POL,
        USDT: data.tether?.usd || 1.0,
        USDC: data['usd-coin']?.usd || 1.0,
      };
      this.lastPricesAt = Date.now();
    } catch {
      // Retain last known live CoinGecko prices
    }
  }

  private async refreshLiveGasFees(): Promise<void> {
    if (Date.now() - this.lastGasAt < 15000) return;
    const rpcCall = async (url: string): Promise<number | null> => {
      try {
        const res = await fetchJsonWithTimeout<{ result?: string }>(
          url,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_gasPrice', params: [] }),
          },
          3500
        );
        if (!res.result) return null;
        return parseInt(res.result, 16) / 1e9;
      } catch {
        return null;
      }
    };

    const [ethGwei, bscGwei, polGwei, btcFees] = await Promise.all([
      rpcCall('https://ethereum-rpc.publicnode.com'),
      rpcCall('https://bsc-rpc.publicnode.com'),
      rpcCall('https://polygon-bor-rpc.publicnode.com'),
      fetchJsonWithTimeout<{ fastestFee?: number; halfHourFee?: number }>(
        'https://mempool.space/api/v1/fees/recommended',
        undefined,
        3500
      ).catch(() => null),
    ]);

    if (ethGwei !== null && Number.isFinite(ethGwei)) {
      this.snapshot.networkGasGweiOrSats.ethereumGwei = Math.max(0.05, Number(ethGwei.toFixed(3)));
    }
    if (bscGwei !== null && Number.isFinite(bscGwei)) {
      this.snapshot.networkGasGweiOrSats.bscGwei = Math.max(0.05, Number(bscGwei.toFixed(3)));
    }
    if (polGwei !== null && Number.isFinite(polGwei)) {
      this.snapshot.networkGasGweiOrSats.polygonGwei = Math.max(1, Number(polGwei.toFixed(2)));
    }
    if (btcFees?.halfHourFee) {
      this.snapshot.networkGasGweiOrSats.bitcoinSatPerVb = btcFees.halfHourFee;
    }
    this.lastGasAt = Date.now();
  }

  private async refreshSolanaNativeDexPools(): Promise<void> {
    const now = Date.now();
    const seenKeys = new Set(ALL_TOKENS.map((t) => `${t.network}:${t.address.toLowerCase()}`));
    const stableMints = new Map<string, number>([
      ['epjfwdd5aufqssqem2qn1xzybapc8g4weggkzwytdt1v', 1], // USDC
      ['es9vmfrzacermjfrf4h2fyd4kconky11mcce8benwnyb', 1], // USDT
      ['so11111111111111111111111111111111111111112', this.snapshot.nativeUsdPrices.SOL], // SOL
    ]);

    try {
      // Prune stale native pools older than 65s so expired opportunities drop out naturally
      for (const [gKey, dexMap] of this.solanaNativePools.entries()) {
        for (const [dName, pool] of dexMap.entries()) {
          if (now - pool.updatedAt > 65_000) {
            dexMap.delete(dName);
          }
        }
        if (dexMap.size === 0) this.solanaNativePools.delete(gKey);
      }

      // Query 1 fresh Raydium API v3 page EVERY 5s (rotating pages 1..8 across volume24h & liquidity)
      if (now - this.lastRaydiumAt >= 4500) {
        const sortField = this.raydiumPage % 2 === 1 ? 'volume24h' : 'liquidity';
        const ray = await fetchJsonWithTimeout<{ data?: { data?: RaydiumPoolRaw[] } }>(
          `https://api-v3.raydium.io/pools/info/list?poolType=all&poolSortField=${sortField}&sortType=desc&pageSize=100&page=${this.raydiumPage}`,
          undefined,
          4500
        ).catch(() => null);

        this.raydiumPage = this.raydiumPage >= 8 ? 1 : this.raydiumPage + 1;
        this.lastRaydiumAt = now;

        const rayPools = ray?.data?.data || [];
        const newSolTokens: TokenTarget[] = [];

        for (const pool of rayPools) {
          if (!pool.mintA?.address || !pool.mintB?.address) continue;
          const tvl = Number(pool.tvl || 0);
          const vol = Number(pool.day?.volume || 0);
          const priceRatio = Number(pool.price || 0);
          if (tvl < 1500 || vol < 250 || !Number.isFinite(priceRatio) || priceRatio <= 0) continue;

          const mintALower = pool.mintA.address.toLowerCase();
          const mintBLower = pool.mintB.address.toLowerCase();
          if (typeof pool.mintA.decimals === 'number') this.solanaMintDecimals.set(mintALower, pool.mintA.decimals);
          if (typeof pool.mintB.decimals === 'number') this.solanaMintDecimals.set(mintBLower, pool.mintB.decimals);
          const dexLabel = pool.type === 'Concentrated' ? 'Raydium CLMM' : 'Raydium';

          const quoteUsdB = stableMints.get(mintBLower);
          const quoteUsdA = stableMints.get(mintALower);
          const targetMint =
            quoteUsdB && !quoteUsdA
              ? { mint: pool.mintA, quoteSym: pool.mintB.symbol, quoteAddr: pool.mintB.address, priceUsd: priceRatio * quoteUsdB }
              : quoteUsdA && !quoteUsdB
                ? { mint: pool.mintB, quoteSym: pool.mintA.symbol, quoteAddr: pool.mintA.address, priceUsd: (1 / priceRatio) * quoteUsdA }
                : null;

          if (targetMint && Number.isFinite(targetMint.priceUsd) && targetMint.priceUsd > 0) {
            const gKey = `solana:${targetMint.mint.address.toLowerCase()}`;
            if (!this.solanaNativePools.has(gKey)) this.solanaNativePools.set(gKey, new Map());
            const dexMap = this.solanaNativePools.get(gKey)!;
            const prev = dexMap.get(dexLabel);
            if (!prev || tvl >= prev.liquidityUsd || now - prev.updatedAt > 20_000) {
              dexMap.set(dexLabel, {
                network: 'solana',
                tokenAddress: targetMint.mint.address,
                symbol: targetMint.mint.symbol,
                name: targetMint.mint.name || targetMint.mint.symbol,
                quoteSymbol: targetMint.quoteSym,
                dexName: dexLabel,
                priceUsd: targetMint.priceUsd,
                liquidityUsd: tvl,
                volume24h: vol,
                url: pool.id
                  ? `https://raydium.io/swap/?inputMint=${targetMint.quoteAddr}&outputMint=${targetMint.mint.address}`
                  : undefined,
                updatedAt: now,
              });
            }
          }

          for (const m of [pool.mintA, pool.mintB]) {
            const key = `solana:${m.address.toLowerCase()}`;
            if (!seenKeys.has(key) && !stableMints.has(m.address.toLowerCase())) {
              seenKeys.add(key);
              newSolTokens.push({
                address: m.address,
                symbol: m.symbol,
                name: m.name || m.symbol,
                network: 'solana',
                category: 'OTHER',
              });
            }
          }
        }

        if (newSolTokens.length > 0) {
          const merged = [...newSolTokens, ...this.solanaNativeDiscoveredAddresses];
          const dedup = new Map<string, TokenTarget>();
          for (const t of merged) {
            dedup.set(t.address.toLowerCase(), t);
          }
          this.solanaNativeDiscoveredAddresses = [...dedup.values()].slice(0, 75);
        }
      }

      // Refresh Orca v2 pools every 10s (2 cursor pages = up to 100 top-volume Orca pools)
      if (now - this.lastOrcaAt >= 10000) {
        const orcaPools: OrcaPoolRaw[] = [];
        let cursorNext: string | null = null;
        for (let pageIdx = 0; pageIdx < 2; pageIdx++) {
          const orcaUrl: string = cursorNext
            ? `https://api.orca.so/v2/solana/pools?limit=50&sortBy=volume&sortDirection=desc&next=${encodeURIComponent(cursorNext)}`
            : 'https://api.orca.so/v2/solana/pools?limit=50&sortBy=volume&sortDirection=desc';
          const orca: { data?: OrcaPoolRaw[]; meta?: { cursor?: { next?: string | null } } } | null =
            await fetchJsonWithTimeout<{ data?: OrcaPoolRaw[]; meta?: { cursor?: { next?: string | null } } }>(
              orcaUrl,
              undefined,
              4000
            ).catch(() => null);
          if (!orca?.data?.length) break;
          orcaPools.push(...orca.data);
          cursorNext = orca.meta?.cursor?.next || null;
          if (!cursorNext) break;
        }

        this.lastOrcaAt = now;
        for (const pool of orcaPools) {
          if (!pool.tokenA?.address || !pool.tokenB?.address) continue;
          const tvl = Number(pool.tvlUsdc || 0);
          const vol = Number(pool.stats?.['24h']?.volume || 0);
          const priceRatio = Number(pool.price || 0);
          if (tvl < 1500 || vol < 200 || !Number.isFinite(priceRatio) || priceRatio <= 0) continue;

          const mintALower = pool.tokenA.address.toLowerCase();
          const mintBLower = pool.tokenB.address.toLowerCase();
          const quoteUsdB = stableMints.get(mintBLower);
          const quoteUsdA = stableMints.get(mintALower);
          const targetTok =
            quoteUsdB && !quoteUsdA
              ? { tok: pool.tokenA, quoteSym: pool.tokenB.symbol, quoteAddr: pool.tokenB.address, priceUsd: priceRatio * quoteUsdB }
              : quoteUsdA && !quoteUsdB
                ? { tok: pool.tokenB, quoteSym: pool.tokenA.symbol, quoteAddr: pool.tokenA.address, priceUsd: (1 / priceRatio) * quoteUsdA }
                : null;

          if (targetTok && Number.isFinite(targetTok.priceUsd) && targetTok.priceUsd > 0) {
            const gKey = `solana:${targetTok.tok.address.toLowerCase()}`;
            if (!this.solanaNativePools.has(gKey)) this.solanaNativePools.set(gKey, new Map());
            const dexMap = this.solanaNativePools.get(gKey)!;
            const prev = dexMap.get('Orca WP');
            if (!prev || tvl >= prev.liquidityUsd || now - prev.updatedAt > 20_000) {
              dexMap.set('Orca WP', {
                network: 'solana',
                tokenAddress: targetTok.tok.address,
                symbol: targetTok.tok.symbol,
                name: targetTok.tok.name || targetTok.tok.symbol,
                quoteSymbol: targetTok.quoteSym,
                dexName: 'Orca WP',
                priceUsd: targetTok.priceUsd,
                liquidityUsd: tvl,
                volume24h: vol,
                url: `https://www.orca.so/?tokenIn=${targetTok.quoteAddr}&tokenOut=${targetTok.tok.address}`,
                updatedAt: now,
              });
            }
          }
        }
      }
    } catch {
      // Keep cached native pools
    }
  }

  private async refreshTrendingDiscovery(): Promise<void> {
    const now = Date.now();
    const curatedKeys = new Set(ALL_TOKENS.map((t) => `${t.network}:${t.address.toLowerCase()}`));

    // 1. Rotate GeckoTerminal trending + mid-cap pools every 10s (6 req/min total -> safely below GT rate limit)
    if (now - this.lastGtAt >= 10000) {
      this.lastGtAt = now;
      const gtTargets = [
        { gtId: 'solana', net: 'solana' as NetworkId, path: 'trending_pools?page=1' },
        { gtId: 'eth', net: 'ethereum' as NetworkId, path: 'trending_pools?page=1' },
        { gtId: 'bsc', net: 'bsc' as NetworkId, path: 'trending_pools?page=1' },
        { gtId: 'polygon_pos', net: 'polygon' as NetworkId, path: 'trending_pools?page=1' },
        { gtId: 'solana', net: 'solana' as NetworkId, path: 'pools?page=2' },
        { gtId: 'eth', net: 'ethereum' as NetworkId, path: 'pools?page=2' },
        { gtId: 'bsc', net: 'bsc' as NetworkId, path: 'pools?page=2' },
        { gtId: 'polygon_pos', net: 'polygon' as NetworkId, path: 'pools?page=2' },
      ];
      const targetNet = gtTargets[this.gtNetCursor % gtTargets.length];
      this.gtNetCursor = (this.gtNetCursor + 1) % gtTargets.length;

      const existingMap = new Map<string, TokenTarget>(
        this.gtDiscoveredAddresses.map((t) => [`${t.network}:${t.address.toLowerCase()}`, t])
      );

      try {
        const gtRes = await fetchJsonWithTimeout<{
          data?: Array<{
            attributes?: { reserve_in_usd?: string };
            relationships?: { base_token?: { data?: { id?: string } } };
          }>;
        }>(
          `https://api.geckoterminal.com/api/v2/networks/${targetNet.gtId}/${targetNet.path}`,
          { headers: { Accept: 'application/json' } },
          4000
        );
        const prefix = `${targetNet.gtId}_`;
        for (const p of (gtRes.data || []).slice(0, 18)) {
          const reserve = Number(p.attributes?.reserve_in_usd || 0);
          if (reserve > 0 && reserve < 1200) continue;
          const baseId = p.relationships?.base_token?.data?.id || '';
          if (!baseId.startsWith(prefix)) continue;
          const addr = baseId.slice(prefix.length);
          const key = `${targetNet.net}:${addr.toLowerCase()}`;
          if (!addr || curatedKeys.has(key)) continue;
          existingMap.set(key, {
            address: addr,
            symbol: 'TOKEN',
            name: 'Trending Token',
            network: targetNet.net,
            category: 'OTHER',
          });
        }
      } catch {
        // ignore transient GT rate limit
      }
      this.gtDiscoveredAddresses = [...existingMap.values()].slice(-70);
    }

    if (now < this.dexScreenerBackoffUntil) return;

    // 2. Rotate DexScreener search queries every 5s (4 multi-chain queries on boot, 1 query/5s thereafter) to uncover active multi-DEX pairs across BNB, ETH, Polygon & Solana
    if (now - this.lastSearchAt >= 4800) {
      this.lastSearchAt = now;
      const searchTerms = [
        'PancakeSwap',
        'Uniswap',
        'QuickSwap',
        'Meteora',
        'SushiSwap',
        'Raydium',
        'Orca',
        'Thena',
        'Biswap',
        'PumpSwap',
        'WBNB',
        'WETH',
        'WPOL',
        'SOL',
        'USDC',
        'USDT',
        'WBTC',
        'LINK',
        'UNI',
        'XRP',
        'PEPE',
        'BONK',
        'AAVE',
        'VIRTUAL',
      ];
      const queriesToRun = this.snapshot.scanCycleCount === 0 ? 4 : 1;
      const selectedQueries: string[] = [];
      for (let i = 0; i < queriesToRun; i++) {
        selectedQueries.push(searchTerms[(this.searchCursor + i) % searchTerms.length]);
      }
      this.searchCursor = (this.searchCursor + queriesToRun) % searchTerms.length;

      try {
        const searchMap = new Map<string, TokenTarget>(
          this.searchDiscoveredAddresses.map((t) => [`${t.network}:${t.address.toLowerCase()}`, t])
        );
        const results = await Promise.all(
          selectedQueries.map((q) =>
            fetchJsonWithTimeout<{ pairs?: DexPairRaw[] }>(
              `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(q)}`,
              undefined,
              4000
            ).catch((err) => {
              if (err instanceof HttpStatusError && err.status === 429) {
                this.dexScreenerBackoffUntil = Date.now() + 20000;
              }
              return { pairs: [] as DexPairRaw[] };
            })
          )
        );
        for (const res of results) {
          for (const pair of res.pairs || []) {
            const net = normalizeChainId(pair.chainId || '');
            if (!net || !formatDexName(net, pair.dexId || '', pair.labels)) continue;
            if (Number(pair.liquidity?.usd || 0) < 1200 || Number(pair.volume?.h24 || 0) < 200) continue;
            const addr = pair.baseToken?.address;
            if (!addr) continue;
            const key = `${net}:${addr.toLowerCase()}`;
            if (curatedKeys.has(key)) continue;
            // Move newly seen tokens to end so slice(-90) retains freshest discoveries
            searchMap.delete(key);
            searchMap.set(key, {
              address: addr,
              symbol: pair.baseToken.symbol || 'TOKEN',
              name: pair.baseToken.name || pair.baseToken.symbol || 'Discovered Token',
              network: net,
              category: 'OTHER',
            });
          }
        }
        this.searchDiscoveredAddresses = [...searchMap.values()].slice(-90);
      } catch {
        // Keep existing discovered addresses
      }
    }

    if (now - this.lastTrendingAt < 25000) return;

    try {
      const [latestBoosts, topBoosts] = await Promise.all([
        fetchJsonWithTimeout<Array<{ chainId?: string; tokenAddress?: string }>>(
          'https://api.dexscreener.com/token-boosts/latest/v1',
          undefined,
          4000
        ).catch(() => []),
        fetchJsonWithTimeout<Array<{ chainId?: string; tokenAddress?: string }>>(
          'https://api.dexscreener.com/token-boosts/top/v1',
          undefined,
          4000
        ).catch(() => []),
      ]);
      const discovered: TokenTarget[] = [];
      const seen = new Set(curatedKeys);
      for (const item of [...topBoosts, ...latestBoosts]) {
        if (!item.chainId || !item.tokenAddress) continue;
        const net = normalizeChainId(item.chainId);
        if (!net) continue;
        const key = `${net}:${item.tokenAddress.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        discovered.push({
          address: item.tokenAddress,
          symbol: 'TOKEN',
          name: 'Discovered Token',
          network: net,
          category: 'OTHER',
        });
        if (discovered.length >= 40) break;
      }
      if (discovered.length > 0) {
        this.dynamicTrendingAddresses = discovered;
      }
      this.lastTrendingAt = now;
    } catch (err) {
      if (err instanceof HttpStatusError && err.status === 429) {
        this.dexScreenerBackoffUntil = now + 20000;
      }
    }
  }

  private estimateNetworkGas(network: NetworkId): { gasNative: number; gasUsd: number; asset: 'SOL' | 'BTC' | 'ETH' | 'BNB' | 'POL' } {
    const prices = this.snapshot.nativeUsdPrices;
    const gwei = this.snapshot.networkGasGweiOrSats;
    if (network === 'solana') {
      const gasNative = 0.000015;
      return { asset: 'SOL', gasNative, gasUsd: gasNative * prices.SOL };
    }
    if (network === 'ethereum') {
      const gasNative = (260000 * gwei.ethereumGwei) / 1e9;
      return { asset: 'ETH', gasNative, gasUsd: gasNative * prices.ETH };
    }
    if (network === 'bsc') {
      const gasNative = (240000 * gwei.bscGwei) / 1e9;
      return { asset: 'BNB', gasNative, gasUsd: gasNative * prices.BNB };
    }
    if (network === 'polygon') {
      const gasNative = (260000 * gwei.polygonGwei) / 1e9;
      return { asset: 'POL', gasNative, gasUsd: gasNative * prices.POL };
    }
    const gasNative = (280 * gwei.bitcoinSatPerVb) / 1e8;
    return { asset: 'BTC', gasNative, gasUsd: gasNative * prices.BTC };
  }

  private async scanBitcoinCrossChainVenues(now: number): Promise<ArbitrageOpportunity[]> {
    try {
      const [thorPools, mayaPools] = await Promise.all([
        fetchJsonWithTimeout<Array<{ asset: string; asset_tor_price?: string; balance_asset?: string; status?: string }>>(
          'https://thornode.ninerealms.com/thorchain/pools',
          undefined,
          4000
        ).catch(() => []),
        fetchJsonWithTimeout<Array<{ asset: string; balance_asset?: string; balance_cacao?: string; status?: string }>>(
          'https://mayanode.mayachain.info/mayachain/pools',
          undefined,
          4000
        ).catch(() => []),
      ]);

      const thorBtc = thorPools.find((p) => p.asset === 'BTC.BTC' && p.status === 'Available');
      const mayaBtc = mayaPools.find((p) => p.asset === 'BTC.BTC' && p.status === 'Available');
      if (!thorBtc?.asset_tor_price || !mayaBtc) return [];

      const thorBtcUsd = Number(thorBtc.asset_tor_price) / 1e8;
      const mayaCacaoPool = mayaPools.find((p) => p.asset === 'ETH.USDC-0XA0B86991C6218B36C1D19D4A2E9EB0CE3606EB48');
      if (!mayaCacaoPool?.balance_asset || !mayaCacaoPool?.balance_cacao) return [];

      const cacaoUsd = Number(mayaCacaoPool.balance_asset) / 1e8 / (Number(mayaCacaoPool.balance_cacao) / 1e10);
      const mayaBtcUsd = (Number(mayaBtc.balance_cacao) / 1e10 / (Number(mayaBtc.balance_asset) / 1e8)) * cacaoUsd;

      if (!Number.isFinite(thorBtcUsd) || !Number.isFinite(mayaBtcUsd) || thorBtcUsd <= 0 || mayaBtcUsd <= 0) {
        return [];
      }

      const buyVenue = thorBtcUsd <= mayaBtcUsd ? 'THORChain' : 'Maya Protocol';
      const sellVenue = thorBtcUsd <= mayaBtcUsd ? 'Maya Protocol' : 'THORChain';
      const buyPrice = Math.min(thorBtcUsd, mayaBtcUsd);
      const sellPrice = Math.max(thorBtcUsd, mayaBtcUsd);
      const spreadPct = ((sellPrice - buyPrice) / buyPrice) * 100;

      if (spreadPct <= 3 || spreadPct > 150) return [];

      const minCapNative = MIN_CAPITAL_DISPLAY.bitcoin;
      const minCapUsd = minCapNative * this.snapshot.nativeUsdPrices.BTC;
      const gas = this.estimateNetworkGas('bitcoin');
      const tradingFeeUsd = minCapUsd * (getDexFeeRate(buyVenue) + getDexFeeRate(sellVenue));
      const grossProfitUsd = minCapUsd * (spreadPct / 100);
      const netProfitUsd = grossProfitUsd - gas.gasUsd - tradingFeeUsd;

      return [
        {
          id: `bitcoin:BTC.BTC:${buyVenue}:${sellVenue}`,
          tokenSymbol: 'BTC',
          tokenName: 'Bitcoin (Native Cross-Chain)',
          tokenAddress: 'BTC.BTC',
          pairLabel: 'BTC / USD',
          network: 'bitcoin',
          networkLabel: 'Bitcoin',
          assetCategory: 'BTC',
          quoteSymbol: 'USD',
          buyingExchange: buyVenue,
          sellingExchange: sellVenue,
          buyPriceUsd: buyPrice,
          sellPriceUsd: sellPrice,
          spreadPct: Number(spreadPct.toFixed(2)),
          minCapitalNative: minCapNative,
          minCapitalAsset: 'BTC',
          minCapitalUsd: Number(minCapUsd.toFixed(2)),
          estimatedGasFeeNative: Number(gas.gasNative.toFixed(8)),
          estimatedGasFeeAsset: 'BTC',
          estimatedGasFeeUsd: Number(gas.gasUsd.toFixed(4)),
          estimatedTradingFeeNative: Number((tradingFeeUsd / this.snapshot.nativeUsdPrices.BTC).toFixed(8)),
          estimatedTradingFeeUsd: Number(tradingFeeUsd.toFixed(4)),
          estimatedNetProfitNative: Number((netProfitUsd / this.snapshot.nativeUsdPrices.BTC).toFixed(8)),
          estimatedNetProfitUsd: Number(netProfitUsd.toFixed(4)),
          buyLiquidityUsd: (Number(thorBtc.balance_asset || 0) / 1e8) * buyPrice * 2,
          sellLiquidityUsd: (Number(mayaBtc.balance_asset || 0) / 1e8) * sellPrice * 2,
          discoveredAt: now,
          expiresAt: now + 15000,
          source: 'THORChain & Maya Live Pools',
        },
      ];
    } catch {
      return [];
    }
  }

  private async fetchJupiterReferencePrices(): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    try {
      const usdcMint = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
      const candidates = SOLANA_TOKENS.filter((t) => t.symbol !== 'USDC' && t.symbol !== 'USDT');
      const subset: TokenTarget[] = [];
      for (let i = 0; i < Math.min(6, candidates.length); i++) {
        subset.push(candidates[(this.jupCursor + i) % candidates.length]);
      }
      this.jupCursor = (this.jupCursor + 6) % Math.max(1, candidates.length);

      await Promise.all(
        subset.map(async (tok) => {
          try {
            const q = await fetchJsonWithTimeout<{ outAmount?: string }>(
              `https://lite-api.jup.ag/swap/v1/quote?inputMint=${usdcMint}&outputMint=${tok.address}&amount=25000000`,
              undefined,
              2500
            );
            if (q.outAmount) {
              const decimals =
                this.solanaMintDecimals.get(tok.address.toLowerCase()) ??
                (tok.symbol === 'SOL' ? 9 : tok.symbol === 'BONK' ? 5 : tok.symbol === 'cbBTC' ? 8 : 6);
              const outTokens = Number(q.outAmount) / Math.pow(10, decimals);
              if (outTokens > 0) {
                map.set(tok.address.toLowerCase(), 25 / outTokens);
              }
            }
          } catch {
            // skip individual timeout
          }
        })
      );
    } catch {
      // ignore
    }
    return map;
  }

  private buildOpportunity(
    groupKey: string,
    low: NormalizedPool,
    high: NormalizedPool,
    now: number
  ): ArbitrageOpportunity | null {
    if (low.dexName === high.dexName) return null;
    const spreadPct = ((high.priceUsd - low.priceUsd) / low.priceUsd) * 100;
    if (!Number.isFinite(spreadPct) || spreadPct <= 3 || spreadPct > 150) return null;

    const targetMeta = TOKEN_LOOKUP.get(groupKey);
    const gas = this.estimateNetworkGas(low.network);
    const minCapNative = MIN_CAPITAL_DISPLAY[low.network];
    const minCapAsset = gas.asset;
    const nativePriceUsd = this.snapshot.nativeUsdPrices[minCapAsset];
    const minCapUsd = minCapNative * nativePriceUsd;

    const feeRate = getDexFeeRate(low.dexName) + getDexFeeRate(high.dexName);
    const tradingFeeUsd = minCapUsd * feeRate;
    const tradingFeeNative = tradingFeeUsd / nativePriceUsd;

    const grossProfitUsd = minCapUsd * (spreadPct / 100);
    const netProfitUsd = grossProfitUsd - gas.gasUsd - tradingFeeUsd;
    const netProfitNative = netProfitUsd / nativePriceUsd;

    let assetCategory: AssetCategory = targetMeta?.category || 'OTHER';
    if (low.quoteSymbol.toUpperCase() === 'USDT' || low.symbol.toUpperCase() === 'USDT') {
      if (assetCategory === 'OTHER') assetCategory = 'USDT';
    } else if (low.quoteSymbol.toUpperCase() === 'USDC' || low.symbol.toUpperCase() === 'USDC') {
      if (assetCategory === 'OTHER') assetCategory = 'USDC';
    }

    return {
      id: `${low.network}:${low.tokenAddress}:${low.dexName}:${high.dexName}`,
      tokenSymbol: low.symbol,
      tokenName: targetMeta?.name || low.name,
      tokenAddress: low.tokenAddress,
      pairLabel: `${low.symbol} / ${low.quoteSymbol}`,
      network: low.network,
      networkLabel: NETWORK_LABELS[low.network],
      assetCategory,
      quoteSymbol: low.quoteSymbol,
      buyingExchange: low.dexName,
      sellingExchange: high.dexName,
      buyPriceUsd: low.priceUsd,
      sellPriceUsd: high.priceUsd,
      spreadPct: Number(spreadPct.toFixed(2)),
      minCapitalNative: minCapNative,
      minCapitalAsset: minCapAsset,
      minCapitalUsd: Number(minCapUsd.toFixed(2)),
      estimatedGasFeeNative: Number(gas.gasNative.toFixed(8)),
      estimatedGasFeeAsset: gas.asset,
      estimatedGasFeeUsd: Number(gas.gasUsd.toFixed(4)),
      estimatedTradingFeeNative: Number(tradingFeeNative.toFixed(8)),
      estimatedTradingFeeUsd: Number(tradingFeeUsd.toFixed(4)),
      estimatedNetProfitNative: Number(netProfitNative.toFixed(8)),
      estimatedNetProfitUsd: Number(netProfitUsd.toFixed(4)),
      buyLiquidityUsd: Math.round(low.liquidityUsd),
      sellLiquidityUsd: Math.round(high.liquidityUsd),
      buyPairUrl: low.url,
      sellPairUrl: high.url,
      discoveredAt: now,
      expiresAt: now + 15000,
      source: 'DexScreener + Raydium/Orca/On-Chain RPC',
    };
  }

  private async runScanCycle(): Promise<void> {
    if (this.isScanning) return;
    this.isScanning = true;
    const now = Date.now();

    try {
      // Refresh live USD prices first so native SOL-quoted Raydium/Orca pools calculate exact USD prices
      await this.refreshNativeUsdPrices();
      await Promise.all([
        this.refreshLiveGasFees(),
        this.refreshSolanaNativeDexPools(),
        this.refreshTrendingDiscovery(),
      ]);

      // Interleave curated EVM + Solana + important coin tokens evenly alongside search & GT discoveries
      const buckets: TokenTarget[][] = [
        BSC_TOKENS,
        ETHEREUM_TOKENS,
        POLYGON_TOKENS,
        SOLANA_TOKENS,
        [...this.searchDiscoveredAddresses].reverse(),
        [...this.gtDiscoveredAddresses].reverse(),
        this.solanaNativeDiscoveredAddresses.slice(0, 28),
        this.dynamicTrendingAddresses,
      ];
      const maxLen = Math.max(...buckets.map((b) => b.length));
      const targetDedup = new Map<string, TokenTarget>();
      for (let i = 0; i < maxLen; i++) {
        for (const bucket of buckets) {
          if (i < bucket.length) {
            const t = bucket[i];
            targetDedup.set(`${t.network}:${t.address.toLowerCase()}`, t);
          }
        }
      }
      const allTargets = [...targetDedup.values()];
      // Prioritize multi-DEX or unchecked tokens; skip confirmed 0/1-DEX non-curated tokens for 180s to keep every 5s batch dense with real cross-DEX candidates
      const prioritizedTargets = allTargets.filter((t) => {
        const key = `${t.network}:${t.address.toLowerCase()}`;
        if (TOKEN_LOOKUP.has(key)) return true;
        const q = this.tokenDexQuality.get(key);
        if (!q) return true;
        if (q.dexCount >= 2) return true;
        return now - q.lastCheckedAt >= 180_000;
      });
      const combinedTargets = (prioritizedTargets.length >= 24 ? prioritizedTargets : allTargets).slice(0, 180);

      // Batch 3 token addresses per DexScreener request (15 req = 45 tokens on boot; 12 req = 36 tokens every 5s = 432 tokens/min!)
      const dexAvailable = now >= this.dexScreenerBackoffUntil;
      const reqCount = this.snapshot.scanCycleCount === 0 ? 15 : 12;
      const tokensPerReq = 3;
      const batchSize = reqCount * tokensPerReq;
      const chunk: TokenTarget[] = [];
      if (dexAvailable && combinedTargets.length > 0) {
        const chunkKeys = new Set<string>();
        // Prioritize up to 12 brand-new unchecked discoveries per 5s cycle so new tokens surface immediately
        for (const t of combinedTargets) {
          if (chunk.length >= 12) break;
          const k = `${t.network}:${t.address.toLowerCase()}`;
          if (!this.tokenDexQuality.has(k) && !chunkKeys.has(k)) {
            chunkKeys.add(k);
            chunk.push(t);
          }
        }
        let guard = 0;
        while (chunk.length < Math.min(batchSize, combinedTargets.length) && guard < combinedTargets.length) {
          const candidate = combinedTargets[(this.scanCursor + guard) % combinedTargets.length];
          const k = `${candidate.network}:${candidate.address.toLowerCase()}`;
          if (!chunkKeys.has(k)) {
            chunkKeys.add(k);
            chunk.push(candidate);
          }
          guard++;
        }
        this.scanCursor = (this.scanCursor + Math.max(1, batchSize - 12)) % Math.max(1, combinedTargets.length);
      }

      const batchedUrls: Array<{ targets: TokenTarget[]; addrsCsv: string }> = [];
      for (let i = 0; i < chunk.length; i += tokensPerReq) {
        const pairGroup = chunk.slice(i, i + tokensPerReq);
        batchedUrls.push({
          targets: pairGroup,
          addrsCsv: pairGroup.map((t) => encodeURIComponent(t.address)).join(','),
        });
      }

      const [fetchedPairsList, btcOpps, freshJupPrices] = await Promise.all([
        dexAvailable
          ? Promise.all(
              batchedUrls.map((group) =>
                fetchJsonWithTimeout<{ pairs?: DexPairRaw[] }>(
                  `https://api.dexscreener.com/latest/dex/tokens/${group.addrsCsv}`,
                  undefined,
                  4000
                )
                  .then((res) => {
                    const pairs = res.pairs || [];
                    for (const t of group.targets) {
                      const tAddrLower = t.address.toLowerCase();
                      const key = `${t.network}:${tAddrLower}`;
                      const matched = pairs.filter(
                        (p) =>
                          normalizeChainId(p.chainId || '') === t.network &&
                          p.baseToken?.address?.toLowerCase() === tAddrLower
                      );
                      if (matched.length > 0 || !this.tokenPairsCache.has(key)) {
                        this.tokenPairsCache.set(key, {
                          fetchedAt: now,
                          pairs: matched,
                        });
                      }
                      const dexSet = new Set<string>();
                      for (const p of matched) {
                        const dn = formatDexName(t.network, p.dexId || '', p.labels);
                        if (dn && Number(p.liquidity?.usd || 0) >= 1000 && Number(p.volume?.h24 || 0) >= 200) {
                          dexSet.add(dn);
                        }
                      }
                      this.tokenDexQuality.set(key, {
                        dexCount: dexSet.size,
                        lastCheckedAt: now,
                      });
                    }
                    return pairs;
                  })
                  .catch((err) => {
                    if (err instanceof HttpStatusError && err.status === 429) {
                      this.dexScreenerBackoffUntil = Date.now() + 20000;
                    }
                    return [] as DexPairRaw[];
                  })
              )
            )
          : Promise.resolve([] as DexPairRaw[][]),
        this.scanBitcoinCrossChainVenues(now),
        this.fetchJupiterReferencePrices(),
      ]);

      // Persist Jupiter prices for 45 seconds so quotes cover SOL tokens across cycles
      for (const [addrLower, price] of freshJupPrices.entries()) {
        this.jupPricesCache.set(addrLower, { price, fetchedAt: now });
      }
      const jupPrices = new Map<string, number>();
      for (const [addrLower, entry] of this.jupPricesCache.entries()) {
        if (now - entry.fetchedAt <= 45_000) {
          jupPrices.set(addrLower, entry.price);
        } else {
          this.jupPricesCache.delete(addrLower);
        }
      }

      // Rolling 150-second cache (with 36 multi-DEX tokens refreshed every 5s -> full active corpus refreshes every ~25s!)
      const allPairsWithAge: Array<{ pair: DexPairRaw; fetchedAt: number }> = [];
      for (const [key, entry] of this.tokenPairsCache.entries()) {
        if (now - entry.fetchedAt <= 150_000) {
          for (const pair of entry.pairs) {
            allPairsWithAge.push({ pair, fetchedAt: entry.fetchedAt });
          }
        } else {
          this.tokenPairsCache.delete(key);
        }
      }
      if (allPairsWithAge.length === 0) {
        for (const pair of fetchedPairsList.flat()) {
          allPairsWithAge.push({ pair, fetchedAt: now });
        }
      }

      let totalPoolsEvaluated = 0;
      const grouped = new Map<string, Map<string, NormalizedPool>>();
      const groupFetchedAt = new Map<string, number>();

      // Seed with live Raydium v3 + Orca v2 pools
      for (const [gKey, nativeMap] of this.solanaNativePools.entries()) {
        const cloned = new Map<string, NormalizedPool>();
        let latestAt = 0;
        for (const [dexName, pool] of nativeMap.entries()) {
          cloned.set(dexName, pool);
          if (pool.updatedAt > latestAt) latestAt = pool.updatedAt;
          totalPoolsEvaluated++;
        }
        grouped.set(gKey, cloned);
        groupFetchedAt.set(gKey, latestAt || now);
      }

      // Layer all fresh DexScreener pools (strictly keyed by network + baseToken contract)
      for (const { pair, fetchedAt } of allPairsWithAge) {
        const net = normalizeChainId(pair.chainId || '');
        if (!net) continue;
        const dexName = formatDexName(net, pair.dexId || '', pair.labels);
        if (!dexName) continue;

        const priceUsd = Number(pair.priceUsd);
        const liquidityUsd = Number(pair.liquidity?.usd || 0);
        const volume24h = Number(pair.volume?.h24 || 0);
        const txns24h = Number(pair.txns?.h24?.buys || 0) + Number(pair.txns?.h24?.sells || 0);

        if (!Number.isFinite(priceUsd) || priceUsd <= 0) continue;
        if (liquidityUsd < 1000 || volume24h < 200 || txns24h < 2) continue;

        totalPoolsEvaluated++;
        const addrLower = pair.baseToken.address.toLowerCase();
        const groupKey = `${net}:${addrLower}`;
        if (!grouped.has(groupKey)) {
          grouped.set(groupKey, new Map());
        }
        const prevAt = groupFetchedAt.get(groupKey) || 0;
        if (fetchedAt > prevAt) groupFetchedAt.set(groupKey, fetchedAt);

        const dexMap = grouped.get(groupKey)!;
        const existing = dexMap.get(dexName);
        if (!existing || liquidityUsd > existing.liquidityUsd) {
          dexMap.set(dexName, {
            network: net,
            tokenAddress: pair.baseToken.address,
            symbol: pair.baseToken.symbol,
            name: pair.baseToken.name,
            quoteSymbol: pair.quoteToken.symbol,
            dexName,
            priceUsd,
            liquidityUsd,
            volume24h,
            url: pair.url,
          });
        }
      }

      // Layer Jupiter aggregator quotes for Solana tokens
      for (const [addrLower, jupPrice] of jupPrices.entries()) {
        const groupKey = `solana:${addrLower}`;
        const dexMap = grouped.get(groupKey);
        if (dexMap && dexMap.size > 0) {
          const sample = [...dexMap.values()][0];
          dexMap.set('Jupiter', {
            network: 'solana',
            tokenAddress: sample.tokenAddress,
            symbol: sample.symbol,
            name: sample.name,
            quoteSymbol: 'USDC',
            dexName: 'Jupiter',
            priceUsd: jupPrice,
            liquidityUsd: 250000,
            volume24h: 100000,
            url: `https://jup.ag/swap/USDC-${sample.tokenAddress}`,
          });
        }
      }

      const primaryOpps: ArbitrageOpportunity[] = [...btcOpps];
      const secondaryRoutes: ArbitrageOpportunity[] = [];

      for (const [groupKey, dexMap] of grouped.entries()) {
        const pools = [...dexMap.values()];
        if (pools.length < 2) continue;

        const oppTime = groupFetchedAt.get(groupKey) || now;
        pools.sort((a, b) => a.priceUsd - b.priceUsd);
        const low = pools[0];
        const high = pools[pools.length - 1];
        const bestOpp = this.buildOpportunity(groupKey, low, high, oppTime);
        if (bestOpp) {
          primaryOpps.push(bestOpp);
          for (let i = 0; i < pools.length; i++) {
            for (let j = pools.length - 1; j > i; j--) {
              if (i === 0 && j === pools.length - 1) continue;
              const alt = this.buildOpportunity(groupKey, pools[i], pools[j], oppTime);
              if (alt) secondaryRoutes.push(alt);
            }
          }
        }
      }

      // Keep all genuine primary routes + diversify across chains & DEX routes so BNB, Ethereum, Polygon, BTC, important coins & Solana all appear cleanly
      const dedupedMap = new Map<string, ArbitrageOpportunity>();
      const perTokenCount = new Map<string, number>();

      // Sort primary routes by spread descending, then ensure multi-chain balance before filling remaining slots
      primaryOpps.sort((a, b) => b.spreadPct - a.spreadPct);
      for (const opp of primaryOpps) {
        dedupedMap.set(opp.id, opp);
        const tKey = `${opp.network}:${opp.tokenAddress.toLowerCase()}`;
        perTokenCount.set(tKey, (perTokenCount.get(tKey) || 0) + 1);
      }

      secondaryRoutes.sort((a, b) => b.spreadPct - a.spreadPct);
      // Add secondary routes for non-Solana chains first if needed to diversify chain coverage
      for (const alt of secondaryRoutes) {
        if (alt.network === 'solana') continue;
        const tKey = `${alt.network}:${alt.tokenAddress.toLowerCase()}`;
        const countForToken = perTokenCount.get(tKey) || 0;
        if (!dedupedMap.has(alt.id) && countForToken < 3) {
          dedupedMap.set(alt.id, alt);
          perTokenCount.set(tKey, countForToken + 1);
        }
      }
      if (dedupedMap.size < 18) {
        for (const alt of secondaryRoutes) {
          const tKey = `${alt.network}:${alt.tokenAddress.toLowerCase()}`;
          const countForToken = perTokenCount.get(tKey) || 0;
          if (!dedupedMap.has(alt.id) && countForToken < 5) {
            dedupedMap.set(alt.id, alt);
            perTokenCount.set(tKey, countForToken + 1);
            if (dedupedMap.size >= 24) break;
          }
        }
      }

      // Guarantee non-Solana networks (BSC, Ethereum, Polygon, Bitcoin) & important coins are included alongside top fresh Solana spreads
      const allQualified = [...dedupedMap.values()];
      const selectedMap = new Map<string, ArbitrageOpportunity>();
      for (const net of ['bsc', 'ethereum', 'polygon', 'bitcoin'] as NetworkId[]) {
        const netOpps = allQualified
          .filter((o) => o.network === net)
          .sort((a, b) => b.spreadPct - a.spreadPct)
          .slice(0, 6);
        for (const o of netOpps) selectedMap.set(o.id, o);
      }
      const remaining = allQualified
        .filter((o) => !selectedMap.has(o.id))
        .sort((a, b) => {
          const aFresh = now - a.discoveredAt <= 6000 ? 1 : 0;
          const bFresh = now - b.discoveredAt <= 6000 ? 1 : 0;
          if (aFresh !== bFresh) return bFresh - aFresh;
          return b.spreadPct - a.spreadPct;
        });
      for (const o of remaining) {
        if (selectedMap.size >= 34) break;
        selectedMap.set(o.id, o);
      }

      const discoveredOpps = [...selectedMap.values()].sort((a, b) => {
        const aFresh = now - a.discoveredAt <= 6000 ? 1 : 0;
        const bFresh = now - b.discoveredAt <= 6000 ? 1 : 0;
        if (aFresh !== bFresh) return bFresh - aFresh;
        return b.spreadPct - a.spreadPct;
      });

      this.snapshot = {
        ...this.snapshot,
        opportunities: discoveredOpps,
        totalScannedTokens: combinedTargets.length + 1,
        totalPoolsEvaluated,
        qualifyingCount: discoveredOpps.length,
        lastScanAt: now,
        nextScanAt: now + 5000,
        scanCycleCount: this.snapshot.scanCycleCount + 1,
        degradedReason:
          allPairsWithAge.length === 0 && this.solanaNativePools.size === 0 && btcOpps.length === 0
            ? 'Live DEX feed temporarily rate-limited; retrying automatically.'
            : null,
      };
    } catch (err) {
      this.snapshot = {
        ...this.snapshot,
        lastScanAt: now,
        nextScanAt: now + 5000,
        degradedReason: err instanceof Error ? err.message : 'Scanner cycle error',
      };
    } finally {
      this.isScanning = false;
    }
  }

  public async refreshOpportunityLive(
    opportunityId: string,
    gasPriority: GasPriority = 'standard',
    minLiquidityUsd = 1500
  ): Promise<ArbitrageOpportunity | null> {
    const parts = opportunityId.split(':');
    const network = parts[0] as NetworkId;
    const tokenAddress = parts[1];
    const targetBuyDex = parts[2];
    const targetSellDex = parts[3];

    if (!network || !tokenAddress) return null;

    await Promise.all([this.refreshNativeUsdPrices(), this.refreshLiveGasFees()]);

    if (network === 'bitcoin' && tokenAddress === 'BTC.BTC') {
      const btcOpps = await this.scanBitcoinCrossChainVenues(Date.now());
      const match = btcOpps.find((o) => o.id === opportunityId) || btcOpps[0] || null;
      if (!match) return null;
      return this.applyGasMultiplier(match, gasPriority);
    }

    try {
      const res = await fetchJsonWithTimeout<{ pairs?: DexPairRaw[] }>(
        `https://api.dexscreener.com/latest/dex/tokens/${encodeURIComponent(tokenAddress)}`,
        undefined,
        4000
      );
      const pairs = res.pairs || [];
      this.tokenPairsCache.set(`${network}:${tokenAddress.toLowerCase()}`, {
        fetchedAt: Date.now(),
        pairs,
      });

      const matchingPools: NormalizedPool[] = pairs
        .filter((pair) => {
          const net = normalizeChainId(pair.chainId || '');
          if (net !== network) return false;
          if (pair.baseToken.address.toLowerCase() !== tokenAddress.toLowerCase()) return false;
          const liq = Number(pair.liquidity?.usd || 0);
          const price = Number(pair.priceUsd);
          return Number.isFinite(price) && price > 0 && liq >= minLiquidityUsd;
        })
        .map((pair): NormalizedPool | null => {
          const dexName = formatDexName(network, pair.dexId || '', pair.labels);
          if (!dexName) return null;
          return {
            network,
            tokenAddress,
            symbol: pair.baseToken.symbol,
            name: pair.baseToken.name,
            quoteSymbol: pair.quoteToken.symbol,
            dexName,
            priceUsd: Number(pair.priceUsd),
            liquidityUsd: Number(pair.liquidity?.usd || 0),
            volume24h: Number(pair.volume?.h24 || 0),
            url: pair.url,
          };
        })
        .filter((p): p is NormalizedPool => p !== null);

      if (network === 'solana' && (targetBuyDex === 'Jupiter' || targetSellDex === 'Jupiter')) {
        const jupMap = await this.fetchJupiterReferencePrices();
        const jupPrice = jupMap.get(tokenAddress.toLowerCase());
        if (jupPrice && matchingPools.length > 0) {
          matchingPools.push({
            network: 'solana',
            tokenAddress,
            dexName: 'Jupiter',
            priceUsd: jupPrice,
            liquidityUsd: 250000,
            volume24h: 100000,
            quoteSymbol: 'USDC',
            symbol: matchingPools[0].symbol,
            name: matchingPools[0].name,
            url: `https://jup.ag/swap/USDC-${tokenAddress}`,
          });
        }
      }

      const buyPool =
        matchingPools
          .filter((p) => p.dexName === targetBuyDex)
          .sort((a, b) => b.liquidityUsd - a.liquidityUsd)[0] ||
        matchingPools.sort((a, b) => a.priceUsd - b.priceUsd)[0];

      const sellPool =
        matchingPools
          .filter((p) => p.dexName === targetSellDex)
          .sort((a, b) => b.liquidityUsd - a.liquidityUsd)[0] ||
        matchingPools.sort((a, b) => b.priceUsd - a.priceUsd)[0];

      if (!buyPool || !sellPool || buyPool.dexName === sellPool.dexName) return null;

      const built = this.buildOpportunity(
        `${network}:${tokenAddress.toLowerCase()}`,
        buyPool,
        sellPool,
        Date.now()
      );
      if (!built) return null;
      return this.applyGasMultiplier({ ...built, source: 'Live Preflight Verification' }, gasPriority);
    } catch {
      const current = this.getSnapshot(gasPriority, minLiquidityUsd).opportunities.find(
        (o) => o.id === opportunityId
      );
      return current || null;
    }
  }

  private applyGasMultiplier(
    opp: ArbitrageOpportunity,
    gasPriority: GasPriority
  ): ArbitrageOpportunity {
    const multiplier = gasPriority === 'turbo' ? 1.65 : gasPriority === 'fast' ? 1.25 : 1.0;
    if (multiplier === 1.0) return opp;
    const gasNative = Number((opp.estimatedGasFeeNative * multiplier).toFixed(8));
    const gasUsd = Number((opp.estimatedGasFeeUsd * multiplier).toFixed(4));
    const grossUsd = opp.minCapitalUsd * (opp.spreadPct / 100);
    const netUsd = Number((grossUsd - gasUsd - opp.estimatedTradingFeeUsd).toFixed(4));
    const nativePrice = this.snapshot.nativeUsdPrices[opp.minCapitalAsset] || 1;
    const netNative = Number((netUsd / nativePrice).toFixed(8));
    return {
      ...opp,
      estimatedGasFeeNative: gasNative,
      estimatedGasFeeUsd: gasUsd,
      estimatedNetProfitUsd: netUsd,
      estimatedNetProfitNative: netNative,
    };
  }
}

export { getDexFeeRate };
export const arbitrageScanner = new LiveArbitrageScanner();
