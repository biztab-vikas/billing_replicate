import type { Project } from '../../features/projects/types';
import type { Task } from '../../features/tasks/types';
import type { Notification } from '../../app/types';

export type WorkspaceData = {
  title: string;
  desc: string;
  icon: string;
  stat: string;
  label: string;
  actions: string[];
  secondaryStat: string;
  secondaryLabel: string;
  tertiaryStat: string;
  tertiaryLabel: string;
  report?: boolean;
  trend?: number[];
};

export type DashboardMetrics = { labels: string[]; values: string[]; notes: string[]; tones: string[] };

export type TransactionData = {
  transaction: { transaction_code: string; transaction_name: string; action: string; module_code: string; module_name: string; role_code: string };
  data: {
    projects?: Project[];
    tasks?: Task[];
    activities?: unknown[];
    notifications?: Notification[];
    submissions?: unknown[];
    reviews?: unknown[];
    documents?: unknown[];
    feedback?: unknown[];
    team?: unknown[];
    report?: unknown;
    workspace?: WorkspaceData;
    form?: { owners?: string[]; priorities?: string[]; statuses?: string[]; teams?: string[]; defaultPriority?: string; defaultStatus?: string; projects?: Project[] };
    dashboardMetrics?: DashboardMetrics;
  };
};

const modules = import.meta.glob('../../transactionsdata/**/*.json', { eager: true, import: 'default' });
const records = new Map<string, TransactionData>();

for (const [filePath, record] of Object.entries(modules)) {
  const [roleCode, moduleCode, transactionCode, transactionFile] = filePath.replaceAll('\\', '/').split('/').slice(-4);
  const fileCode = transactionFile?.replace(/\.json$/, '');
  if (roleCode && moduleCode && transactionCode && fileCode === transactionCode) {
    records.set(`${roleCode.replace(/_data$/, '')}:${moduleCode}:${transactionCode}`, record as TransactionData);
  }
}

export function getTransactionData(roleCode: string, moduleCode: string, transactionCode: string): TransactionData | undefined {
  return records.get(`${roleCode}:${moduleCode}:${transactionCode}`);
}
