import { useId } from 'react';
import type { SelectionOption } from '../../services/transactionSelections';

export function SearchableSelect({ label, value, options, onChange, placeholder }: {
  label: string;
  value: string;
  options: SelectionOption[];
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const listId = useId();
  const selected = options.find(option => option.value === value);
  return <label className="task-filter searchable-select"><span>{label}</span><input list={listId} value={selected?.label ?? value} placeholder={placeholder} onChange={event => {
    const typed = event.target.value;
    const match = options.find(option => option.label.toLowerCase() === typed.toLowerCase() || option.value.toLowerCase() === typed.toLowerCase());
    onChange(match?.value ?? typed);
  }}/><datalist id={listId}>{options.map(option => <option key={option.value} value={option.label}/>)}</datalist></label>;
}
