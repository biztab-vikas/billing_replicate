import type { Project } from '../projects/types';
import { Field } from '../../components/ui/Field';

export function QuickTaskFields({projects}:{projects:Project[]}) {
  return <><Field label="Task name" name="name" placeholder="What needs to get done?" required/><label className="field-label">Project<select name="project">{projects.map(project=><option key={project.code}>{project.name}</option>)}</select></label><div className="field-row"><label className="field-label">Due date<input name="due" type="date" required/></label><label className="field-label">Priority<select name="priority"><option>Medium</option><option>High</option><option>Low</option></select></label></div></>;
}
