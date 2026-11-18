import type { Role } from '../../app/types';
import type { DashboardMetrics } from '../../transactions/transactionData/registry';
import { iconGlyph } from '../../app/iconNames';

type Shortcut = { moduleCode: string; title: string; description: string; icon: string };

export function RoleDashboard({role,modules,shortcuts,metrics,query,onOpenModule}:{role:Role;modules:Role['modules'];shortcuts:Shortcut[];metrics:DashboardMetrics;query:string;onOpenModule:(module:Role['modules'][number])=>void}) {
  const visibleShortcuts=shortcuts.filter(card=>`${card.title} ${card.description} ${card.moduleCode}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <section className="home-quick-layout" aria-label="Role workspace modules"><div className={`home-shortcuts ${query.trim()?'has-search-results':''}`}>{visibleShortcuts.map((card,index)=>{const module=modules.find(item=>item.module_code===card.moduleCode);if(!module)return null;return <button className="home-shortcut" key={module.module_code} onClick={()=>onOpenModule(module)}><span className={`shortcut-icon ${['blue','amber','rose','green'][index%4]}`}>{iconGlyph(card.icon)}</span><b>{card.title}</b><small>{card.description}</small><span className="shortcut-arrow">›</span></button>;})}{visibleShortcuts.length===0&&<p className="search-empty">No modules match “{query}”.</p>}</div></section>
    {!query.trim()&&<section className="metric-grid" aria-label={`${role.role_name} overview metrics`}>{metrics.labels.map((label,index)=><article className="metric-card" key={label}><span className={`metric-icon ${metrics.tones[index]}`}>{['▣','☷','⇧','▥'][index]}</span><span className="metric-more">···</span><div className="metric-label">{label}</div><div className="metric-value">{metrics.values[index]}</div><div className="metric-note"><b className={metrics.notes[index].includes('↓')?'down':''}>{metrics.notes[index].split('  ')[0]}</b>{metrics.notes[index].split('  ').slice(1).join(' ')}</div><span className={`metric-spark ${metrics.tones[index]}`}>▂▃▂▄▃▅▄▆</span></article>)}</section>}
  </>;
}
