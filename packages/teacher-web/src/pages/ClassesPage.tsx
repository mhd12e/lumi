import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, GraduationCap, ArrowRight, X } from 'lucide-react';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Input, Field } from '../components/ui/Input';
import { CenteredSpinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import { Banner } from '../components/ui/Banner';

interface ClassItem {
  id: string;
  name: string;
  grade: string;
  subject: string;
  teacher: { name: string };
  _count: { students: number; lessons: number };
}

export function ClassesPage() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', grade: '', subject: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadClasses = async () => {
    try {
      const data = await api.get('/classes');
      setClasses(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClasses();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/classes', form);
      setForm({ name: '', grade: '', subject: '' });
      setShowCreate(false);
      await loadClasses();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete class "${name}"? This will remove all students and lessons in this class.`)) return;
    try {
      await api.delete(`/classes/${id}`);
      await loadClasses();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <CenteredSpinner />;

  return (
    <div>
      <header className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Classes</h1>
        <Button
          variant={showCreate ? 'secondary' : 'primary'}
          size="sm"
          onClick={() => setShowCreate(!showCreate)}
          leadingIcon={showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        >
          {showCreate ? 'Cancel' : 'New class'}
        </Button>
      </header>

      {error && <Banner tone="danger" className="mb-4">{error}</Banner>}

      {showCreate && (
        <form onSubmit={handleCreate} className="card-padded mb-6 space-y-4">
          <h2 className="text-md font-semibold text-ink-primary">Create new class</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Class name" htmlFor="class-name" required>
              <Input
                id="class-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. 5A Science"
                required
              />
            </Field>
            <Field label="Grade" htmlFor="class-grade" required>
              <Input
                id="class-grade"
                type="number"
                min="1"
                max="13"
                value={form.grade}
                onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))}
                placeholder="e.g. 5"
                required
              />
            </Field>
            <Field label="Subject" htmlFor="class-subject" required>
              <Input
                id="class-subject"
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="e.g. Science"
                required
              />
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>Create class</Button>
          </div>
        </form>
      )}

      {classes.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-5 w-5" />}
          title="No classes yet"
          description="Create your first class to get started."
          action={<Button size="sm" onClick={() => setShowCreate(true)} leadingIcon={<Plus className="h-4 w-4" />}>New class</Button>}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => (
            <div key={cls.id} className="group relative rounded-lg border border-line bg-surface p-4 shadow-card transition-shadow hover:shadow-elevated">
              <div className="flex items-start justify-between gap-2">
                <Link to={`/app/classes/${cls.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink-primary group-hover:text-lumi-700">
                    {cls.name}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-ink-muted">
                    Grade {cls.grade} · {cls.subject}
                  </p>
                </Link>
                <button
                  type="button"
                  onClick={() => handleDelete(cls.id, cls.name)}
                  className="flex-none rounded-md p-1 text-ink-subtle transition hover:bg-danger-50 hover:text-danger-600"
                  aria-label={`Delete class ${cls.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex items-center gap-3 text-xs text-ink-subtle">
                <span>{cls._count.students} students</span>
                <span aria-hidden="true">·</span>
                <span>{cls._count.lessons} lessons</span>
              </div>
              <Link
                to={`/app/classes/${cls.id}`}
                className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-lumi-600 transition group-hover:text-lumi-700"
              >
                Open class
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
              <p className="mt-3 text-xs text-ink-subtle">Teacher · {cls.teacher.name}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
