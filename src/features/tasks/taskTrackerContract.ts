import type { Task, TaskPriority, TaskStatus } from './types';

export type ApiTaskStatus = 'ASSIGNED' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED';
export type ApiTaskPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export type TaskTrackerRecord = {
  Task_ID: string;
  Task_Name: string;
  Task_Description: string;
  Project_ID: string;
  Project_Name: string;
  Task_Status: ApiTaskStatus;
  Assigned_To: string;
  Assigned_To_Name: string;
  Assigned_By: string;
  Priority: ApiTaskPriority;
  Task_Type: string;
  Start_Date: string;
  Due_Date: string;
  Progress_Percentage: number;
  Estimated_Hours: number;
  Actual_Hours: number;
  Created_Date: string;
  Updated_Date: string;
};

export type TaskTrackerFilter = {
  taskId?: string;
  taskName?: string;
  projectId?: string;
  status?: ApiTaskStatus;
  assignedTo?: string;
  assignedBy?: string;
  priority?: ApiTaskPriority;
  taskType?: string;
  startDateFrom?: string;
  startDateTo?: string;
  dueDateFrom?: string;
  dueDateTo?: string;
};

export type TaskSortField = 'Task_Name' | 'Due_Date' | 'Priority' | 'Task_Status' | 'Progress_Percentage' | 'Created_Date';
export type TaskTrackerRequest = {
  BDOC_Request: {
    Header: {
      Request_ID: string;
      Correlation_ID: string;
      API_Name: 'GET_TASK_TRACKER';
      API_Version: string;
      Request_DateTime: string;
      Organization_ID: string;
      User_ID: string;
      Filter: {
        Task_ID: string[];
        Task_Name: string | null;
        Project_ID: string[];
        Task_Status: ApiTaskStatus[];
        Assigned_To: string[];
        Assigned_By: string[];
        Priority: ApiTaskPriority[];
        Task_Type: string[];
        Start_Date_From: string | null;
        Start_Date_To: string | null;
        Due_Date_From: string | null;
        Due_Date_To: string | null;
      };
      Pagination: { Page_Number: number; Page_Size: number };
      Sorting: { Sort_Field: TaskSortField; Sort_Order: 'ASC' | 'DESC' }[];
    };
    Data: { Item: [] };
  };
};

export type TaskTrackerResponse = {
  BDOC_Response: {
    Header: {
      Request_ID: string;
      Correlation_ID: string;
      API_Name: 'GET_TASK_TRACKER';
      API_Version: string;
      Response_DateTime: string;
      Organization_ID: string;
      User_ID: string;
      Status: string;
      Status_Code: string;
      Message: string;
      Pagination: {
        Page_Number: number;
        Page_Size: number;
        Total_Records: number;
        Total_Pages: number;
        Has_Next_Page: boolean;
        Has_Previous_Page: boolean;
      };
      Summary: Record<string, number>;
    };
    Data: { Item: TaskTrackerRecord[] };
  };
};

const statusFromApi: Record<ApiTaskStatus, TaskStatus> = {
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In progress',
  IN_REVIEW: 'In review',
  COMPLETED: 'Done',
};
const statusToApi: Record<TaskStatus, ApiTaskStatus> = {
  Assigned: 'ASSIGNED',
  'To do': 'ASSIGNED',
  'In progress': 'IN_PROGRESS',
  'In review': 'IN_REVIEW',
  Done: 'COMPLETED',
};
const priorityFromApi: Record<ApiTaskPriority, TaskPriority> = { HIGH: 'High', MEDIUM: 'Medium', LOW: 'Low' };
const priorityToApi: Record<TaskPriority, ApiTaskPriority> = { High: 'HIGH', Medium: 'MEDIUM', Low: 'LOW' };

export function mapTaskTrackerRecord(record: TaskTrackerRecord): Task {
  const assignedName = record.Assigned_To_Name || record.Assigned_To;
  return {
    id: record.Task_ID,
    title: record.Task_Name,
    description: record.Task_Description,
    project: record.Project_Name,
    projectId: record.Project_ID,
    due: record.Due_Date,
    startDate: record.Start_Date,
    status: statusFromApi[record.Task_Status] ?? 'To do',
    priority: priorityFromApi[record.Priority] ?? 'Medium',
    taskType: record.Task_Type,
    progress: record.Progress_Percentage,
    initials: assignedName.split(/\s+/).map(part => part[0]).slice(0, 2).join('').toUpperCase(),
    assignedTo: record.Assigned_To,
    assignedToName: assignedName,
    assignedBy: record.Assigned_By,
    estimatedHours: record.Estimated_Hours,
    actualHours: record.Actual_Hours,
    createdDate: record.Created_Date,
    updatedDate: record.Updated_Date,
  };
}

export function taskTrackerResponseToTasks(response: TaskTrackerResponse): Task[] {
  return response.BDOC_Response.Data.Item.map(mapTaskTrackerRecord);
}

export function taskStatusToApi(status: TaskStatus): ApiTaskStatus {
  return statusToApi[status];
}

export function buildTaskTrackerRequest(
  filter: TaskTrackerFilter,
  pageNumber: number,
  pageSize: number,
  sortField: TaskSortField,
  sortOrder: 'ASC' | 'DESC',
  requestTemplate: TaskTrackerRequest,
): TaskTrackerRequest {
  const requestId = `REQ-TASK-${Date.now()}`;
  const base = requestTemplate.BDOC_Request;
  return {
    BDOC_Request: {
      ...base,
      Header: {
        ...base.Header,
        Request_ID: requestId,
        Correlation_ID: requestId.replace('REQ-', 'CORR-'),
        Request_DateTime: new Date().toISOString(),
        Filter: {
          Task_ID: filter.taskId ? [filter.taskId] : [],
          Task_Name: filter.taskName || null,
          Project_ID: filter.projectId ? [filter.projectId] : [],
          Task_Status: filter.status ? [filter.status] : [],
          Assigned_To: filter.assignedTo ? [filter.assignedTo] : [],
          Assigned_By: filter.assignedBy ? [filter.assignedBy] : [],
          Priority: filter.priority ? [filter.priority] : [],
          Task_Type: filter.taskType ? [filter.taskType] : [],
          Start_Date_From: filter.startDateFrom || null,
          Start_Date_To: filter.startDateTo || null,
          Due_Date_From: filter.dueDateFrom || null,
          Due_Date_To: filter.dueDateTo || null,
        },
        Pagination: { Page_Number: pageNumber, Page_Size: pageSize },
        Sorting: [{ Sort_Field: sortField, Sort_Order: sortOrder }],
      },
      Data: { Item: [] },
    },
  };
}

export function filterTaskRecords(tasks: Task[], request: TaskTrackerRequest) {
  const { Filter: filter, Pagination: pagination, Sorting: sorting } = request.BDOC_Request.Header;
  const priorityOrder: Record<TaskPriority, number> = { High: 0, Medium: 1, Low: 2 };
  const filtered = tasks.filter(task => {
    if (filter.Task_ID.length && !filter.Task_ID.includes(task.id)) return false;
    if (filter.Task_Name && !task.title.toLowerCase().includes(filter.Task_Name.toLowerCase())) return false;
    if (filter.Project_ID.length && !filter.Project_ID.includes(task.projectId ?? '')) return false;
    if (filter.Task_Status.length && !filter.Task_Status.includes(taskStatusToApi(task.status))) return false;
    if (filter.Assigned_To.length && !filter.Assigned_To.includes(task.assignedTo ?? '')) return false;
    if (filter.Assigned_By.length && !filter.Assigned_By.includes(task.assignedBy ?? '')) return false;
    if (filter.Priority.length && !filter.Priority.includes(priorityToApi[task.priority])) return false;
    if (filter.Task_Type.length && !filter.Task_Type.includes(task.taskType ?? '')) return false;
    if (filter.Start_Date_From && (!task.startDate || task.startDate < filter.Start_Date_From)) return false;
    if (filter.Start_Date_To && (!task.startDate || task.startDate > filter.Start_Date_To)) return false;
    if (filter.Due_Date_From && task.due < filter.Due_Date_From) return false;
    if (filter.Due_Date_To && task.due > filter.Due_Date_To) return false;
    return true;
  });

  const [{ Sort_Field: sortField, Sort_Order: sortOrder }] = sorting;
  const sorted = [...filtered].sort((left, right) => {
    let comparison = 0;
    if (sortField === 'Task_Name') comparison = left.title.localeCompare(right.title);
    if (sortField === 'Due_Date') comparison = left.due.localeCompare(right.due);
    if (sortField === 'Priority') comparison = priorityOrder[left.priority] - priorityOrder[right.priority];
    if (sortField === 'Task_Status') comparison = taskStatusToApi(left.status).localeCompare(taskStatusToApi(right.status));
    if (sortField === 'Progress_Percentage') comparison = left.progress - right.progress;
    if (sortField === 'Created_Date') comparison = (left.createdDate ?? '').localeCompare(right.createdDate ?? '');
    return sortOrder === 'DESC' ? -comparison : comparison;
  });
  const start = (pagination.Page_Number - 1) * pagination.Page_Size;
  return { items: sorted.slice(start, start + pagination.Page_Size), total: sorted.length };
}
