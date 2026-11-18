import type { Role } from '../../app/types';
import { getTransactionData } from '../../transactions/transactionData/registry';
import { iconGlyph } from '../../app/iconNames';

type Module = Role['modules'][number];
type Transaction = Module['transactions'][number];

const colors = ['blue', 'amber', 'rose', 'green'];

export function ModuleTransactionDashboard({ roleCode,module,query,onSelect }: { roleCode:string;module: Module;query:string;onSelect: (module: Module, transaction: Transaction) => void }) {
  const visibleTransactions=module.transactions.filter(transaction=>{const data=getTransactionData(roleCode,module.module_code,transaction.transaction_code)?.transaction??transaction;return `${data.transaction_name} ${data.transaction_code} ${data.action}`.toLowerCase().includes(query.trim().toLowerCase());});
  return <section className="home-quick-layout module-transaction-layout" aria-label={`${module.module_name} features`}>
    <div className={`home-shortcuts ${query.trim()?'has-search-results':''}`}>
      {visibleTransactions.map((transaction, index) => {const data=getTransactionData(roleCode,module.module_code,transaction.transaction_code)?.transaction??transaction;return <button className="home-shortcut" key={transaction.transaction_code} onClick={() => onSelect(module, transaction)}>
        <span className={`shortcut-icon ${colors[index % colors.length]}`}>{iconGlyph(transaction.transaction_icon)}</span>
        <b>{data.transaction_name}</b>
        <small>{data.action} · {data.transaction_code}</small>
        <span className="shortcut-arrow">›</span>
      </button>;})}{visibleTransactions.length===0&&<p className="search-empty">No features match “{query}”.</p>}
    </div>
  </section>;
}
