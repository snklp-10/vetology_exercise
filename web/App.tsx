import { useEffect, useState } from 'react';
import { fetchCases, type CaseList as CaseListData } from './api';
import { CaseList } from './CaseList';
import { SummaryButton } from './SummaryButton';

const CLINICS = ['clinic-a', 'clinic-b']; // stand-in for login

export function App() {
  const [clinic, setClinic] = useState(CLINICS[0]);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<CaseListData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true);
    setError(null);
    fetchCases(clinic, { status, page }, ctl.signal)
      .then((d) => { setData(d); setLoading(false); })
      .catch((e: Error) => {
        if (ctl.signal.aborted) return;
        setError(e.message || 'Could not load cases');
        setLoading(false);
      });
    return () => ctl.abort();
  }, [clinic, status, page, attempt]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 1000, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Case summaries</h1>
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
        <label>
          Clinic{' '}
          <select value={clinic} onChange={(e) => { setClinic(e.target.value); setPage(1); setData(null); }}>
            {CLINICS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>
          Status{' '}
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All</option>
            <option value="draft">Draft</option>
            <option value="final">Final</option>
          </select>
        </label>
      </div>

      {loading && <p role="status">Loading cases…</p>}
      {error && (
        <p role="alert">
          {error} <button onClick={() => setAttempt((a) => a + 1)}>Retry</button>
        </p>
      )}
      {!loading && !error && data && data.items.length === 0 && <p>No cases found.</p>}
      {!error && data && data.items.length > 0 && <CaseList items={data.items} renderAction={(c) => <SummaryButton key={`${clinic}:${c.id}`} clinicId={clinic} caseId={c.id} />} />}

      <nav style={{ marginTop: '1rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <button disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page} of {pages}</span>
        <button disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>Next</button>
      </nav>
    </main>
  );
}
