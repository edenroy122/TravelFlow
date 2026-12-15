import { useState } from 'react';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import './DataTable.css';
export default function DataTable({ columns, rows = [], searchKeys = [], empty = 'No records to display.', filterField = 'status', className = '', statusOptions, hideSinglePagePagination = false }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const statuses = statusOptions ?? [...new Set(rows.map(r => r[filterField]).filter(v => typeof v === 'string'))];
  const filtered = rows.filter(r => (!status || r[filterField] === status) && (!search || searchKeys.some(key => String(key.split('.').reduce((o,k) => o?.[k], r) || '').toLowerCase().includes(search.toLowerCase()))));
  const pages = Math.max(1, Math.ceil(filtered.length / 10));
  const current = Math.min(page, pages);
  return <div className={'table-card ' + className}><div className="table-toolbar"><label className="search-box"><Search size={16} /><input aria-label="Search records" placeholder="Search records…" value={search} onChange={e => {setSearch(e.target.value);setPage(1);}} /></label>
    {statuses.length > 0 && <select aria-label="Filter records" value={status} onChange={e => {setStatus(e.target.value);setPage(1);}}><option value="">All {filterField === 'status' ? 'statuses' : filterField + 's'}</option>{statuses.map(s => <option key={s}>{s}</option>)}</select>}</div>
    <div className="table-scroll"><table><thead><tr>{columns.map(c => <th key={c.key} scope="col">{c.label}</th>)}</tr></thead><tbody>{filtered.slice((current-1)*10,current*10).map((r,i) => <tr key={r._id || i}>{columns.map(c => <td key={c.key} data-label={c.label}>{c.render ? c.render(r) : r[c.key] ?? '—'}</td>)}</tr>)}</tbody></table>
    {!filtered.length && <div className="empty-state">{empty}</div>}</div>
    <div className="table-pagination"><span>{filtered.length} records</span>{(!hideSinglePagePagination || pages > 1) && <div><button className="icon-button" aria-label="Previous page" disabled={current <= 1} onClick={() => setPage(current-1)}><ChevronLeft size={16} /></button><span>Page {current} of {pages}</span><button className="icon-button" aria-label="Next page" disabled={current >= pages} onClick={() => setPage(current+1)}><ChevronRight size={16} /></button></div>}</div>
  </div>;
}
