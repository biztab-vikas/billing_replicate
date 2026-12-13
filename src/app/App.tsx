import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Role, Profile, Page, ModalKind } from './types';
import { ProjectsPanel, CreateProjectPage } from '../features/projects/ProjectComponents';
import { TaskPanel, CreateTaskPage } from '../features/tasks/TaskComponents';
import { ModulePanel } from '../features/workspace/ModulePanel';
import { resolveTransaction } from '../transactions/transactionRouter';
import { WorkspaceModal } from '../components/modals/WorkspaceModal';
import { initials } from './helpers';
import { Header } from '../components/layout/Header';
import { Sidebar } from '../components/layout/Sidebar';
import { LoginPage } from '../features/auth/LoginPage';
import { RoleDashboard } from '../features/dashboard/RoleDashboard';
import { ModuleTransactionDashboard } from '../features/workspace/ModuleTransactionDashboard';
import config from '../data/transactionData/iTaskDashboard_v1.json';
import { projects as seedProjects, tasks as seedTasks } from '../data/initialData';
import type { Task } from '../features/tasks/types';
import type { Project } from '../features/projects/types';
import { projectService } from '../services/resources/projects';
import { taskService } from '../services/resources/tasks';
import { activityService } from '../services/resources/activity';
import { submissionService } from '../services/resources/submissions';
import { reviewService } from '../services/resources/reviews';
import { createProjectFromForm } from '../transactions/projects/createProject';
import { createTaskFromForm } from '../transactions/tasks/createTask';
import { profileFromForm } from '../transactions/profile/updateProfile';
import { activityFromForm } from '../transactions/activity/logActivity';
import type { ActivityRecord } from '../features/activity/ActivityPage';
import { submissionFromForm } from '../transactions/submissions/submitForReview';
import { reviewFromForm } from '../transactions/reviews/saveReview';
import { getTransactionData } from '../transactions/transactionData/registry';
import { loginWithEmail } from '../services/auth';

const dashboardConfig = (config as { iTaskDashboard: { UserName: string; UserEmail: string; UserRoles: Role[] } }).iTaskDashboard;
const roles = dashboardConfig.UserRoles;
type AuthSession = { email: string; roleCodes: string[]; activeRoleCode: string };
function readAuthSession(): AuthSession | null {
  try {
    const stored = JSON.parse(sessionStorage.getItem('itask-auth') ?? 'null') as Partial<AuthSession> | null;
    if (!stored || typeof stored.email !== 'string' || !Array.isArray(stored.roleCodes) || typeof stored.activeRoleCode !== 'string') return null;
    const roleCodes = stored.roleCodes.filter((code): code is string => typeof code === 'string' && roles.some(role => role.role_code === code));
    if (!roleCodes.includes(stored.activeRoleCode) || roleCodes.length === 0) return null;
    return { email: stored.email, roleCodes, activeRoleCode: stored.activeRoleCode };
  } catch {
    return null;
  }
}
function mergeActivityEntries(current: ActivityRecord[], incoming: unknown[], roleCode: string) {
  const liveEntries = current.filter(item => item.live && item.roleCode === roleCode);
  const sampleEntries = incoming as ActivityRecord[];
  return [...liveEntries, ...sampleEntries.filter(item => !liveEntries.some(live => live.id === item.id))];
}
function readProfile(email = dashboardConfig.UserEmail): Profile {
  const fullName = email.toLowerCase() === dashboardConfig.UserEmail.toLowerCase()
    ? dashboardConfig.UserName
    : email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, character => character.toUpperCase());
  const defaults: Profile = { fullName, email, jobTitle: '', phone: '', location: '', timezone: 'Asia/Kolkata', about: '' };
  try {
    const saved = JSON.parse(localStorage.getItem('itask-profile') ?? '{}') as Partial<Profile>;
    return saved.email?.toLowerCase() === email.toLowerCase() ? { ...defaults, ...saved, email } : defaults;
  } catch {
    return defaults;
  }
}
function assistantReply(message: string, roleName: string, taskRecords: Task[]) {
  const prompt = message.toLowerCase();
  const today = new Date().toISOString().slice(0, 10);
  const openTasks = taskRecords.filter(task => task.status !== 'Done');
  const overdueTasks = openTasks.filter(task => task.due < today);
  const reviewTasks = taskRecords.filter(task => task.status === 'In review');
  const doneTasks = taskRecords.filter(task => task.status === 'Done');
  if (prompt.includes('overdue') || prompt.includes('late')) return overdueTasks.length ? `There ${overdueTasks.length === 1 ? 'is' : 'are'} ${overdueTasks.length} overdue ${overdueTasks.length === 1 ? 'task' : 'tasks'}: ${overdueTasks.slice(0, 4).map(task => `${task.title} (${task.id}, due ${task.due})`).join('; ')}.` : 'There are no overdue open tasks in the current task list.';
  if (prompt.includes('activity') || prompt.includes('progress') || prompt.includes('status') || prompt.includes('task')) return `Task activity for the ${roleName.toLowerCase()} workspace: ${taskRecords.length} total tasks, ${openTasks.length} open, ${reviewTasks.length} awaiting review, and ${doneTasks.length} completed. ${reviewTasks.length ? `Currently in review: ${reviewTasks.slice(0, 3).map(task => task.title).join(', ')}.` : 'No tasks are currently waiting for review.'}`;
  if (prompt.includes('focus')) return `As a ${roleName.toLowerCase()}, there are ${openTasks.length} open tasks and ${overdueTasks.length} overdue. Start with ${overdueTasks[0]?.title ?? openTasks[0]?.title ?? 'the next task in your list'}.`;
  if (prompt.includes('project')) return 'Your dashboard has a project progress snapshot, and the Projects folder opens the full tracker with status and progress details.';
  if (prompt.includes('review') || prompt.includes('submission')) return 'Open Review Queue to see items waiting for a decision, or My Submissions to follow submitted work.';
  if (prompt.includes('report')) return 'Open Reports from your workspace folders for progress summaries and delivery trends.';
  return `I can help you find things in your ${roleName.toLowerCase()} workspace. Try asking about tasks, projects, reviews, or reports, or open the matching folder from the navigation.`;
}
export default function App() {
  const [auth, setAuth] = useState<AuthSession | null>(readAuthSession);
  const [initialLoading, setInitialLoading] = useState(true);
  const loaderTimer = useRef<number | null>(null);
  useEffect(() => {
    loaderTimer.current = window.setTimeout(() => setInitialLoading(false), 1700);
    return () => { if (loaderTimer.current !== null) window.clearTimeout(loaderTimer.current); };
  }, []);
  const [roleCode, setRoleCode] = useState(() => readAuthSession()?.activeRoleCode ?? 'CON');
  const role = roles.find(x => x.role_code === roleCode) ?? roles[0];
  const [profile, setProfile] = useState<Profile>(() => readProfile(readAuthSession()?.email));
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantDraft, setAssistantDraft] = useState('');
  const [assistantMessages, setAssistantMessages] = useState<{ from: 'assistant' | 'you'; text: string }[]>(() => [{ from: 'assistant', text: `Hey ${readProfile(auth?.email).fullName.split(' ')[0]}, how can I help you today?` }]);
  const [page, setPage] = useState<Page>('Dashboard');
  const [selectedAction, setSelectedAction] = useState<Role['modules'][number]['transactions'][number] | null>(null);
  const [activeModuleCode, setActiveModuleCode] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [projects, setProjects] = useState(seedProjects); const [tasks, setTasks] = useState(seedTasks);
  const [activityEntries, setActivityEntries] = useState<ActivityRecord[]>((getTransactionData('CON', 'DA', 'VDA')?.data.activities ?? []) as ActivityRecord[]);
  const [query, setQuery] = useState(''); const [statusFilter, setStatusFilter] = useState('All status'); const [ownerFilter, setOwnerFilter] = useState('');
  const [modal, setModal] = useState<ModalKind>(null);
  const [notice, setNotice] = useState('');
  const defaultNotificationModule = role.modules.find(module => module.module_code === 'NTF');
  const defaultNotificationCode = defaultNotificationModule?.transactions[0]?.transaction_code ?? 'VN';
  const [notifications, setNotifications] = useState(() => getTransactionData(roleCode, defaultNotificationModule?.module_code ?? 'NTF', defaultNotificationCode)?.data.notifications ?? []);
  const [submitted, setSubmitted] = useState(false);
  const modules = role.modules;
  useEffect(() => {
    const syncFromLocation = () => {
      if (!auth) {
        if (window.location.pathname !== '/') window.history.replaceState({}, '', '/');
        setActiveModuleCode(null);
        setSelectedAction(null);
        setPage('Dashboard');
        return;
      }
      const parts = window.location.pathname.split('/').filter(Boolean);
      if (parts[0] === 'transactions' && parts.length === 4) {
        const [, routeRole, moduleCode, transactionCode] = parts;
        const routeRoleData = roles.find(item => item.role_code === routeRole);
        const routeModule = routeRoleData?.modules.find(item => item.module_code === moduleCode);
        const transaction = routeModule?.transactions.find(item => item.transaction_code === transactionCode);
        if (routeRoleData && auth.roleCodes.includes(routeRole) && routeModule && transaction) {
          const transactionData = getTransactionData(routeRoleData.role_code, routeModule.module_code, transaction.transaction_code)?.data;
          if (transactionData?.projects) setProjects(transactionData.projects as Project[]);
          if (transactionData?.tasks) setTasks(transactionData.tasks as Task[]);
          if (transactionData?.notifications) setNotifications(transactionData.notifications);
          if (transactionData?.activities) setActivityEntries(current => mergeActivityEntries(current, transactionData.activities ?? [], routeRoleData.role_code));
          setRoleCode(routeRoleData.role_code);
          setActiveModuleCode(routeModule.module_code);
          setSelectedAction(transaction);
          setPage(resolveTransaction(routeModule, transaction, routeRoleData.role_code).page);
          return;
        }
      }
      if (parts[0] === 'modules' && parts.length === 3) {
        const [, routeRole, moduleCode] = parts;
        const routeRoleData = roles.find(item => item.role_code === routeRole);
        const routeModule = routeRoleData?.modules.find(item => item.module_code === moduleCode);
        if (routeRoleData && auth.roleCodes.includes(routeRole) && routeModule) {
          setRoleCode(routeRoleData.role_code);
          setActiveModuleCode(routeModule.module_code);
          setSelectedAction(null);
          setPage('Module Dashboard');
          return;
        }
      }
      setActiveModuleCode(null);
      setSelectedAction(null);
      setPage('Dashboard');
      if (window.location.pathname !== '/dashboard') window.history.replaceState({}, '', '/dashboard');
    };
    syncFromLocation();
    window.addEventListener('popstate', syncFromLocation);
    return () => window.removeEventListener('popstate', syncFromLocation);
  }, [auth]);
  const visibleModules = activeModuleCode ? modules.filter(module => module.module_code === activeModuleCode) : modules;
  const inModule = page !== 'Dashboard';
  const filteredProjects = projects.filter(p => `${p.code} ${p.name} ${p.client} ${p.status}`.toLowerCase().includes(query.toLowerCase()) && (statusFilter === 'All status' || p.status === statusFilter) && (!ownerFilter || p.owner === ownerFilter));
  const visibleProjects = filteredProjects;
  function replayLoader() {
    if (loaderTimer.current !== null) window.clearTimeout(loaderTimer.current);
    setInitialLoading(true);
    loaderTimer.current = window.setTimeout(() => { setInitialLoading(false); loaderTimer.current = null; }, 1700);
  }
  function go(p: Page) { if (p === 'Dashboard' && page !== 'Dashboard') replayLoader(); if (p === 'Dashboard') window.history.pushState({}, '', '/dashboard'); setPage(p); setSelectedAction(null); setQuery(''); setStatusFilter('All status'); setOwnerFilter(''); if (p === 'Dashboard') { setActiveModuleCode(null); closeSidebar(); } }
  function openModule(module: Role['modules'][number]) { closeSidebar(); setActiveModuleCode(module.module_code); go('Module Dashboard'); setActiveModuleCode(module.module_code); window.history.pushState({}, '', `/modules/${roleCode}/${module.module_code}`); }
  function openProjectForm() {
    const projectModule = role.modules.find(module => module.module_code === 'PTR');
    if (projectModule) setActiveModuleCode(projectModule.module_code);
    setPage('Create Project'); setSelectedAction(projectModule?.transactions.find(transaction => transaction.transaction_code === 'CP') ?? null);
    setModal(null);
  }
  function openTaskForm() {
    const taskModule = role.modules.find(module => module.module_code === 'TMG' || module.module_code === 'MTK');
    if (taskModule) setActiveModuleCode(taskModule.module_code);
    setPage('Create Task'); setSelectedAction(taskModule?.transactions.find(transaction => transaction.transaction_code === 'CT') ?? null);
    setModal(null);
  }
  function openTransaction(module: Role['modules'][number], transaction: Role['modules'][number]['transactions'][number]) {
    closeSidebar();
    window.history.pushState({}, '', `/transactions/${roleCode}/${module.module_code}/${transaction.transaction_code}`);
    setActiveModuleCode(module.module_code);
    const transactionData = getTransactionData(roleCode, module.module_code, transaction.transaction_code)?.data;
    if (transactionData?.projects) setProjects(transactionData.projects as Project[]);
    if (transactionData?.tasks) setTasks(transactionData.tasks as Task[]);
    if (transactionData?.notifications) setNotifications(transactionData.notifications);
    if (transactionData?.activities) setActivityEntries(current => mergeActivityEntries(current, transactionData.activities ?? [], roleCode));
    const destination = resolveTransaction(module, transaction, roleCode);
    setPage(destination.page); setSelectedAction(transaction);
    setQuery(''); setStatusFilter('All status'); setOwnerFilter('');
    if (destination.modal) openModal(destination.modal);
    if (destination.markNotificationsRead) setNotifications(current => current.map(notification => ({ ...notification, read: true })));
  }
  function setRole(code: string) {
    if (!auth?.roleCodes.includes(code)) return;
    if (code !== roleCode && page === 'Dashboard') replayLoader();
    const nextRole = roles.find(item => item.role_code === code) ?? roles[0];
    const notificationModule = nextRole.modules.find(module => module.module_code === 'NTF');
    const notificationCode = notificationModule?.transactions[0]?.transaction_code ?? 'VN';
    setNotifications(getTransactionData(code, notificationModule?.module_code ?? 'NTF', notificationCode)?.data.notifications ?? []);
    setRoleCode(code);
    setActiveModuleCode(null);
    const nextAuth = { ...auth, activeRoleCode: code };
    sessionStorage.setItem('itask-auth', JSON.stringify(nextAuth));
    setAuth(nextAuth);
    localStorage.setItem('itask-role', code);
    go('Dashboard');
  }
  async function handleLogin(email: string) {
    const result = await loginWithEmail(email);
    const assignedRoles = roles.filter(item => result.roles.some(
      serverRole => serverRole.toLowerCase() === item.role_name.toLowerCase(),
    ));
    if (assignedRoles.length === 0) {
      throw new Error('This account has no roles configured in the iTASK workspace.');
    }
    const activeRoleCode = assignedRoles.find(item => item.role_code === 'CON')?.role_code ?? assignedRoles[0].role_code;
    const nextAuth: AuthSession = {
      email: result.email,
      roleCodes: assignedRoles.map(item => item.role_code),
      activeRoleCode,
    };
    sessionStorage.setItem('itask-auth', JSON.stringify(nextAuth));
    setAuth(nextAuth);
    setRoleCode(activeRoleCode);
    setProfile(readProfile(result.email));
    setActiveModuleCode(null);
    setSelectedAction(null);
    setPage('Dashboard');
    setAssistantMessages([{ from: 'assistant', text: `Hey ${readProfile(result.email).fullName.split(' ')[0]}, how can I help you today?` }]);
    const notificationModule = assignedRoles.find(item => item.role_code === activeRoleCode)?.modules
      .find(module => module.module_code === 'NTF');
    const notificationCode = notificationModule?.transactions[0]?.transaction_code ?? 'VN';
    setNotifications(getTransactionData(activeRoleCode, notificationModule?.module_code ?? 'NTF', notificationCode)?.data.notifications ?? []);
    window.history.replaceState({}, '', '/');
  }
  function logout() {
    sessionStorage.removeItem('itask-auth');
    localStorage.removeItem('itask-role');
    setAuth(null);
    setRoleCode('CON');
    setActiveModuleCode(null);
    setSelectedAction(null);
    setPage('Dashboard');
    window.history.replaceState({}, '', '/');
  }
  function toggleSidebar() { setSidebarOpen(open => !open); }
  function closeSidebar() { setSidebarOpen(false); }
  function toast(message: string) { setNotice(message); window.setTimeout(() => setNotice(''), 2800); }
  function recordActivity(event: Omit<ActivityRecord, 'id' | 'createdAt' | 'live' | 'roleCode'>) {
    setActivityEntries(current => [{ ...event, id: `ACT-${Date.now()}`, createdAt: new Date().toISOString(), live: true, roleCode }, ...current]);
  }
  function askAssistant(prompt = assistantDraft) {
    const text = prompt.trim();
    if (!text) return;
    setAssistantMessages(current => [...current, { from: 'you', text }, { from: 'assistant', text: assistantReply(text, role.role_name, tasks) }]);
    setAssistantDraft('');
  }
  function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const data = new FormData(e.currentTarget);
    if (modal === 'profile') {
      const updated = profileFromForm(data);
      setProfile(updated); localStorage.setItem('itask-profile', JSON.stringify(updated)); toast('Profile updated');
    }
    if (modal === 'project') { const next = createProjectFromForm(data, `PRJ00${projects.length + 1}`); setProjects(current => [next, ...current]); void projectService.create(next); }
    if (modal === 'task') { const next = createTaskFromForm(data, `TSK-${1100 + tasks.length}`, profile.fullName); setTasks(current => [next, ...current]); recordActivity({ eventType: 'task_created', actor: profile.fullName, taskId: next.id, taskName: next.title, projectName: next.project, action: 'created a task', tone: 'blue' }); void taskService.create(next); }
    if (modal === 'activity') {
      const entry = activityFromForm(data, profile);
      const relatedTask = tasks.find(task => task.id === entry.taskId);
      const eventType: ActivityRecord['eventType'] = entry.activityType === 'Blocker' ? 'blocker_reported' : entry.activityType === 'Comment' ? 'comment_added' : entry.activityType === 'Review update' ? 'review_updated' : 'activity_logged';
      const details = [entry.hours ? `${entry.hours} hours logged` : undefined, entry.details].filter(Boolean).join(' · ');
      recordActivity({ eventType, actor: entry.createdBy, taskId: entry.taskId, taskName: relatedTask?.title ?? entry.summary, projectName: relatedTask?.project, action: `logged ${entry.activityType?.toLowerCase() ?? 'activity'}`, detail: details, tone: eventType === 'blocker_reported' ? 'rose' : 'blue' });
      void activityService.create(entry); toast('Daily activity saved to your log');
    }
    if (modal === 'submission') { void submissionService.create(submissionFromForm(data, profile)); toast('Submission sent for review'); }
    if (modal === 'review') { void reviewService.create(reviewFromForm(data, profile)); toast('Review decision saved'); }
    setSubmitted(true); setModal(null); window.setTimeout(() => setSubmitted(false), 50);
  }
  function updateTask(id: string, change: Partial<Task>) {
    const currentTask = tasks.find(task => task.id === id);
    if (!currentTask) return;
    const updatedDate = new Date().toISOString();
    setTasks(prev => prev.map(task => task.id === id ? { ...task, ...change, updatedDate } : task));
    if (change.status && change.status !== currentTask.status) recordActivity({ eventType: 'status_changed', actor: profile.fullName, taskId: currentTask.id, taskName: currentTask.title, projectName: currentTask.project, action: 'changed task status', oldValue: currentTask.status, newValue: change.status, tone: 'amber' });
    if (change.progress !== undefined && change.progress !== currentTask.progress) recordActivity({ eventType: 'progress_updated', actor: profile.fullName, taskId: currentTask.id, taskName: currentTask.title, projectName: currentTask.project, action: 'updated task progress', oldValue: `${currentTask.progress}%`, newValue: `${change.progress}%`, tone: 'blue' });
    toast('Task updated');
  }
  const activeModule = modules.find(module => module.module_code === activeModuleCode);
  const title = page === 'Dashboard' ? 'Dashboard' : page === 'Module Dashboard' ? activeModule?.module_name ?? 'Workspace' : selectedAction?.transaction_name ?? page;
  const assistantStarted = assistantMessages.length > 1;
  const sub = selectedAction ? `${selectedAction.transaction_code} · ${selectedAction.action} in ${role.role_name} workspace.` : `Keep your ${page.toLowerCase()} moving with everything in one place.`;
  const currentDate = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const homeModuleCodes: Record<string, string[]> = { CON: ['MPR', 'MTK', 'MSB', 'RPT', 'DA'], OWN: ['PTR', 'TMG', 'TMT', 'RPT', 'MTH', 'ACT'], REV: ['PRT', 'URT', 'RVT', 'RPT', 'ACT'] };
  const homeModules = (homeModuleCodes[roleCode] ?? []).map(code => role.modules.find(module => module.module_code === code)).filter((module): module is Role['modules'][number] => Boolean(module));
  const metricModule = homeModules.find(module => module.module_code === 'RPT') ?? homeModules[0];
  const dashboardMetrics = metricModule ? getTransactionData(roleCode, metricModule.module_code, metricModule.transactions[0]?.transaction_code ?? '')?.data.dashboardMetrics : undefined;
  const unreadNotifications = notifications.filter(notification => !notification.read).length;
  const homeCards = homeModules.map(module => ({ moduleCode: module.module_code, title: module.module_name, description: module.transactions.slice(0, 2).map(transaction => transaction.transaction_name).join(' · '), icon: module.module_icon ?? 'folder-kanban' }));
  const openModal = (kind: typeof modal) => { setModal(kind); setSubmitted(false); };
  const primaryAction = page === 'Projects' ? roleCode === 'OWN' ? '＋ New project' : 'View project' : page === 'My Tasks' ? roleCode === 'OWN' ? '＋ Create task' : '＋ Log activity' : page === 'My Submissions' ? '＋ New submission' : page === 'My Daily Activity' ? '＋ Add activity' : page === 'Review Queue' ? 'Review selected' : '＋ Create new';
  const handlePrimary = () => { if (page === 'Projects' && roleCode === 'OWN') openProjectForm(); else if (page === 'My Tasks' && roleCode === 'OWN') openTaskForm(); else if (page === 'My Tasks' || page === 'My Daily Activity') openModal('activity'); else if (page === 'My Submissions') openModal('submission'); else if (page === 'Review Queue') openModal('review'); else toast('Your workspace is up to date'); };
  function saveProject(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const data = new FormData(e.currentTarget);
    const next = createProjectFromForm(data, `PRJ${String(projects.length + 1).padStart(3, '0')}`);
    setProjects(current => [next, ...current]); void projectService.create(next); setPage('Projects'); setSelectedAction(null); toast('Project created');
  }
  function saveTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const data = new FormData(e.currentTarget);
    const next = createTaskFromForm(data, `TSK-${1100 + tasks.length}`, profile.fullName);
    setTasks(current => [next, ...current]); recordActivity({ eventType: 'task_created', actor: profile.fullName, taskId: next.id, taskName: next.title, projectName: next.project, action: 'created a task', tone: 'blue' }); void taskService.create(next); setPage('My Tasks'); setSelectedAction(null); toast('Task created');
  }

  if (!auth) return <LoginPage onLogin={handleLogin} />;

  const availableRoles = roles.filter(item => auth.roleCodes.includes(item.role_code));
  return <div className="app-shell">
    {inModule && sidebarOpen && <Sidebar roleCode={roleCode} modules={visibleModules} selectedAction={selectedAction} onClose={closeSidebar} onTransaction={openTransaction} />}
    <div className="main-column">
      <Header inModule={inModule} dashboardOnly={page === 'Dashboard'} activeModuleName={activeModule?.module_name} showSearch={page === 'Dashboard' || page === 'Module Dashboard'} sidebarOpen={sidebarOpen} role={role} profile={profile} roles={availableRoles} query={query} profileOpen={profileOpen} unreadNotifications={unreadNotifications} onToggleSidebar={toggleSidebar} onDashboard={() => go('Dashboard')} onQueryChange={setQuery} onProfileToggle={() => setProfileOpen(!profileOpen)} onRoleSelect={code => { setRole(code); setProfileOpen(false); }} onLogout={logout} onNotificationsClick={() => { const module = modules.find(item => item.module_code === 'NTF'); if (module) openModule(module); setNotifications(current => current.map(notification => ({ ...notification, read: true }))); }} />
      <main className="workspace" key={`${roleCode}-${page}-${selectedAction?.transaction_code ?? ''}`}>
        {page !== 'Dashboard' && <div className="page-heading"><div>{page === 'Module Dashboard' ? <button type="button" className="back-dashboard-title" onClick={() => go('Dashboard')}><span>←</span> Back to Dashboard</button> : <><button type="button" className="back-dashboard-link" onClick={() => go('Dashboard')}><span>←</span> Back to Dashboard</button>{!selectedAction && <div className="eyebrow"><span className="eyebrow-dot" /> WORKSPACE OVERVIEW</div>}<h1>{title}<span className="heading-period">.</span></h1>{!selectedAction && <p>{sub}</p>}</>}</div><div className="heading-actions"><div className="date-chip"><span>◷</span> {currentDate}</div>{page !== 'Create Project' && page !== 'Create Task' && <button className="primary-btn" onClick={handlePrimary}>{primaryAction}<span>↗</span></button>}</div></div>}
        {page === 'Dashboard' && <>
          {dashboardMetrics && <RoleDashboard role={role} modules={modules} shortcuts={homeCards} metrics={dashboardMetrics} query={query} onOpenModule={openModule} />}
        </>}
        {page === 'Module Dashboard' && activeModule && <ModuleTransactionDashboard roleCode={roleCode} module={activeModule} query={query} onSelect={openTransaction} />}
        {page === 'Create Project' && <CreateProjectPage projectCode={`PRJ${String(projects.length + 1).padStart(3, '0')}`} owner={profile.fullName} formData={getTransactionData(roleCode, activeModule?.module_code ?? 'PTR', 'CP')?.data.form} onCancel={() => { setPage('Projects'); setSelectedAction(null); }} onSubmit={saveProject} />}
        {page === 'Create Task' && <CreateTaskPage projects={projects} formData={getTransactionData(roleCode, activeModule?.module_code ?? 'TMG', 'CT')?.data.form} onCancel={() => { setPage('My Tasks'); setSelectedAction(null); }} onSubmit={saveTask} />}
        {page === 'Projects' && <ProjectsPanel rows={visibleProjects} selectionRows={projects} total={filteredProjects.length} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} ownerFilter={ownerFilter} setOwnerFilter={setOwnerFilter} roleCode={roleCode} moduleCode={activeModuleCode ?? 'PTR'} transactionCode={selectedAction?.transaction_code ?? 'VOP'} onOpen={() => toast('Project details opened')} open={() => roleCode === 'OWN' ? openProjectForm() : toast('Project details opened')} />}
        {page === 'My Tasks' && <TaskPanel rows={tasks} query={query} setQuery={setQuery} updateTask={updateTask} roleCode={roleCode} moduleCode={activeModuleCode ?? 'MTK'} transactionCode={selectedAction?.transaction_code ?? 'VMT'} />}
        {page !== 'Dashboard' && page !== 'Module Dashboard' && page !== 'Projects' && page !== 'My Tasks' && <section className="module-layout"><div className="module-main"><ModulePanel page={page} role={role} module={activeModule} transactionCode={selectedAction?.transaction_code ?? activeModule?.transactions[0]?.transaction_code ?? ''} notifications={notifications} setNotifications={setNotifications} activities={activityEntries} onAction={handlePrimary} onTransaction={openTransaction} /></div></section>}
      </main>
    </div>
    {notice && <div className="toast" role="status"><span>✓</span>{notice}</div>}
    <div className={`itab-assistant ${assistantOpen ? 'is-fullscreen' : ''}`} aria-live="polite">
      {assistantOpen && <section className="itab-chat-panel" role="dialog" aria-modal="true" aria-label="ITAB AI assistant">
        <header className="itab-chat-header"><span className="itab-chat-logo"><img src="/itab-logo.png" alt="" /></span><div><b>ITAB Assistant</b><small><i /> Your Billing workspace helper</small></div><button type="button" onClick={() => setAssistantOpen(false)} aria-label="Close assistant">×</button></header>
        {!assistantStarted ? <div className="itab-welcome-screen"><img src="/itab-logo.png" alt="iTAB" /><h1>Hey  {profile.fullName.split(' ')[0]}, how can I help you today?</h1><form className="itab-chat-compose welcome-compose" onSubmit={event => { event.preventDefault(); askAssistant(); }}><input aria-label="Message ITAB" placeholder="Ask ITAB anything..." value={assistantDraft} onChange={event => setAssistantDraft(event.target.value)} /><button type="submit" aria-label="Send message" disabled={!assistantDraft.trim()}>↑</button></form></div> : <>
          <div className="itab-chat-body" role="log" aria-label="Conversation"><div className="itab-chat-date">TODAY</div>{assistantMessages.map((message, index) => <div className={`itab-message ${message.from}`} key={`${index}-${message.from}`}><span className="itab-message-avatar">{message.from === 'assistant' ? 'i' : initials(profile.fullName)}</span><p>{message.text}</p></div>)}</div>
          <form className="itab-chat-compose" onSubmit={event => { event.preventDefault(); askAssistant(); }}><input aria-label="Message ITAB" placeholder="Ask ITAB anything..." value={assistantDraft} onChange={event => setAssistantDraft(event.target.value)} /><button type="submit" aria-label="Send message" disabled={!assistantDraft.trim()}>↑</button><small>ITAB can make mistakes. Check important details.</small></form>
        </>}
      </section>}
      {!assistantOpen && <div className="itab-welcome-tip">Hey {profile.fullName.split(' ')[0]}! Need a hand?</div>}
      {!assistantOpen && <button type="button" className="itab-launcher" aria-label="Open ITAB assistant" aria-expanded={assistantOpen} onClick={() => setAssistantOpen(true)}><img src="/itab-logo.png" alt="ITAB AI" /></button>}
    </div>
    {modal && <WorkspaceModal modal={modal} profile={profile} projects={projects} tasks={tasks} onClose={() => setModal(null)} onSubmit={handleCreate} />}
    <span className="sr-only" aria-live="polite">{submitted ? 'Saved' : ''}</span>
    {initialLoading && <div className="startup-loader" aria-live="polite"><div className="q3" role="status" aria-label="Loading ITask">Billing</div></div>}
  </div>;
}
