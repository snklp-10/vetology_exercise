import { useEffect, useState } from 'react';
import { errorMessage, fetchCases, type CaseList as CaseListData } from './api';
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
      .catch((e: unknown) => {
        if (ctl.signal.aborted) return;
        setError(errorMessage(e));
        setLoading(false);
      });
    return () => ctl.abort();
  }, [clinic, status, page, attempt]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <header className="app-header">
        <div className="container header-inner">
          <h1>Case summaries</h1>
          <label className="field">
            <span>Clinic</span>
            <select value={clinic} onChange={(e) => { setClinic(e.target.value); setPage(1); setData(null); }}>
              {CLINICS.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
      </header>
      <main className="container">
        <div className="toolbar">
          <label className="field">
            <span>Status</span>
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="">All</option>
              <option value="draft">Draft</option>
              <option value="final">Final</option>
            </select>
          </label>
          <nav className="pager" aria-label="Pagination">
            <button className="btn" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button>
            <span className="pager-info">Page {page} of {pages}</span>
            <button className="btn" disabled={page >= pages || loading} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
        </div>

        {loading && <p role="status" className="muted">Loading cases…</p>}
        {error && (
          <div role="alert" className="error-panel">
            <span className="error-icon" aria-hidden="true">!</span>
            <span className="error-text">{error}</span>
            <button className="btn" onClick={() => setAttempt((a) => a + 1)}>Retry</button>
          </div>
        )}
        {!loading && !error && data && data.items.length === 0 && <p className="muted">No cases found.</p>}
        {!error && data && data.items.length > 0 && <CaseList items={data.items} renderAction={(c) => <SummaryButton key={`${clinic}:${c.id}`} clinicId={clinic} caseId={c.id} />} />}
      </main>
    </>
  );
}
