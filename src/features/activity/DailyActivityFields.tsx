import { Field } from '../../components/ui/Field';
import type { Task } from '../tasks/types';

export function DailyActivityFields({tasks=[]}:{tasks?:Task[]}) {
  return <>
    <label className="field-label">Related task<select name="taskId" defaultValue=""><option value="">General workspace update</option>{tasks.map(task=><option key={task.id} value={task.id}>{task.id} · {task.title}</option>)}</select></label>
    <label className="field-label">Activity type<select name="activityType" defaultValue="Progress update"><option>Progress update</option><option>Blocker</option><option>Comment</option><option>Review update</option><option>Work completed</option></select></label>
    <Field label="Activity summary" name="name" placeholder="Add a clear update" required/>
    <label className="field-label">Time spent (hours)<input name="hours" type="number" placeholder="e.g. 1.5" min="0" step="0.25"/></label>
    <label className="field-label">Details<textarea name="details" placeholder="Share progress, blockers, or notes" rows={4}/></label>
  </>;
}
