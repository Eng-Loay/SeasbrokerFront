import type { QuoteRequest } from './types';
import type { QuoteSubmitResponse, RequestedQuoteRecord } from './quote';

const STORAGE_KEY = 'seasbroker_public_quotes';

function readAll(): RequestedQuoteRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RequestedQuoteRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(items: RequestedQuoteRecord[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

/** Persist a public quote so admin can review it even if the API has no list endpoint. */
export function savePublicQuote(
  data: QuoteRequest,
  response?: QuoteSubmitResponse,
): RequestedQuoteRecord {
  const now = new Date().toISOString();
  const id =
    response?.id ||
    response?.requestedQuoteId ||
    (typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `local-${Date.now()}`);

  const record: RequestedQuoteRecord = {
    id,
    collectionId: 'local',
    collectionName: 'requestedQuotes',
    created: now,
    updated: now,
    cargoType: data.cargoType,
    weight: data.weight,
    departurePort: data.departurePort,
    departureTime: data.departureTime,
    arrivalPort: data.arrivalPort,
    arrivalTime: data.arrivalTime,
    dimensions: data.dimensions,
    additionalInfo: data.additionalInfo,
    fname: data.fname,
    lname: data.lname,
    email: data.email,
    phoneNumber: data.phoneNumber,
    status: 'New',
  };

  const items = readAll().filter((q) => q.id !== record.id);
  items.unshift(record);
  writeAll(items.slice(0, 200));
  return record;
}

export function listLocalPublicQuotes(): RequestedQuoteRecord[] {
  return readAll();
}

export function removeLocalPublicQuote(id: string): void {
  writeAll(readAll().filter((q) => q.id !== id));
}

export function mergeQuoteLists(
  remote: RequestedQuoteRecord[],
  local: RequestedQuoteRecord[],
): RequestedQuoteRecord[] {
  const byId = new Map<string, RequestedQuoteRecord>();
  for (const item of [...local, ...remote]) {
    byId.set(item.id, item);
  }
  return [...byId.values()].sort((a, b) => {
    const aTime = Date.parse(a.created || '') || 0;
    const bTime = Date.parse(b.created || '') || 0;
    return bTime - aTime;
  });
}
