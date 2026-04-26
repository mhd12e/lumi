import { useState, useEffect } from 'react';
import { api } from '../lib/api';

interface AuditEntry {
  id: string;
  actorId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  payload: any;
  createdAt: string;
}

interface AuditResponse {
  data: AuditEntry[];
  total: number;
  page: number;
  totalPages: number;
}

export function AuditLogPage() {
  const [logs, setLogs] = useState<AuditResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actions, setActions] = useState<string[]>([]);
  const [filters, setFilters] = useState({ action: '', resourceType: '', page: 1 });
  const [selectedEntry, setSelectedEntry] = useState<AuditEntry | null>(null);
  const [accessDenied, setAccessDenied] = useState(false);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.action) params.set('action', filters.action);
      if (filters.resourceType) params.set('resourceType', filters.resourceType);
      params.set('page', String(filters.page));
      params.set('limit', '25');
      const data = await api.get(`/audit?${params}`);
      setLogs(data);
    } catch (e: any) {
      if (e.status === 403) setAccessDenied(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/audit/actions').then(setActions).catch(() => {});
  }, []);

  useEffect(() => { loadLogs(); }, [filters]);

  if (accessDenied) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Admin Access Required</h2>
        <p className="text-gray-500">The audit log is only accessible to school administrators.</p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-semibold text-gray-900 mb-1">Audit Log</h2>
      <p className="text-sm text-gray-500 mb-6">Complete trail of all system actions</p>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border p-4 mb-6 flex gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Action</label>
          <select
            value={filters.action}
            onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value, page: 1 }))}
            className="px-3 py-2 border rounded-lg text-sm"
          >
            <option value="">All</option>
            {actions.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Resource</label>
          <select
            value={filters.resourceType}
            onChange={(e) => setFilters((f) => ({ ...f, resourceType: e.target.value, page: 1 }))}
            className="px-3 py-2 border rounded-lg text-sm"
          >
            <option value="">All</option>
            <option value="Adaptation">Adaptation</option>
            <option value="Student">Student</option>
            <option value="Lesson">Lesson</option>
          </select>
        </div>
        <div className="text-sm text-gray-500">
          {logs ? `${logs.total} entries` : ''}
        </div>
      </div>

      {/* Table */}
      <div className="flex gap-6">
        <div className={selectedEntry ? 'w-2/3' : 'w-full'}>
          <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
            {loading ? (
              <div className="p-8 text-center"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600 mx-auto" /></div>
            ) : !logs?.data.length ? (
              <div className="p-8 text-center text-gray-500">No audit entries found</div>
            ) : (
              <>
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Time</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Action</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Resource</th>
                      <th className="text-left px-4 py-3 font-medium text-gray-600">Actor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {logs.data.map((entry) => (
                      <tr
                        key={entry.id}
                        className={`hover:bg-gray-50 cursor-pointer ${selectedEntry?.id === entry.id ? 'bg-blue-50' : ''}`}
                        onClick={() => setSelectedEntry(entry)}
                      >
                        <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">
                          {new Date(entry.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full font-mono">
                            {entry.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-600 text-xs">
                          {entry.resourceType}
                          {entry.resourceId && <span className="text-gray-400 ml-1">({entry.resourceId.slice(0, 8)}...)</span>}
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs font-mono">
                          {entry.actorId?.slice(0, 8) || 'system'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {/* Pagination */}
                {logs.totalPages > 1 && (
                  <div className="px-4 py-3 border-t flex justify-between items-center">
                    <button
                      disabled={filters.page <= 1}
                      onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                      className="text-sm text-blue-600 disabled:text-gray-400"
                    >
                      Previous
                    </button>
                    <span className="text-sm text-gray-500">Page {logs.page} of {logs.totalPages}</span>
                    <button
                      disabled={filters.page >= logs.totalPages}
                      onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                      className="text-sm text-blue-600 disabled:text-gray-400"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Detail Panel */}
        {selectedEntry && (
          <div className="w-1/3">
            <div className="bg-white rounded-xl shadow-sm border p-5 sticky top-4">
              <div className="flex justify-between items-start mb-4">
                <h3 className="font-semibold text-gray-900 text-sm">{selectedEntry.action}</h3>
                <button onClick={() => setSelectedEntry(null)} className="text-gray-400" aria-label="Close">&times;</button>
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <p className="text-xs text-gray-500">Resource</p>
                  <p className="text-gray-800">{selectedEntry.resourceType} {selectedEntry.resourceId || ''}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Actor</p>
                  <p className="text-gray-800 font-mono text-xs">{selectedEntry.actorId || 'system'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Time</p>
                  <p className="text-gray-800">{new Date(selectedEntry.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Payload</p>
                  <pre className="text-xs bg-gray-50 rounded-lg p-3 overflow-auto max-h-60 text-gray-700">
                    {JSON.stringify(selectedEntry.payload, null, 2)}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
