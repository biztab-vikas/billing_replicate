import { Field } from '../../components/ui/Field';

export function QuickProjectFields() {
  return <><Field label="Project name" name="name" placeholder="e.g. Customer experience refresh" required/><Field label="Client / organization" name="client" placeholder="Organization name" required/><Field label="Target end date" name="end" type="date" required/></>;
}
