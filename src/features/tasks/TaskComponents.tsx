import { Fragment, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Task, TaskStatus } from './types';
import type { Project } from '../projects/types';
import { Field } from '../../components/ui/Field';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { loadTransactionSelections, optionsFromValues, type SelectionOption } from '../../services/transactionSelections';
import requestSample from '../../data/apiSamples/taskTracker/BDOC_Request.json';
import {
  buildTaskTrackerRequest,
  filterTaskRecords,
  taskStatusToApi,
  type ApiTaskPriority,
  type ApiTaskStatus,
  type TaskSortField,
  type TaskTrackerFilter,
  type TaskTrackerRequest,
} from './taskTrackerContract';

const taskStatusChoices: TaskStatus[] = ['Assigned', 'To do', 'In progress', 'In review', 'Done'];
const sortOptions: { label: string; value: TaskSortField }[] = [
  { label: 'Due date', value: 'Due_Date' },
  { label: 'Task name', value: 'Task_Name' },
  { label: 'Priority', value: 'Priority' },
  { label: 'Status', value: 'Task_Status' },
  { label: 'Progress', value: 'Progress_Percentage' },
  { label: 'Created date', value: 'Created_Date' },
];
const requestTemplate = requestSample as unknown as TaskTrackerRequest;

function displayDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

function statusClass(status: string) {
  return status.toLowerCase().replaceAll(' ', '-');
}

export function TaskPanel({ rows, query, setQuery, updateTask, roleCode, moduleCode, transactionCode }: {
  rows: Task[];
  query: string;
  setQuery: (value: string) => void;
  updateTask: (id: string, change: Partial<Task>) => void;
  roleCode: string;
  moduleCode: string;
  transactionCode: string;
}) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selectionOptions, setSelectionOptions] = useState<Record<string, SelectionOption[]>>({});
  const [status, setStatus] = useState<ApiTaskStatus | ''>('');
  const [priority, setPriority] = useState<ApiTaskPriority | ''>('');
  const [projectId, setProjectId] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [assignedBy, setAssignedBy] = useState('');
  const [taskType, setTaskType] = useState('');
  const [startDateFrom, setStartDateFrom] = useState('');
  const [startDateTo, setStartDateTo] = useState('');
  const [dueDateFrom, setDueDateFrom] = useState('');
  const [dueDateTo, setDueDateTo] = useState('');
  const [sortField, setSortField] = useState<TaskSortField>('Due_Date');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('ASC');
  const pageSize = Math.max(rows.length, 1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<TaskStatus>('In progress');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  const filter: TaskTrackerFilter = {
    taskId: rows.some(task => task.id.toLowerCase() === query.trim().toLowerCase()) ? query.trim() : undefined,
    taskName: query.trim() && !rows.some(task => task.id.toLowerCase() === query.trim().toLowerCase()) ? query.trim() : undefined,
    projectId: projectId || undefined,
    status: status || undefined,
    assignedTo: assignedTo || undefined,
    assignedBy: assignedBy || undefined,
    priority: priority || undefined,
    taskType: taskType || undefined,
    startDateFrom: startDateFrom || undefined,
    startDateTo: startDateTo || undefined,
    dueDateFrom: dueDateFrom || undefined,
    dueDateTo: dueDateTo || undefined,
  };
  const request = buildTaskTrackerRequest(filter, 1, pageSize, sortField, sortOrder, requestTemplate);
  const { items: visibleTasks, total } = filterTaskRecords(rows, request);
  const fallbackSelections = useMemo(() => ({
    Project_ID: [...new Map(rows.map(task => [task.projectId ?? task.project, { value: task.projectId ?? task.project, label: `${task.project} (${task.projectId ?? task.project})` }])).values()],
    Assigned_To: [...new Map(rows.filter(task => task.assignedTo).map(task => [task.assignedTo!, { value: task.assignedTo!, label: task.assignedToName ?? task.assignedTo! }])).values()],
    Assigned_By: optionsFromValues(rows.map(task => task.assignedBy)),
    Task_Status: optionsFromValues(rows.map(task => taskStatusToApi(task.status))),
    Priority: optionsFromValues(rows.map(task => task.priority.toUpperCase())),
    Task_Type: optionsFromValues(rows.map(task => task.taskType)),
  }), [rows]);
  useEffect(() => {
    const controller = new AbortController();
    const context = { roleCode, moduleCode, transactionCode };
    void Promise.all(Object.entries(fallbackSelections).map(async ([field, fallback]) => [field, await loadTransactionSelections(context, field, fallback, controller.signal)] as const))
      .then(entries => setSelectionOptions(Object.fromEntries(entries)))
      .catch(error => { if (!(error instanceof DOMException && error.name === 'AbortError')) setSelectionOptions(fallbackSelections); });
    return () => controller.abort();
  }, [fallbackSelections, roleCode, moduleCode, transactionCode]);
  const allVisibleSelected = visibleTasks.length > 0 && visibleTasks.every(task => selectedIds.includes(task.id));
  const hasFilters = Boolean(query || status || priority || projectId || assignedTo || assignedBy || taskType || startDateFrom || startDateTo || dueDateFrom || dueDateTo);
  const canEdit = roleCode === 'CON' || roleCode === 'OWN';

  useEffect(() => {
    setSelectedIds([]);
  }, [query, status, priority, projectId, assignedTo, taskType, startDateFrom, startDateTo, dueDateFrom, dueDateTo]);

  function clearFilters() {
    setQuery('');
    setStatus(''); setPriority(''); setProjectId(''); setAssignedTo(''); setAssignedBy(''); setTaskType('');
    setStartDateFrom(''); setStartDateTo(''); setDueDateFrom(''); setDueDateTo('');
    setSelectedIds([]);
  }

  function toggleTask(id: string) {
    setSelectedIds(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
  }

  function toggleVisibleTasks() {
    setSelectedIds(current => allVisibleSelected
      ? current.filter(id => !visibleTasks.some(task => task.id === id))
      : [...new Set([...current, ...visibleTasks.map(task => task.id)])]);
  }

  function applyBulkStatus() {
    selectedIds.forEach(id => updateTask(id, { status: bulkStatus, ...(bulkStatus === 'Done' ? { progress: 100 } : {}) }));
    setSelectedIds([]);
  }

  return <section className="panel table-panel task-panel">
    <div className="panel-heading task-heading"><div><h2>Task tracker</h2><p>Search, filter, sort, and update tasks from your workspace.</p></div><div className="task-heading-meta"><span className="task-live-indicator"><i/>Live in this session</span><span className="task-total-chip">{total} {total === 1 ? 'task' : 'tasks'}</span></div></div>
    <div className="table-toolbar task-search-toolbar">
      <label className="table-search"><span>⌕</span><input placeholder="Search task names or IDs..." value={query} onChange={event => setQuery(event.target.value)} aria-label="Search tasks"/></label>
      <button type="button" className="filter-btn" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(open => !open)}>⌘ <span>Filters{hasFilters ? ' · active' : ''}</span><b>{filtersOpen ? '⌃' : '⌄'}</b></button>
    </div>
    {filtersOpen && <><div className="task-filter-toolbar">
      <label className="small-filter task-select"><span>Status</span><select value={status} onChange={event => setStatus(event.target.value as ApiTaskStatus | '')}><option value="">All statuses</option>{(selectionOptions.Task_Status ?? fallbackSelections.Task_Status).map(option => <option key={option.value} value={option.value}>{option.label.replaceAll('_', ' ').toLowerCase().replace(/^./, char => char.toUpperCase())}</option>)}</select></label>
      <label className="small-filter task-select"><span>Priority</span><select value={priority} onChange={event => setPriority(event.target.value as ApiTaskPriority | '')}><option value="">All priorities</option>{(selectionOptions.Priority ?? fallbackSelections.Priority).map(option => <option key={option.value} value={option.value}>{option.label.toLowerCase().replace(/^./, char => char.toUpperCase())}</option>)}</select></label>
      <label className="small-filter task-select"><span>Sort by</span><select value={sortField} onChange={event => setSortField(event.target.value as TaskSortField)}>{sortOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <button type="button" className="small-filter task-sort-order" onClick={() => setSortOrder(value => value === 'ASC' ? 'DESC' : 'ASC')} aria-label={`Sort ${sortOrder === 'ASC' ? 'descending' : 'ascending'}`}>{sortOrder === 'ASC' ? '↑ Ascending' : '↓ Descending'}</button>
    </div>
    <div className="task-filter-grid" aria-label="Additional task filters">
      <SearchableSelect label="Project ID / name" value={projectId} options={selectionOptions.Project_ID ?? fallbackSelections.Project_ID} placeholder="Search projects" onChange={setProjectId}/>
      <SearchableSelect label="Assignee" value={assignedTo} options={selectionOptions.Assigned_To ?? fallbackSelections.Assigned_To} placeholder="Search people" onChange={setAssignedTo}/>
      <label className="task-filter"><span>Assigned by / owner</span><select value={assignedBy} onChange={event => setAssignedBy(event.target.value)}><option value="">All owners</option>{(selectionOptions.Assigned_By ?? fallbackSelections.Assigned_By).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <label className="task-filter"><span>Task type</span><select value={taskType} onChange={event => setTaskType(event.target.value)}><option value="">All types</option>{(selectionOptions.Task_Type ?? fallbackSelections.Task_Type).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
      <label className="task-filter"><span>Start date from</span><input type="date" value={startDateFrom} onChange={event => setStartDateFrom(event.target.value)}/></label>
      <label className="task-filter"><span>Start date to</span><input type="date" value={startDateTo} onChange={event => setStartDateTo(event.target.value)}/></label>
      <label className="task-filter"><span>Due date from</span><input type="date" value={dueDateFrom} onChange={event => setDueDateFrom(event.target.value)}/></label>
      <label className="task-filter"><span>Due date to</span><input type="date" value={dueDateTo} onChange={event => setDueDateTo(event.target.value)}/></label>
      <div className="task-filter-actions"><small>BDOC request · {total} matching tasks</small><span>{hasFilters && <button type="button" onClick={clearFilters}>Clear filters</button>}<button type="button" className="table-primary" onClick={() => setFiltersOpen(false)}>Apply filters</button></span></div>
    </div>
    </>}
    {selectedIds.length > 0 && <div className="task-bulk-bar"><span><b>{selectedIds.length}</b> selected</span><label>Set status<select value={bulkStatus} onChange={event => setBulkStatus(event.target.value as TaskStatus)}>{taskStatusChoices.map(value => <option key={value}>{value}</option>)}</select></label><button type="button" className="table-primary" onClick={applyBulkStatus}>Update selected</button><button type="button" className="task-clear-selection" onClick={() => setSelectedIds([])}>Cancel</button></div>}
    <div className="table-scroll"><table><thead><tr><th><input type="checkbox" aria-label="Select visible tasks" checked={allVisibleSelected} onChange={toggleVisibleTasks}/></th><th>TASK</th><th>PROJECT</th><th>ASSIGNEE</th><th>DUE DATE</th><th>PRIORITY</th><th>PROGRESS</th><th>STATUS</th></tr></thead><tbody>
      {visibleTasks.map(task => <Fragment key={task.id}>
        <tr key={task.id}>
          <td><input type="checkbox" aria-label={`Select ${task.title}`} checked={selectedIds.includes(task.id)} onChange={() => toggleTask(task.id)}/></td>
          <td><div className="task-title-cell"><button type="button" className="task-title-button" aria-expanded={expandedTaskId === task.id} onClick={() => setExpandedTaskId(current => current === task.id ? null : task.id)}><b>{task.title}</b><small>{task.id}{task.taskType ? ` · ${task.taskType}` : ''}</small></button></div></td>
          <td>{task.project}</td>
          <td><span className="task-assignee"><i>{task.initials}</i>{task.assignedToName ?? 'Unassigned'}</span></td>
          <td>{displayDate(task.due)}</td>
          <td><span className={`priority ${task.priority.toLowerCase()}`}><i/>{task.priority}</span></td>
          <td><div className="table-progress"><span><i style={{ width: `${task.progress}%` }}/></span><small>{task.progress}%</small></div>{canEdit && <input className="progress-range" aria-label={`Update progress for ${task.title}`} type="range" min="0" max="100" step="5" value={task.progress} onChange={event => updateTask(task.id, { progress: Number(event.target.value) })}/>}</td>
          <td>{canEdit ? <select aria-label={`Update status for ${task.title}`} className={`status-select ${statusClass(task.status)}`} value={task.status} onChange={event => updateTask(task.id, { status: event.target.value as TaskStatus, progress: event.target.value === 'Done' ? 100 : task.progress })}>{taskStatusChoices.map(value => <option key={value}>{value}</option>)}</select> : <span className={`status-pill ${statusClass(task.status)}`}>{task.status}</span>}</td>
        </tr>
        {expandedTaskId === task.id && <tr className="task-details-row" key={`${task.id}-details`}><td colSpan={8}><div className="task-details"><p>{task.description || 'No task description provided.'}</p><div><span><small>Start date</small><b>{task.startDate ? displayDate(task.startDate) : '—'}</b></span><span><small>Assigned by</small><b>{task.assignedBy || '—'}</b></span><span><small>Estimated</small><b>{task.estimatedHours ?? '—'}{task.estimatedHours ? ' h' : ''}</b></span><span><small>Logged</small><b>{task.actualHours ?? '—'}{task.actualHours !== undefined ? ' h' : ''}</b></span><span><small>Last updated</small><b>{task.updatedDate ? new Date(task.updatedDate).toLocaleString() : '—'}</b></span></div></div></td></tr>}
      </Fragment>)}
      {visibleTasks.length === 0 && <tr><td className="task-empty" colSpan={8}><b>No tasks match these filters.</b><span>Try changing your search or clear the filters.</span>{hasFilters && <button type="button" onClick={clearFilters}>Clear filters</button>}</td></tr>}
    </tbody></table></div>
    <div className="task-list-summary">Showing all <b>{total}</b> matching {total === 1 ? 'task' : 'tasks'}</div>
  </section>;
}

export function CreateTaskPage({ projects, formData, onCancel, onSubmit }: { projects: Project[]; formData?: { priorities?: string[]; defaultPriority?: string }; onCancel: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <form className="create-project-page" onSubmit={onSubmit}>
    <section className="panel create-project-section">
      <div className="create-section-heading"><div><span className="section-step">TASK SETUP</span><h2>Task details</h2><p>Add the work item, connect it to a project, and set its due date and priority.</p></div></div>
      <div className="create-project-fields">
        <Field label="Task name" name="name" placeholder="What needs to get done?" required/>
        <label className="field-label">Project<select name="project" required defaultValue={projects[0]?.name ?? ''}>{projects.map(project => <option key={project.code}>{project.name}</option>)}</select></label>
        <Field label="Due date" name="due" type="date" required/>
        <label className="field-label">Priority<select name="priority" defaultValue={formData?.defaultPriority ?? 'Medium'}>{(formData?.priorities ?? ['High', 'Medium', 'Low']).map(value => <option key={value}>{value}</option>)}</select></label>
      </div>
      <div className="create-project-actions"><span><i/> Required fields</span><div><button type="button" className="secondary-btn" onClick={onCancel}>Cancel</button><button type="submit" className="primary-btn">＋ Create task <span>→</span></button></div></div>
    </section>
  </form>;
}
