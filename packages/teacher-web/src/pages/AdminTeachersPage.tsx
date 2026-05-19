import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, X } from 'lucide-react';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Input, Field } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';

interface Teacher {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  _count: { classes: number; lessons: number };
}

export function AdminTeachersPage() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ email: '', name: '', password: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = () => api.get('/admin/teachers').then(setTeachers).catch(() => {}).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/admin/teachers', form);
      setForm({ email: '', name: '', password: '' });
      setShowAdd(false);
      await load();
    } catch (err: any) { setError(err.message); } finally { setSaving(false); }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete teacher "${name}"? Their classes and lessons will also be deleted.`)) return;
    try { await api.delete(`/admin/teachers/${id}`); await load(); } catch (err: any) { setError(err.message); }
  };

  const handleRoleToggle = async (id: string, currentRole: string) => {
    const newRole = currentRole === 'ADMIN' ? 'TEACHER' : 'ADMIN';
    try { await api.patch(`/admin/teachers/${id}/role`, { role: newRole }); await load(); } catch (err: any) { setError(err.message); }
  };

  if (loading) return <CenteredSpinner />;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Teachers</h1>
          <p className="mt-1 text-sm text-ink-muted">{teachers.length} teacher{teachers.length !== 1 ? 's' : ''} in your school</p>
        </div>
        <Button
          size="sm"
          onClick={() => setShowAdd(!showAdd)}
          leadingIcon={showAdd ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          variant={showAdd ? 'secondary' : 'primary'}
        >
          {showAdd ? 'Cancel' : 'Add teacher'}
        </Button>
      </header>

      {error && <Banner tone="danger" className="mb-4">{error}</Banner>}

      {showAdd && (
        <form onSubmit={handleAdd} className="card-padded mb-6 space-y-4">
          <h2 className="text-md font-semibold text-ink-primary">Add new teacher</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Full name" htmlFor="teacher-name" required>
              <Input id="teacher-name" value={form.name} onChange={(e) => setForm(f => ({...f, name: e.target.value}))} required />
            </Field>
            <Field label="Email" htmlFor="teacher-email" required>
              <Input id="teacher-email" type="email" value={form.email} onChange={(e) => setForm(f => ({...f, email: e.target.value}))} required />
            </Field>
            <Field label="Password" htmlFor="teacher-password" help="At least 8 characters" required>
              <Input id="teacher-password" type="password" value={form.password} onChange={(e) => setForm(f => ({...f, password: e.target.value}))} required minLength={8} />
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>Add teacher</Button>
          </div>
        </form>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-surface-subtle">
              <tr>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Name</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Email</th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Role</th>
                <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted">Classes</th>
                <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted">Lessons</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-ink-muted">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {teachers.map((t) => (
                <tr key={t.id} className="transition hover:bg-surface-subtle">
                  <td className="px-4 py-3 font-semibold text-ink-primary">{t.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{t.email}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleRoleToggle(t.id, t.role)}
                      className="inline-flex"
                      aria-label={`Change role for ${t.name}`}
                    >
                      <Badge tone={t.role === 'ADMIN' ? 'brand' : 'info'} className="cursor-pointer">
                        {t.role}
                      </Badge>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center tabular-nums text-ink-muted">{t._count.classes}</td>
                  <td className="px-4 py-3 text-center tabular-nums text-ink-muted">{t._count.lessons}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-3">
                      <Link to={`/app/admin/activity/teachers/${t.id}`} className="text-xs font-semibold text-lumi-600 hover:underline">
                        Activity
                      </Link>
                      <button onClick={() => handleDelete(t.id, t.name)} className="text-xs font-semibold text-danger-600 hover:underline">
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
