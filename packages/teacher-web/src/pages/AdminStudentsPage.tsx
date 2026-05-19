import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import { api } from '../lib/api';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
  class: { id: string; name: string } | null;
  profiles: { profile: { type: string } }[];
  _count: { events: number };
}

const PROFILE_TONE: Record<string, 'warning' | 'info' | 'neutral'> = {
  DYSLEXIA: 'warning',
  ADHD: 'info',
};

export function AdminStudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get('/admin/students').then(setStudents).catch(() => {}).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete student "${name}"? All their progress and data will be removed.`)) return;
    try { await api.delete(`/admin/students/${id}`); await load(); } catch (err: any) { setError(err.message); }
  };

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    return !q || `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q) || s.class?.name.toLowerCase().includes(q);
  });

  if (loading) return <CenteredSpinner />;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Students</h1>
          <p className="mt-1 text-sm text-ink-muted">{students.length} student{students.length !== 1 ? 's' : ''} across all classes</p>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search students"
            placeholder="Search by name, code, or class..."
            className="w-64 pl-9"
          />
        </div>
      </header>

      {error && <Banner tone="danger" className="mb-4">{error}</Banner>}

      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title={search ? 'No matches' : 'No students yet'}
            description={search ? 'Try a different search term.' : 'Add students through the class management page.'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-surface-subtle">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Name</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Code</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Class</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Profiles</th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted">Events</th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-ink-muted">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((s) => (
                  <tr key={s.id} className="transition hover:bg-surface-subtle">
                    <td className="px-4 py-3 font-semibold text-ink-primary">{s.firstName} {s.lastName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted">{s.studentCode}</td>
                    <td className="px-4 py-3 text-ink-muted">{s.class?.name || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {s.profiles.map((p) => (
                          <Badge key={p.profile.type} tone={PROFILE_TONE[p.profile.type] || 'neutral'}>
                            {p.profile.type}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums text-ink-muted">{s._count.events}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-3">
                        <Link to={`/app/admin/activity/students/${s.id}`} className="text-xs font-semibold text-lumi-600 hover:underline">
                          Activity
                        </Link>
                        <button onClick={() => handleDelete(s.id, `${s.firstName} ${s.lastName}`)} className="text-xs font-semibold text-danger-600 hover:underline">
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
