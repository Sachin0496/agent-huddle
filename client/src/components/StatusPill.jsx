import { statusLabel } from '../utils/format.js';

export default function StatusPill({ status }) {
  return <span className={`pill pill-${status}`}>{statusLabel(status)}</span>;
}
