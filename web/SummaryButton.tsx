import { useState } from 'react';
import { errorMessage, generateSummary, type Summary } from './api';

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; summary: Summary }
  | { kind: 'error'; message: string };

export function SummaryButton({ clinicId, caseId }: { clinicId: string; caseId: string }) {
  const [state, setState] = useState<State>({ kind: 'idle' });

  async function run() {
    setState({ kind: 'loading' });
    try {
      setState({ kind: 'done', summary: await generateSummary(clinicId, caseId) });
    } catch (e) {
      setState({ kind: 'error', message: errorMessage(e) });
    }
  }

  if (state.kind === 'loading') return <span role="status" className="muted">Generating…</span>;
  if (state.kind === 'done') {
    return (
      <div className="summary-panel">
        <p>{state.summary.summary}</p>
        <div className="summary-meta">
          {state.summary.followUpRecommended && <span className="badge badge-followup">Follow-up recommended</span>}
          {state.summary.cached && <small className="muted">(cached)</small>}
        </div>
      </div>
    );
  }
  return (
    <div>
      {state.kind === 'error' && (
        <div role="alert" className="error-panel">
          <span className="error-icon" aria-hidden="true">!</span>
          <span className="error-text">{state.message}</span>
        </div>
      )}
      <button className="btn btn-primary" onClick={run}>{state.kind === 'error' ? 'Retry' : 'Generate summary'}</button>
    </div>
  );
}
