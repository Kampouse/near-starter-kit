import type { NearWalletBase } from '@hot-labs/near-connect';
import { KvApiUrl, KvContract, KvLinksOwner, KvLinksPrefix } from '@/config';

export interface LinkRecord {
  key: string;
  url: string;
  title: string;
  added: string;
  blockTimestamp: number;
}

export interface LinkValue {
  url: string;
  title: string;
  added: string;
}

interface KvEntry {
  key: string;
  value: unknown;
  block_timestamp?: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const linkKey = (host: string) => `${KvLinksPrefix}${host}`;

export const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return '';
  }
};

/** Accepts `example.com`, `https://example.com/x`, `http://…`; returns the KV host + normalised url. */
export const parseLinkInput = (raw: string): { host: string; url: string } => {
  const trimmed = raw.trim();
  const withScheme = /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withScheme);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('http(s) only');
  }
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  if (!host.includes('.')) throw new Error("that doesn't look like a domain");
  return { host, url: parsed.toString() };
};

/**
 * Free REST read of `jemartel.near`'s own KV namespace: latest value per key under
 * the `links/` prefix. KV scopes writes by predecessor, so no one else can write it.
 */
export const fetchLinks = async (): Promise<LinkRecord[]> => {
  const entries: KvEntry[] = [];
  let pageToken: string | undefined;

  do {
    const body: Record<string, unknown> = { key_prefix: KvLinksPrefix, limit: 200 };
    if (pageToken) body.page_token = pageToken;
    const response = await fetch(`${KvApiUrl}/v0/latest/${KvContract}/${KvLinksOwner}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`KV API ${response.status} ${response.statusText}`);
    const page = (await response.json()) as { entries?: KvEntry[]; page_token?: string };
    entries.push(...(page.entries ?? []));
    pageToken = page.page_token;
  } while (pageToken && entries.length < 2000);

  return entries
    .filter((entry) => entry.value !== null && entry.value !== undefined)
    .map((entry) => {
      const value = isRecord(entry.value) ? entry.value : { url: String(entry.value) };
      return {
        key: entry.key,
        url: String(value.url ?? ''),
        title: String(value.title ?? ''),
        added: String(value.added ?? ''),
        blockTimestamp: Number(entry.block_timestamp ?? 0),
      };
    })
    .filter((link) => /^https?:\/\//.test(link.url))
    .sort((a, b) => b.blockTimestamp - a.blockTimestamp);
};

/** Write through the connected wallet: `{ "<key>": value }`, or `{ "<key>": null }` to remove. */
export const writeLink = async (
  wallet: NearWalletBase,
  key: string,
  value: LinkValue | null,
): Promise<void> => {
  // near-connect wallets expose signAndSendTransaction, not the kit's sendTransaction.
  await wallet.signAndSendTransaction({
    receiverId: KvContract,
    actions: [
      {
        type: 'FunctionCall',
        params: {
          methodName: '__fastdata_kv',
          args: { [key]: value },
          gas: '50000000000000',
          deposit: '0',
        },
      },
    ],
  });
};

/** The FastNEAR indexer lags ~10–30 s behind the chain, so poll until the write lands. */
export const pollUntil = async (
  predicate: (links: LinkRecord[]) => boolean,
  tries = 24,
  delayMs = 2500,
): Promise<boolean> => {
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const links = await fetchLinks();
    if (predicate(links)) return true;
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }
  return false;
};
