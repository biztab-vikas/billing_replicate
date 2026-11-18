import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Project } from './types';
import { Field } from '../../components/ui/Field';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { loadTransactionSelections, optionsFromValues, type SelectionOption } from '../../services/transactionSelections';

export function ProjectsPanel({rows,total,query,setQuery,statusFilter,setStatusFilter,roleCode,onOpen,open,title,description,selectionRows,moduleCode,transactionCode,ownerFilter,setOwnerFilter}:{rows:Project[];total?:number;query?:string;setQuery?:(s:string)=>void;statusFilter?:string;setStatusFilter?:(s:string)=>void;roleCode?:string;onOpen?:()=>void;open?:()=>void;title?:string;description?:string;selectionRows?:Project[];moduleCode?:string;transactionCode?:string;ownerFilter?:string;setOwnerFilter?:(s:string)=>void}) {
 const featured = !setQuery;
 const [filtersOpen,setFiltersOpen]=useState(false);
 const [projectId,setProjectId]=useState('');
 const [projectName,setProjectName]=useState('');
 const [draftOwner,setDraftOwner]=useState(ownerFilter??'');
 const [draftStatus,setDraftStatus]=useState(statusFilter??'All status');
 const [selectionOptions,setSelectionOptions]=useState<Record<string,SelectionOption[]>>({});
 const optionRows=selectionRows??rows;
 const fallbackSelections=useMemo(()=>({
  Project_ID:optionsFromValues(optionRows.map(project=>project.code)),
  Project_Name:optionsFromValues(optionRows.map(project=>project.name)),
  Owner:optionsFromValues(optionRows.map(project=>project.owner)),
  Project_Status:optionsFromValues(optionRows.map(project=>project.status)),
  Client:optionsFromValues(optionRows.map(project=>project.client)),
 }),[optionRows]);
 useEffect(()=>{
  if(featured||!roleCode||!moduleCode||!transactionCode)return;
  const controller=new AbortController();
  void Promise.all(Object.entries(fallbackSelections).map(async([field,fallback])=>[field,await loadTransactionSelections({roleCode,moduleCode,transactionCode},field,fallback,controller.signal)] as const))
   .then(entries=>setSelectionOptions(Object.fromEntries(entries)))
   .catch(error=>{if(!(error instanceof DOMException&&error.name==='AbortError'))setSelectionOptions(fallbackSelections);});
  return()=>controller.abort();
 },[featured,roleCode,moduleCode,transactionCode,fallbackSelections]);
 useEffect(()=>{const isId=Boolean(query&&optionRows.some(project=>project.code===query));setProjectId(isId?query??'':'');setProjectName(query&&!isId?query:'');setDraftStatus(statusFilter??'All status');setDraftOwner(ownerFilter??'');},[query,statusFilter,ownerFilter,optionRows]);
 const hasActiveFilters=Boolean(query||ownerFilter||(statusFilter&&statusFilter!=='All status'));
 function applyFilters(){setQuery?.(projectId||projectName);setStatusFilter?.(draftStatus);setOwnerFilter?.(draftOwner);setFiltersOpen(false);}
 function clearFilters(){setProjectId('');setProjectName('');setDraftOwner('');setDraftStatus('All status');setQuery?.('');setStatusFilter?.('All status');setOwnerFilter?.('');}
 return <section className="panel table-panel"><div className="panel-heading table-heading"><div><h2>{featured?(title??'Active projects'):'Project tracker'}</h2><p>{featured?(description??'Track the progress of your ongoing projects'):'View your assigned projects and access tasks for the selected project.'}</p></div>{featured?<button className="text-action" onClick={open}>View all projects <span>→</span></button>:null}</div>
 {!featured&&<><div className="project-filter-toolbar"><label className="table-search project-search"><span>⌕</span><input placeholder="Search projects..." value={query??''} onChange={event=>setQuery?.(event.target.value)} aria-label="Search projects"/></label><button type="button" className="filter-btn" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(value=>!value)}>⌘ <span>Filters{hasActiveFilters?' · active':''}</span><b>{filtersOpen?'⌃':'⌄'}</b></button></div>{filtersOpen&&<div className="project-filter-grid">
  <SearchableSelect label="Project ID" value={projectId} options={selectionOptions.Project_ID??fallbackSelections.Project_ID} placeholder="Search project IDs" onChange={value=>{setProjectId(value);setProjectName('');}}/>
  <label className="task-filter"><span>Project name</span><input list="project-name-options" value={projectName} placeholder="Search project names" onChange={event=>{setProjectName(event.target.value);setProjectId('');}}/><datalist id="project-name-options">{(selectionOptions.Project_Name??fallbackSelections.Project_Name).map(option=><option key={option.value} value={option.label}/>)}</datalist></label>
  <SearchableSelect label="Owner" value={draftOwner} options={selectionOptions.Owner??fallbackSelections.Owner} placeholder="Search owners" onChange={setDraftOwner}/>
  <label className="task-filter"><span>Status</span><select value={draftStatus} onChange={event=>setDraftStatus(event.target.value)}><option>All status</option>{(selectionOptions.Project_Status??fallbackSelections.Project_Status).map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
  <div className="project-filter-actions">{hasActiveFilters&&<button type="button" onClick={clearFilters}>Clear filters</button>}<button type="button" className="table-primary" onClick={applyFilters}>Apply filters</button></div>
 </div>}</>}
 <div className="table-scroll"><table><thead><tr><th>{!featured&&<input type="checkbox" aria-label="Select all projects"/>}</th><th>PROJECT</th><th>CLIENT / ORGANIZATION</th><th>START DATE</th><th>END DATE</th><th>PROGRESS</th><th>STATUS</th><th>{featured?'':'TASKS'}</th></tr></thead><tbody>{rows.map(p=><tr key={p.code} onClick={onOpen}><td>{!featured&&<input type="checkbox" aria-label={`Select ${p.name}`} onClick={e=>e.stopPropagation()}/>}</td><td><div className="project-name-cell"><span className="project-mark" style={{background:`${p.color}18`,color:p.color}}>▣</span><span><b>{p.name}</b><small>{p.code}</small></span></div></td><td>{p.client}</td><td>{p.start}</td><td>{p.end}</td><td><div className="table-progress"><span><i style={{width:`${p.progress}%`,background:p.color}}/></span><small>{p.progress}%</small></div></td><td><span className={`status-pill ${p.status.toLowerCase().replace(' ','-')}`}><i/>{p.status}</span></td><td>{featured?<button className="row-arrow" aria-label={`Open ${p.name}`}>↗</button>:p.tasks}</td></tr>)}</tbody></table></div>
 {!featured&&<div className="task-list-summary">Showing all <b>{total??rows.length}</b> matching projects</div>}
 </section>;
}

export function CreateProjectPage({projectCode,owner,formData,onCancel,onSubmit}:{projectCode:string;owner:string;formData?:{owners?:string[];priorities?:string[];statuses?:string[];teams?:string[];defaultPriority?:string;defaultStatus?:string};onCancel:()=>void;onSubmit:(event:FormEvent<HTMLFormElement>)=>void}) {
  const owners=[...new Set([owner,...(formData?.owners??[])])];
  const priorities=formData?.priorities??['High','Medium','Low'];
  const statuses=formData?.statuses??['Planning','On track','At risk','On hold'];
  const teams=formData?.teams??['Engineering','Product','Operations','Marketing','ABC Manufacturing Ltd'];
  return <form className="create-project-page" onSubmit={onSubmit}>
    <section className="panel create-project-section">
      <div className="create-section-heading"><div><span className="section-step">01 / PROJECT INFORMATION</span><h2>Project information</h2><p>Enter the key details and ownership for this project.</p></div><span className="section-count">1 of 2</span></div>
      <div className="create-project-fields">
        <Field label="Project name" name="name" placeholder="e.g. iTASK Platform Development" required/>
        <Field label="Project code" name="code" defaultValue={projectCode} required/>
        <label className="field-label">Project owner<select name="owner" defaultValue={owner} required>{owners.map(name=><option key={name}>{name}</option>)}</select></label>
        <label className="field-label">Priority<select name="priority" defaultValue={formData?.defaultPriority??'Medium'}>{priorities.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="field-label create-project-description">Project description<textarea name="description" rows={4} placeholder="Describe the purpose, goals, and expected outcomes of this project..."/></label>
      </div>
    </section>
    <section className="panel create-project-section">
      <div className="create-section-heading"><div><span className="section-step">02 / TIMELINE AND PLANNING</span><h2>Timeline and planning</h2><p>Set the expected schedule and initial delivery status.</p></div><span className="section-count">2 of 2</span></div>
      <div className="create-project-fields">
        <Field label="Start date" name="start" type="date" required/>
        <Field label="Target end date" name="end" type="date" required/>
        <label className="field-label">Initial status<select name="status" defaultValue={formData?.defaultStatus??'Planning'}>{statuses.map(value=><option key={value}>{value}</option>)}</select></label>
        <label className="field-label">Department / team<select name="team" defaultValue=""><option value="" disabled>Select team</option>{teams.map(value=><option key={value}>{value}</option>)}</select></label>
      </div>
      <div className="project-guidance"><span>i</span><div><b>Before creating the project</b><small>Review the project details, ownership, and timeline so everyone starts with a shared understanding of the objectives.</small></div></div>
      <div className="create-project-actions"><span><i/> Required fields</span><div><button type="button" className="secondary-btn" onClick={onCancel}>Cancel</button><button type="submit" className="primary-btn">＋ Create project <span>→</span></button></div></div>
    </section>
  </form>;
}
