import contributorProjects from '../transactionsdata/CON_data/MPR/VMP/VMP.json';
import taskTrackerSampleResponse from './apiSamples/taskTracker/BDOC_Response.json';
import contributorActivity from '../transactionsdata/CON_data/DA/VDA/VDA.json';
import type { Project } from '../features/projects/types';
import type { Task } from '../features/tasks/types';
import { taskTrackerResponseToTasks, type TaskTrackerResponse } from '../features/tasks/taskTrackerContract';

export type { Project } from '../features/projects/types';
export type { Task } from '../features/tasks/types';

export const projects = contributorProjects.data.projects as Project[];
export const tasks = taskTrackerResponseToTasks(taskTrackerSampleResponse as unknown as TaskTrackerResponse) as Task[];
export const activity = contributorActivity.data.activities ?? [];
