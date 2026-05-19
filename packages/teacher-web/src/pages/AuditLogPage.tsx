import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { api } from '../lib/api';
import { Select, Field } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { CenteredSpinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import { Banner } from '../components/ui/Banner';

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
      <Banner tone="warning" title="Admin access required">
        The audit log is only accessible to school administrators.
      </Banner>
    );
  }

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-ink-primary">Audit log</h1>
      <p className="mb-6 text-sm text-ink-muted">Complete trail of all system actions</p>

      <div className="card-padded mb-6 flex flex-wrap items-end gap-4">
        <Field label="Action" htmlFor="audit-action">
          <Select
            id="audit-action"
            value={filters.action}
            onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value, page: 1 }))}
          >
            <option value="">All</option>
            {actions.map((a) => <option key={a} value={a}>{a}</option>)}
          </Select>
        </Field>
        <Field label="Resource" htmlFor="audit-resource">
          <Select
            id="audit-resource"
            value={filters.resourceType}
            onChange={(e) => setFilters((f) => ({ ...f, resourceType: e.target.value, page: 1 }))}
          >
            <option value="">All</option>
            <option value="Adaptation">Adaptation</option>
            <option value="Student">Student</option>
            <option value="Lesson">Lesson</option>
          </Select>
        </Field>
        <p className="text-sm text-ink-muted">
          {logs ? `${logs.total} entries` : ''}
        </p>
      </div>

      <div className="flex flex-wrap gap-6">
        <div className={`${selectedEntry ? 'flex-1 lg:basis-2/3' : 'w-full'} min-w-0`}>
          <div className="card overflow-hidden">
            {loading ? (
              <CenteredSpinner />
            ) : !logs?.data.length ? (
              <EmptyState
                title="No audit entries"
                description="Try changing the filters above."
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-line bg-surface-subtle">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Time</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Action</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Resource</th>
                        <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Actor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {logs.data.map((entry) => (
                        <tr
                          key={entry.id}
                          className={`cursor-pointer transition hover:bg-surface-subtle ${selectedEntry?.id === entry.id ? 'bg-lumi-50' : ''}`}
                          onClick={() => setSelectedEntry(entry)}
                        >
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-ink-muted">
                            {new Date(entry.createdAt).toLocaleString()}
                          </td>
                          <td className="px-4 py-3">
                            <Badge tone="neutral" className="font-mono">{entry.action}</Badge>
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-secondary">
                            {entry.resourceType}
                            {entry.resourceId && <span className="ml-1 font-mono text-ink-subtle">({entry.resourceId.slice(0, 8)}…)</span>}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-muted">
                            {entry.actorId?.slice(0, 8) || 'system'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {logs.totalPages > 1 && (
                  <div className="flex items-center justify-between border-t border-line px-4 py-3">
                    <button
                      disabled={filters.page <= 1}
                      onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
                      className="text-sm font-semibold text-lumi-600 disabled:cursor-not-allowed disabled:text-ink-subtle"
                    >
                      Previous
                    </button>
                    <span className="text-sm text-ink-muted">Page {logs.page} of {logs.totalPages}</span>
                    <button
                      disabled={filters.page >= logs.totalPages}
                      onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
                      className="text-sm font-semibold text-lumi-600 disabled:cursor-not-allowed disabled:text-ink-subtle"
                    >
                      Next
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {selectedEntry && (
          <aside className="w-full lg:w-80 lg:flex-none">
            <div className="card-padded sticky top-4">
              <div className="mb-4 flex items-start justify-between">
                <h2 className="text-sm font-semibold text-ink-primary">{selectedEntry.action}</h2>
                <button
                  onClick={() => setSelectedEntry(null)}
                  className="rounded-md p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink-secondary"
                  aria-label="Close details"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-ink-muted">Resource</dt>
                  <dd className="text-ink-primary">{selectedEntry.resourceType} {selectedEntry.resourceId || ''}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-muted">Actor</dt>
                  <dd className="font-mono text-xs text-ink-secondary">{selectedEntry.actorId || 'system'}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-muted">Time</dt>
                  <dd className="text-ink-secondary">{new Date(selectedEntry.createdAt).toLocaleString()}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-ink-muted">Payload</dt>
                  <dd>
                    <pre className="max-h-60 overflow-auto rounded-md bg-surface-subtle p-3 text-xs text-ink-secondary">
                      {JSON.stringify(selectedEntry.payload, null, 2)}
                    </pre>
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
