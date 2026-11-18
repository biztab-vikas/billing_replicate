export type ProjectStatus = 'Planning' | 'On track' | 'At risk' | 'On hold';
export type Project = { code: string; name: string; client: string; start: string; end: string; status: ProjectStatus; progress: number; tasks: number; color: string; owner?: string; priority?: string; description?: string };
