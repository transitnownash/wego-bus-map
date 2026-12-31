export const STATUS_BADGES = {
  on_time: { label: 'On time', className: 'perf-on_time' },
  early: { label: 'Early', className: 'perf-early' },
  late: { label: 'Late', className: 'perf-late' },
  not_departed: { label: 'Not departed', className: 'text-bg-light border' },
  canceled: { label: 'Canceled', className: 'bg-danger text-white' },
  no_data: { label: 'No data', className: 'bg-secondary text-white' },
};

export const IN_SERVICE = ['early', 'on_time', 'late'];

const STATUS_LABELS = { early: 'early', on_time: 'on time', late: 'late' };

export function countStatuses(trips) {
  return Object.fromEntries(IN_SERVICE.map((status) => [status, trips.filter((t) => t.status === status).length]));
}

export function describeCounts(counts) {
  return IN_SERVICE.map((status) => `${counts[status]} ${STATUS_LABELS[status]}`).join(' · ');
}

// Matches the window performance.json uses: no more than 1 min early or 5 min late.
export function getDelayStatus(seconds) {
  if (seconds < -60) return 'early';
  if (seconds > 300) return 'late';
  return 'on_time';
}
