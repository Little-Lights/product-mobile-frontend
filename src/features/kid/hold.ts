export type HelpPick = 'self' | 'little' | 'together';

export type CoinHold = {
  id: string;
  help: HelpPick;
  created: boolean;
};

const holds = new Map<string, CoinHold>();

export function newId(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.randomUUID) return cryptoObj.randomUUID();
  const bytes = new Uint8Array(16);
  if (cryptoObj?.getRandomValues) cryptoObj.getRandomValues(bytes);
  else {
    for (let index = 0; index < 16; index += 1) bytes[index] = Math.floor(Math.random() * 256);
  }
  const sixth = bytes[6] ?? 0;
  const eighth = bytes[8] ?? 0;
  bytes[6] = (sixth & 0x0f) | 0x40;
  bytes[8] = (eighth & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function keyFor(itemId: number, date: string) {
  return `${itemId}:${date}`;
}

export function coinHold(itemId: number, date: string): CoinHold {
  const key = keyFor(itemId, date);
  const existing = holds.get(key);
  if (existing) return existing;
  const created: CoinHold = { id: newId(), help: 'self', created: false };
  holds.set(key, created);
  return created;
}

export function setCoinHelp(itemId: number, date: string, help: HelpPick) {
  const row = coinHold(itemId, date);
  if (!row.created) row.help = help;
}

export function markCoinCreated(itemId: number, date: string) {
  coinHold(itemId, date).created = true;
}

export function helpCode(help: HelpPick): 'SELF' | 'LITTLE' | 'TOGETHER' {
  if (help === 'self') return 'SELF';
  if (help === 'little') return 'LITTLE';
  return 'TOGETHER';
}

export function occurrenceHelp(help: HelpPick): 'HIMSELF' | 'LITTLE_HELP' | 'TOGETHER' {
  if (help === 'self') return 'HIMSELF';
  if (help === 'little') return 'LITTLE_HELP';
  return 'TOGETHER';
}

export function earns(coins: number, bonus: number, help: HelpPick) {
  return coins + (help === 'self' ? bonus : 0);
}
