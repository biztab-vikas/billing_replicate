import type { ModalKind, Page, Role } from '../app/types';

type Module = Role['modules'][number];
type Transaction = Module['transactions'][number];

export function pageForModule(name: string, roleCode?: string): Page {
  if (roleCode === 'REV' && name === 'Tracker') return 'Review Queue';
  if (name.includes('User Review')) return 'Review Queue';
  if (name.includes('Project')) return 'Projects';
  if (name.includes('Task') || name === 'Tracker') return 'My Tasks';
  if (name.includes('Activity')) return 'My Daily Activity';
  if (name.includes('Submission')) return 'My Submissions';
  if (name.includes('Document')) return 'Documents & Evidence';
  if (name.includes('Feedback')) return 'Feedback & Reviews';
  if (name.includes('Notification')) return 'Notifications';
  if (name.includes('Report')) return 'Reports';
  if (name.includes('Review')) return 'Review Queue';
  if (name.includes('Team')) return 'Team Tracker';
  return 'Dashboard';
}

const modalByTransactionCode: Partial<Record<string, Exclude<ModalKind, null>>> = {
  CDA: 'activity',
  CS: 'submission',
  SFR: 'submission',
  APT: 'review',
  RTC: 'review',
  RT: 'review',
  ARC: 'review',
};

/** Resolve a configured transaction to the screen and optional workflow it opens. */
export function resolveTransaction(module: Module, transaction: Transaction, roleCode: string) {
  const page = transaction.transaction_code === 'CP'
    ? 'Create Project'
    : transaction.transaction_code === 'CT'
      ? 'Create Task'
      : ['VPT', 'VMT', 'VTD', 'UTS', 'UTP', 'VTRE', 'VOT', 'AST', 'UT', 'MTD', 'VTH'].includes(transaction.transaction_code)
        ? 'My Tasks'
      : pageForModule(module.module_name, roleCode);

  return {
    page: page as Page,
    modal: modalByTransactionCode[transaction.transaction_code] ?? null,
    markNotificationsRead: transaction.transaction_code === 'MNR',
  };
}
