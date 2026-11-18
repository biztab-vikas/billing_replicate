import type { Profile } from '../../app/types';
import type { ActivityEntry } from '../../features/activity/types';

export function activityFromForm(data:FormData,profile:Profile):ActivityEntry {
  const hoursValue=String(data.get('hours')??'').trim();
  return { id:`ACT-${Date.now()}`,summary:String(data.get('name')).trim(),details:String(data.get('details')).trim(),createdBy:profile.fullName,createdAt:new Date().toISOString(),taskId:String(data.get('taskId')??'').trim()||undefined,activityType:String(data.get('activityType')??'Progress update'),hours:hoursValue?Number(hoursValue):undefined };
}
