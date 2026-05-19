import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, FilePlus, Trash2, BookOpen, X } from 'lucide-react';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Input, Field } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';

interface Lesson {
  id: string;
  title: string;
  description: string;
  status: string;
  createdAt: string;
  _count: { adaptations: number; items: number };
}

const STATUS_TONE: Record<string, 'neutral' | 'warning' | 'info' | 'success'> = {
  DRAFT: 'neutral',
  ADAPTING: 'warning',
  ADAPTED: 'info',
  DISTRIBUTED: 'success',
};

export function LessonsPage() {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', description: '' });

  const loadLessons = async () => {
    try {
      const data = await api.get(`/classes/${classId}/lessons`);
      setLessons(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLessons();
  }, [classId]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const lesson = await api.post(`/classes/${classId}/lessons`, form);
      setForm({ title: '', description: '' });
      setShowForm(false);
      navigate(`/app/lessons/${lesson.id}`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Delete lesson "${title}"? This removes all attached files.`)) return;
    try {
      await api.delete(`/lessons/${id}`);
      await loadLessons();
    } catch (e: any) {
      setError(e.message);
    }
  };

  if (loading) return <CenteredSpinner />;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/app/classes/${classId}`} className="btn btn-sm btn-link px-0">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to class
          </Link>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink-primary">Lessons</h1>
        </div>
        <Button
          size="sm"
          onClick={() => setShowForm(!showForm)}
          leadingIcon={showForm ? <X className="h-4 w-4" /> : <FilePlus className="h-4 w-4" />}
          variant={showForm ? 'secondary' : 'primary'}
        >
          {showForm ? 'Cancel' : 'New lesson'}
        </Button>
      </header>

      {error && <Banner tone="danger" className="mb-4">{error}</Banner>}

      {showForm && (
        <form onSubmit={handleCreate} className="card-padded mb-6 space-y-4">
          <div>
            <h2 className="text-md font-semibold text-ink-primary">New lesson</h2>
            <p className="mt-0.5 text-sm text-ink-muted">Just a title for now. You'll add files and text on the next page.</p>
          </div>
          <Field label="Title" htmlFor="lesson-title" required>
            <Input
              id="lesson-title"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. The Water Cycle"
              maxLength={200}
              required
              autoFocus
            />
          </Field>
          <Field label="Short description" htmlFor="lesson-description" help="Optional — one line for your reference">
            <Input
              id="lesson-description"
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="One line for your reference"
              maxLength={1000}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={creating} disabled={!form.title.trim()} trailingIcon={<ArrowRight className="h-4 w-4" />}>
              Create &amp; add content
            </Button>
          </div>
        </form>
      )}

      {lessons.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No lessons yet"
          description="Create a lesson, then attach files (PDF, DOCX, images) or paste text."
          action={
            <Button size="sm" onClick={() => setShowForm(true)} leadingIcon={<FilePlus className="h-4 w-4" />}>
              New lesson
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3" aria-label="Lessons">
          {lessons.map((lesson) => {
            const itemCount = lesson._count?.items ?? 0;
            const adaptCount = lesson._count?.adaptations ?? 0;
            return (
              <li
                key={lesson.id}
                className="flex items-start justify-between gap-4 rounded-lg border border-line bg-surface p-4 shadow-card transition-shadow hover:shadow-elevated"
              >
                <div className="min-w-0 flex-1">
                  <Link to={`/app/lessons/${lesson.id}`} className="font-semibold text-ink-primary hover:text-lumi-700">
                    {lesson.title}
                  </Link>
                  {lesson.description && (
                    <p className="mt-0.5 truncate text-sm text-ink-muted">{lesson.description}</p>
                  )}
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <Badge tone={STATUS_TONE[lesson.status] || 'neutral'}>{lesson.status}</Badge>
                    <span>{itemCount} item{itemCount === 1 ? '' : 's'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{adaptCount} adaptation{adaptCount === 1 ? '' : 's'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(lesson.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(lesson.id, lesson.title)}
                  className="inline-flex items-center gap-1 rounded-md p-1.5 text-xs text-ink-subtle hover:bg-danger-50 hover:text-danger-600"
                  aria-label={`Delete ${lesson.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
