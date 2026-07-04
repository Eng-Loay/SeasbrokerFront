import { adminList, adminRequest } from './adminClient';
import { api } from './client';
import type { PocketBaseRecord, QuoteRequest } from './types';
import {
  listLocalPublicQuotes,
  mergeQuoteLists,
  savePublicQuote,
} from './quoteStore';

export interface QuoteSubmitResponse {
  message: string;
  id?: string;
  requestedQuoteId?: string;
}

/** Public quote request record (PocketBase-style collection). */
export interface RequestedQuoteRecord extends PocketBaseRecord {
  cargoType: string;
  weight: number;
  departurePort: string;
  departureTime: string;
  arrivalPort: string;
  arrivalTime: string;
  dimensions: string;
  additionalInfo?: string;
  fname: string;
  lname: string;
  email: string;
  phoneNumber: string;
  status?: string;
}

const QUOTE_COLLECTIONS = [
  'requestedQuotes',
  'quoteRequests',
  'quotes',
  'RequestedQuotes',
] as const;

export async function submitQuote(data: QuoteRequest): Promise<QuoteSubmitResponse> {
  const response = await api<QuoteSubmitResponse>('/api/quote', {
    method: 'POST',
    body: data,
  });

  // Backend accepts quotes but does not expose a list API yet — keep a local copy for admin.
  savePublicQuote(data, response);

  return response;
}

async function listRemoteQuotes(): Promise<RequestedQuoteRecord[]> {
  let lastError: unknown;

  for (const collection of QUOTE_COLLECTIONS) {
    try {
      return await adminList<RequestedQuoteRecord>(collection, {
        page: 1,
        perPage: 100,
        sort: '-created',
      });
    } catch (error) {
      lastError = error;
    }
  }

  try {
    const data = await adminRequest<unknown>('/api/quotes');
    if (Array.isArray(data)) return data as RequestedQuoteRecord[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items)) {
      return (data as { items: RequestedQuoteRecord[] }).items;
    }
  } catch (error) {
    lastError = error;
  }

  if (lastError) {
    // Remote list is optional — local storage is the fallback.
    console.warn('Quote list API unavailable; using local public requests.', lastError);
  }
  return [];
}

/** List public quote requests for admin review / promote-to-cargo. */
export async function listRequestedQuotes(): Promise<RequestedQuoteRecord[]> {
  const remote = await listRemoteQuotes();
  const local = listLocalPublicQuotes();
  return mergeQuoteLists(remote, local);
}
