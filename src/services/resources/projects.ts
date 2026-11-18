import { api } from '../api';
import type { Project } from '../../features/projects/types';

export const projectService={
  list:()=>api.list<Project>('projects'),
  create:(project:Project)=>api.save('projects',project),
  update:(project:Project)=>api.save('projects',project),
};
