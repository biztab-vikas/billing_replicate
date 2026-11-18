import { useEffect, useMemo, useState } from 'react';
import type { Role } from '../../app/types';
import { getTransactionData } from '../../transactions/transactionData/registry';
import { iconGlyph } from '../../app/iconNames';

type Module = Role['modules'][number];
export type ActivityRecord = {
  id: string;
  name?: string;
  actor?: string;
  createdBy?: string;
  action?: string;
  summary?: string;
  detail?: string;
  details?: string;
  time?: string;
  createdAt?: string;
  tone?: string;
  eventType?: 'task_created' | 'status_changed' | 'progress_updated' | 'activity_logged' | 'review_updated' | 'comment_added' | 'blocker_reported';
  taskId?: string;
  taskName?: string;
  projectName?: string;
  oldValue?: string | number;
  newValue?: string | number;
  live?: boolean;
  roleCode?: string;
};

function eventLabel(item: ActivityRecord) {
  if (item.eventType) return ({ task_created: 'Task created', status_changed: 'Status changed', progress_updated: 'Progress updated', activity_logged: 'Activity logged', review_updated: 'Review updated', comment_added: 'Comment added', blocker_reported: 'Blocker reported' } as const)[item.eventType];
  const action = `${item.action ?? item.summary ?? ''}`.toLowerCase();
  if (action.includes('review')) return 'Review update';
  if (action.includes('progress')) return 'Progress update';
  if (action.includes('comment')) return 'Comment added';
  if (action.includes('created') || action.includes('added')) return 'Task update';
  return 'Activity update';
}

function relativeTime(value?: string, fallback?: string) {
  if (!value) return fallback ?? 'Time unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback ?? value;
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  if (hours < 168) return `${Math.floor(hours / 24)} ${Math.floor(hours / 24) === 1 ? 'day' : 'days'} ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function ActivityPage({ role, module, transactionCode, activities }: {
  role: Role;
  module?: Module;
  transactionCode: string;
  activities: ActivityRecord[];
}) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All activity');
  const [periodFilter, setPeriodFilter] = useState('Any time');
  const [, refreshClock] = useState(0);
  const transactionData = getTransactionData(role.role_code, module?.module_code ?? '', transactionCode)?.data;
  const sampleRows = (transactionData?.activities ?? []) as ActivityRecord[];

  useEffect(() => {
    const timer = window.setInterval(() => refreshClock(value => value + 1), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const rows = useMemo(() => {
    const merged = [...activities];
    for (const sample of sampleRows) if (!merged.some(item => item.id === sample.id)) merged.push(sample);
    return merged.sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime());
  }, [activities, sampleRows]);

  const filteredRows = useMemo(() => rows.filter(item => {
    const haystack = `${item.name ?? item.actor ?? item.createdBy ?? ''} ${item.action ?? item.summary ?? ''} ${item.detail ?? item.details ?? ''} ${item.taskId ?? ''} ${item.taskName ?? ''} ${item.projectName ?? ''} ${eventLabel(item)}`.toLowerCase();
    if (!haystack.includes(query.trim().toLowerCase())) return false;
    if (typeFilter !== 'All activity' && eventLabel(item) !== typeFilter) return false;
    if (periodFilter !== 'Any time' && item.createdAt) {
      const age = Date.now() - new Date(item.createdAt).getTime();
      const limit = periodFilter === 'Today' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
      if (age < 0 || age > limit) return false;
    }
    return true;
  }), [rows, query, typeFilter, periodFilter]);

  const weekRows = rows.filter(item => item.createdAt && Date.now() - new Date(item.createdAt).getTime() <= 7 * 24 * 60 * 60 * 1000);
  const contributors = new Set(rows.map(item => item.actor ?? item.name ?? item.createdBy).filter(Boolean)).size;
  const affectedTasks = new Set(rows.map(item => item.taskId ?? item.taskName ?? item.detail).filter(Boolean)).size;

  return <section className="panel activity-audit-panel">
    <div className="activity-audit-heading">
      <div><span className="activity-kicker">{role.role_name} workspace</span><h2>Task activity</h2><p>A timestamped record of task changes, reviews, and work updates.</p></div>
      <span className="activity-live"><i/>Live in this session</span>
    </div>

    <div className="activity-kpis" aria-label="Activity summary">
      <article><span>Updates in the last 7 days</span><b>{weekRows.length}</b><small>Task and activity events</small></article>
      <article><span>People involved</span><b>{contributors}</b><small>Contributors in this activity log</small></article>
      <article><span>Tasks touched</span><b>{affectedTasks}</b><small>Distinct tasks with recent history</small></article>
    </div>

    <div className="activity-audit-toolbar">
      <label className="table-search"><span>⌕</span><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search task, person, project, or event..." aria-label="Search task activity"/></label>
      <label className="activity-filter"><span>Event</span><select value={typeFilter} onChange={event => setTypeFilter(event.target.value)}><option>All activity</option><option>Task created</option><option>Status changed</option><option>Progress updated</option><option>Activity logged</option><option>Review updated</option><option>Comment added</option><option>Blocker reported</option><option>Task update</option></select></label>
      <label className="activity-filter"><span>Time period</span><select value={periodFilter} onChange={event => setPeriodFilter(event.target.value)}><option>Any time</option><option>Today</option><option>Last 7 days</option></select></label>
    </div>

    <div className="activity-feed-heading"><div><h3>Recent events</h3><p>{filteredRows.length} {filteredRows.length === 1 ? 'event' : 'events'} shown</p></div><span>Newest first</span></div>
    <div className="activity-audit-table-wrap"><table className="activity-audit-table"><thead><tr><th>EVENT</th><th>TASK / PROJECT</th><th>UPDATED BY</th><th>WHEN</th></tr></thead><tbody>
      {filteredRows.map((item, index) => <tr key={`${item.id}-${index}`}>
        <td><div className="audit-event-cell"><span className={`audit-event-icon ${item.tone ?? ['blue','violet','green','amber'][index % 4]}`}>{iconGlyph(item.eventType === 'status_changed' ? 'list-checks' : item.eventType === 'progress_updated' ? 'chart-column' : item.eventType === 'task_created' ? 'plus' : item.eventType === 'comment_added' ? 'message-plus' : 'clock-history')}</span><div><b>{eventLabel(item)}</b><small>{item.action ?? item.summary ?? item.detail ?? item.details ?? 'Task activity recorded'}</small></div></div></td>
        <td><div className="audit-task-cell"><b>{item.taskName ?? item.detail ?? item.details ?? 'Workspace activity'}</b><small>{[item.taskId, item.projectName].filter(Boolean).join(' · ') || 'No task reference'}</small>{item.oldValue !== undefined && item.newValue !== undefined && <small className="audit-change">{item.oldValue} <span>→</span> {item.newValue}</small>}</div></td>
        <td><span className="audit-actor"><i>{(item.actor ?? item.name ?? item.createdBy ?? 'IT').split(' ').map(part => part[0]).slice(0, 2).join('').toUpperCase()}</i>{item.actor ?? item.name ?? item.createdBy ?? 'Team member'}</span></td>
        <td><time dateTime={item.createdAt}>{relativeTime(item.createdAt, item.time)}</time></td>
      </tr>)}
      {filteredRows.length === 0 && <tr><td colSpan={4}><div className="task-empty"><b>No activity matches these filters.</b><span>Adjust your search or select a wider time period.</span></div></td></tr>}
    </tbody></table></div>
    <div className="activity-audit-footer"><span>Showing <b>{filteredRows.length}</b> of <b>{rows.length}</b> events</span><span>Task changes made in this session appear here immediately.</span></div>
  </section>;
}
