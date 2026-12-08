import type { CaseItem } from './api';

interface Props {
  items: CaseItem[];
  renderAction?: (c: CaseItem) => React.ReactNode;
}

export function CaseList({ items, renderAction }: Props) {
  return (
    <ul className="cases">
      {items.map((c) => (
        <li key={c.id} className="card">
          <div className="card-head">
            <strong className="patient">{c.patientName}</strong>
            <span className="species">{c.species}</span>
            <span className={`badge badge-${c.status}`}>{c.status}</span>
            <time className="date" dateTime={c.createdAt}>{c.createdAt.slice(0, 10)}</time>
          </div>
          <p className="findings">{c.findings}</p>
          <div className="card-summary">{renderAction?.(c)}</div>
        </li>
      ))}
    </ul>
  );
}
