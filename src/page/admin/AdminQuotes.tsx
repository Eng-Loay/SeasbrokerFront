import { useEffect, useState } from 'react';
import { cargoApi, quoteApi } from '../../api';
import type { RequestedQuoteRecord } from '../../api/quote';
import { removeLocalPublicQuote } from '../../api/quoteStore';
import { formatApiError } from '../../utils/formatApiError';

function serviceFromNotes(info?: string): string {
  const match = info?.match(/^\[([^\]]+)\]/);
  return match?.[1] ?? 'Quote';
}

function isLocalOnly(quote: RequestedQuoteRecord): boolean {
  return quote.collectionId === 'local' || quote.id.startsWith('local-');
}

const AdminQuotes: React.FC = () => {
  const [quotes, setQuotes] = useState<RequestedQuoteRecord[]>([]);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(true);
  const [promotingId, setPromotingId] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError('');
    quoteApi
      .listRequestedQuotes()
      .then((items) => {
        setQuotes(items);
        if (items.some((q) => isLocalOnly(q))) {
          setInfo(
            'Showing requests saved from this browser. The API has no quote-list endpoint yet, so open admin on the same browser you used for the public form.',
          );
        } else {
          setInfo('');
        }
      })
      .catch((e: unknown) => setError(formatApiError(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const promote = async (quote: RequestedQuoteRecord) => {
    setPromotingId(quote.id);
    setError('');
    try {
      if (!isLocalOnly(quote)) {
        await cargoApi.promoteFromQuote({
          requestedQuoteId: quote.id,
          status: 'Open',
          priority: 3,
        });
      } else {
        // No server quote id — create a cargo listing directly from the request payload.
        await cargoApi.createCargoListing({
          customer: quote.email,
          cargoType: quote.cargoType,
          weight: quote.weight,
          dimensions: quote.dimensions || 'N/A',
          departurePort: quote.departurePort,
          departureTime: quote.departureTime,
          arrivalPort: quote.arrivalPort,
          arrivalTime: quote.arrivalTime,
          referenceNumber: `WEB-${quote.id.slice(0, 8).toUpperCase()}`,
          status: 'Open',
          priority: 3,
          additionalInfo: [
            quote.additionalInfo,
            `Contact: ${quote.fname} ${quote.lname}`,
            `Email: ${quote.email}`,
            `Phone: ${quote.phoneNumber}`,
          ]
            .filter(Boolean)
            .join(' | '),
        });
        removeLocalPublicQuote(quote.id);
      }

      alert('Request promoted to a cargo listing. Open Cargo Listings to see it.');
      load();
    } catch (e) {
      setError(formatApiError(e));
    } finally {
      setPromotingId(null);
    }
  };

  const dismiss = (id: string) => {
    removeLocalPublicQuote(id);
    load();
  };

  return (
    <>
      {error && (
        <div className="admin-alert-error">
          <i className="ri-error-warning-line" /> {error}
        </div>
      )}
      {info && !error && (
        <div className="admin-alert-error" style={{ background: '#eff6ff', borderColor: '#bfdbfe', color: '#1e3a8a' }}>
          <i className="ri-information-line" /> {info}
        </div>
      )}

      <div className="admin-action-bar">
        <button type="button" className="admin-btn-sm outline" onClick={load}>
          <i className="ri-refresh-line" /> Refresh
        </button>
        <span className="admin-result-text">
          Public forms (Cargo / Ship / Clearance / Contact) create requests here.
        </span>
      </div>

      {loading ? (
        <div className="admin-loading">
          <div className="admin-spinner" /> Loading quote requests…
        </div>
      ) : (
        <div className="admin-panel">
          <div className="admin-panel-header">
            <h2>Public Requests ({quotes.length})</h2>
          </div>
          <div className="admin-panel-body no-pad">
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Contact</th>
                    <th>Type</th>
                    <th>Route</th>
                    <th>Weight</th>
                    <th>Details</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {quotes.map((q) => (
                    <tr key={q.id}>
                      <td>
                        <span className="admin-badge">{serviceFromNotes(q.additionalInfo)}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500, color: 'var(--admin-navy)' }}>
                          {q.fname} {q.lname}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--admin-muted)' }}>
                          {q.email} · {q.phoneNumber}
                        </div>
                      </td>
                      <td>{q.cargoType}</td>
                      <td>
                        {q.departurePort} → {q.arrivalPort}
                      </td>
                      <td>{q.weight} kg</td>
                      <td style={{ maxWidth: 240, fontSize: '0.8rem', color: 'var(--admin-muted)' }}>
                        {q.additionalInfo || q.dimensions}
                      </td>
                      <td>
                        <div className="admin-actions-cell">
                          <button
                            type="button"
                            className="admin-btn-sm primary"
                            disabled={promotingId === q.id}
                            onClick={() => void promote(q)}
                          >
                            {promotingId === q.id ? 'Promoting…' : 'Promote to Cargo'}
                          </button>
                          {isLocalOnly(q) && (
                            <button
                              type="button"
                              className="admin-btn-sm danger"
                              onClick={() => dismiss(q.id)}
                            >
                              Dismiss
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {quotes.length === 0 && (
                <div className="admin-empty">
                  <i className="ri-file-list-3-line" /> No public requests yet
                  <p style={{ marginTop: '0.75rem', fontSize: '0.85rem' }}>
                    Submit a form on the public site (same browser), then refresh this page.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminQuotes;
