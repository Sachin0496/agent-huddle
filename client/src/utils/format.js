export const TASK_STATUSES = ['open', 'in_progress', 'blocked', 'done'];
export const AGENT_STATUSES = ['idle', 'working', 'blocked', 'offline'];

export const statusLabel = (status) => status.replace('_', ' ');

export function timeAgo(date) {
  const seconds = Math.round((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
