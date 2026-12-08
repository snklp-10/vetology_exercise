import { useState } from 'react';
import { generateSummary, type Summary } from './api';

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
      setState({ kind: 'error', message: (e as Error).message || 'Could not generate summary' });
    }
  }

  if (state.kind === 'loading') return <span role="status">Generating…</span>;
  if (state.kind === 'done') {
    return (
      <div>
        <p style={{ margin: 0 }}>{state.summary.summary}</p>
        {state.summary.followUpRecommended && <strong>Follow-up recommended</strong>}
        {state.summary.cached && <small> (cached)</small>}
      </div>
    );
  }
  return (
    <div>
      {state.kind === 'error' && <p role="alert" style={{ margin: 0 }}>{state.message}</p>}
      <button onClick={run}>{state.kind === 'error' ? 'Retry' : 'Generate summary'}</button>
    </div>
  );
}
