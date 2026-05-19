import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Search, UserPlus, X, Trash2, ArrowLeft, ArrowRight, FilePlus, BookOpen, Edit2 } from 'lucide-react';
import { api } from '../lib/api';
import { Button } from '../components/ui/Button';
import { Input, Field } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';

interface Profile {
  profile: { id: string; type: string };
}

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
  l1Language: string | null;
  profiles: Profile[];
}

interface ClassStudent {
  studentId: string;
  classId: string;
  student: Student;
}

interface ClassDetail {
  id: string;
  name: string;
  grade: string;
  subject: string;
  teacher: { name: string };
  students: ClassStudent[];
  _count: { lessons: number };
}

interface Lesson {
  id: string;
  title: string;
  description?: string;
  status: string;
  createdAt: string;
  _count: { adaptations: number; items?: number };
}

const STATUS_TONE: Record<string, 'neutral' | 'brand' | 'success' | 'warning' | 'info'> = {
  DRAFT: 'neutral',
  ADAPTING: 'warning',
  ADAPTED: 'info',
  DISTRIBUTED: 'success',
};

export function ClassDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [cls, setCls] = useState<ClassDetail | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingClass, setEditingClass] = useState(false);
  const [classForm, setClassForm] = useState({ name: '', grade: '', subject: '' });

  const [showAssignPicker, setShowAssignPicker] = useState(false);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [assignSearch, setAssignSearch] = useState('');
  const [assigning, setAssigning] = useState(false);

  const [showLessonForm, setShowLessonForm] = useState(false);
  const [creatingLesson, setCreatingLesson] = useState(false);
  const [lessonForm, setLessonForm] = useState({ title: '', description: '' });

  const loadAll = async () => {
    try {
      const [classData, lessonsData] = await Promise.all([
        api.get(`/classes/${id}`),
        api.get(`/classes/${id}/lessons`),
      ]);
      setCls(classData);
      setLessons(lessonsData);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [id]);

  const loadAllStudents = async () => {
    try {
      const data = await api.get('/students');
      setAllStudents(data);
    } catch {
      // non-critical
    }
  };

  const handleOpenAssignPicker = () => {
    setShowAssignPicker(true);
    setAssignSearch('');
    loadAllStudents();
  };

  const handleAssignStudent = async (studentId: string) => {
    setAssigning(true);
    setError('');
    try {
      await api.post(`/classes/${id}/students/${studentId}/assign`);
      await loadAll();
      await loadAllStudents();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAssigning(false);
    }
  };

  const handleUpdateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/classes/${id}`, classForm);
      setEditingClass(false);
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonForm.title.trim()) return;
    setCreatingLesson(true);
    setError('');
    try {
      const lesson = await api.post(`/classes/${id}/lessons`, lessonForm);
      setLessonForm({ title: '', description: '' });
      setShowLessonForm(false);
      navigate(`/app/lessons/${lesson.id}`);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCreatingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string, title: string) => {
    if (!confirm(`Delete lesson "${title}"?`)) return;
    try {
      await api.delete(`/lessons/${lessonId}`);
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const classStudentIds = new Set(cls?.students.map((cs) => cs.student.id) || []);
  const availableStudents = allStudents.filter((s) => {
    if (classStudentIds.has(s.id)) return false;
    if (!assignSearch) return true;
    const q = assignSearch.toLowerCase();
    return (
      `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
      s.studentCode.toLowerCase().includes(q)
    );
  });

  if (loading) return <CenteredSpinner />;

  if (!cls) {
    return <Banner tone="danger">Class not found.</Banner>;
  }

  return (
    <div>
      <div className="mb-6">
        <Link to="/app/classes" className="btn btn-sm btn-link mb-3 px-0">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to classes
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {editingClass ? (
              <form onSubmit={handleUpdateClass} className="flex flex-wrap items-end gap-2">
                <Input
                  value={classForm.name}
                  onChange={(e) => setClassForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-48 text-lg font-semibold"
                  placeholder="Class name"
                />
                <Input
                  type="number"
                  min={1}
                  max={13}
                  value={classForm.grade}
                  onChange={(e) => setClassForm((f) => ({ ...f, grade: e.target.value }))}
                  className="w-24"
                  placeholder="Grade"
                />
                <Input
                  value={classForm.subject}
                  onChange={(e) => setClassForm((f) => ({ ...f, subject: e.target.value }))}
                  className="w-40"
                  placeholder="Subject"
                />
                <Button type="submit" size="sm" loading={saving}>Save</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setEditingClass(false)}>Cancel</Button>
              </form>
            ) : (
              <>
                <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">{cls.name}</h1>
                <p className="mt-1 inline-flex items-center gap-2 text-sm text-ink-muted">
                  <span>Grade {cls.grade} · {cls.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span>{cls.students.length} students</span>
                  <span aria-hidden="true">·</span>
                  <span>{lessons.length} lessons</span>
                  <button
                    onClick={() => {
                      setClassForm({ name: cls.name, grade: cls.grade, subject: cls.subject });
                      setEditingClass(true);
                    }}
                    className="ml-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold text-lumi-600 hover:bg-lumi-50"
                  >
                    <Edit2 className="h-3 w-3" aria-hidden="true" /> Edit
                  </button>
                </p>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/app/classes/${id}/analytics`} className="btn btn-sm btn-secondary">
              Analytics
            </Link>
            <Button size="sm" variant="secondary" onClick={handleOpenAssignPicker} leadingIcon={<UserPlus className="h-4 w-4" />}>
              Assign student
            </Button>
            <Button
              size="sm"
              onClick={() => setShowLessonForm((v) => !v)}
              leadingIcon={showLessonForm ? <X className="h-4 w-4" /> : <FilePlus className="h-4 w-4" />}
            >
              {showLessonForm ? 'Cancel' : 'New lesson'}
            </Button>
          </div>
        </div>
      </div>

      {error && <Banner tone="danger" className="mb-4">{error}</Banner>}

      {showAssignPicker && (
        <section className="card-padded mb-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-md font-semibold text-ink-primary">Assign existing student to class</h2>
            <button
              onClick={() => setShowAssignPicker(false)}
              className="rounded-md p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink-secondary"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
            <Input
              value={assignSearch}
              onChange={(e) => setAssignSearch(e.target.value)}
              placeholder="Search students by name or code..."
              className="pl-9"
              autoFocus
            />
          </div>
          {availableStudents.length === 0 ? (
            <p className="py-3 text-center text-sm text-ink-muted">
              {assignSearch ? 'No matching students found.' : 'All students are already assigned to this class.'}
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto rounded-md border border-line">
              <ul className="divide-y divide-line">
                {availableStudents.map((s) => (
                  <li key={s.id} className="flex items-center justify-between px-4 py-2.5 transition hover:bg-surface-muted">
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-ink-primary">
                        {s.firstName} {s.lastName}
                      </span>
                      <span className="ml-2 font-mono text-xs text-ink-muted">{s.studentCode}</span>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleAssignStudent(s.id)}
                      disabled={assigning}
                    >
                      Assign
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {showLessonForm && (
        <form onSubmit={handleCreateLesson} className="card-padded mb-6 space-y-4">
          <div>
            <h2 className="text-md font-semibold text-ink-primary">New lesson</h2>
            <p className="mt-0.5 text-sm text-ink-muted">Just a title for now. You'll attach files or text on the next page.</p>
          </div>
          <Field label="Title" htmlFor="lesson-title" required>
            <Input
              id="lesson-title"
              value={lessonForm.title}
              onChange={(e) => setLessonForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. The Water Cycle"
              maxLength={200}
              required
              autoFocus
            />
          </Field>
          <Field label="Short description" htmlFor="lesson-description" help="Optional — one line for your reference">
            <Input
              id="lesson-description"
              value={lessonForm.description}
              onChange={(e) => setLessonForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="One line for your reference"
              maxLength={1000}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" loading={creatingLesson} disabled={!lessonForm.title.trim()} trailingIcon={<ArrowRight className="h-4 w-4" />}>
              Create &amp; add content
            </Button>
          </div>
        </form>
      )}

      {lessons.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No lessons yet"
          description="Click 'New lesson' to upload your first lesson and adapt it for your students."
          action={
            <Button size="sm" onClick={() => setShowLessonForm(true)} leadingIcon={<FilePlus className="h-4 w-4" />}>
              New lesson
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3" aria-label="Lessons">
          {lessons.map((lesson) => (
            <li
              key={lesson.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4 shadow-card transition-shadow hover:shadow-elevated"
            >
              <div className="min-w-0 flex-1">
                <Link
                  to={`/app/lessons/${lesson.id}`}
                  className="font-semibold text-ink-primary hover:text-lumi-700"
                >
                  {lesson.title}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <Badge tone={STATUS_TONE[lesson.status] || 'neutral'}>{lesson.status}</Badge>
                  <span>{new Date(lesson.createdAt).toLocaleDateString()}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lesson._count.adaptations} adaptation{lesson._count.adaptations === 1 ? '' : 's'}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link to={`/app/lessons/${lesson.id}`} className="btn btn-sm btn-secondary">
                  View / edit
                </Link>
                <Link to={`/app/lessons/${lesson.id}/adapt`} className="btn btn-sm btn-primary">
                  Adapt
                </Link>
                <button
                  onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                  className="rounded-md p-1.5 text-ink-subtle transition hover:bg-danger-50 hover:text-danger-600"
                  aria-label={`Delete ${lesson.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
