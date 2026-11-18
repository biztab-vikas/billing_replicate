export type Role = { role_code: string; role_name: string; modules: { module_code: string; module_name: string; module_icon?: string; transactions: { transaction_code: string; transaction_name: string; transaction_icon?: string; action: string }[] }[] };
export type Profile = { fullName: string; email: string; jobTitle: string; phone: string; location: string; timezone: string; about: string };
export type Page = 'Dashboard' | 'Module Dashboard' | 'Projects' | 'Create Project' | 'Create Task' | 'My Tasks' | 'My Daily Activity' | 'My Submissions' | 'Documents & Evidence' | 'Feedback & Reviews' | 'Notifications' | 'Reports' | 'Review Queue' | 'Team Tracker';
export type Notification = { text: string; time: string; read: boolean };
export type ModalKind = 'project' | 'task' | 'activity' | 'submission' | 'review' | 'profile' | null;
