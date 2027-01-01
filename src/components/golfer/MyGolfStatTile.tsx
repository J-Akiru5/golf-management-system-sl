/**
 * One figure tile shared by the My Golf hub strip and the Performance Statistics screen.
 * The label is the term, the figure is the value, and any caveat sits beneath it. A tile whose
 * figure is missing or explained by its note is muted, never styled like a real number.
 */
export function StatTile({
  term,
  value,
  note,
  muted,
}: {
  term: string;
  value: string;
  note: string | null;
  muted?: boolean;
}) {
  return (
    <div className="mg-stat">
      <dt>{term}</dt>
      <dd className={(muted ?? note !== null) ? "is-empty" : undefined}>{value}</dd>
      {note && <dd className="mg-stat-note">{note}</dd>}
    </div>
  );
}
