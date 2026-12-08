import type { CaseItem } from './api';

interface Props {
  items: CaseItem[];
  renderAction?: (c: CaseItem) => React.ReactNode;
}

export function CaseList({ items, renderAction }: Props) {
  return (
    <table>
      <thead>
        <tr><th>Patient</th><th>Species</th><th>Status</th><th>Date</th><th>Findings</th><th>Summary</th></tr>
      </thead>
      <tbody>
        {items.map((c) => (
          <tr key={c.id}>
            <td>{c.patientName}</td>
            <td>{c.species}</td>
            <td>{c.status}</td>
            <td>{c.createdAt.slice(0, 10)}</td>
            <td>{c.findings}</td>
            <td>{renderAction?.(c)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
