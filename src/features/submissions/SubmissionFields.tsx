import type { Task } from '../tasks/types';
import { Field } from '../../components/ui/Field';

export function SubmissionFields({tasks}:{tasks:Task[]}) {
  return <><label className="field-label">Task<select name="task">{tasks.map(task=><option key={task.id}>{task.title}</option>)}</select></label><Field label="Submission note" name="note" placeholder="What should the reviewer know?" required/><label className="upload-field">▧<b>Attach supporting files</b><small>Choose a file from your device</small><input type="file"/></label></>;
}
