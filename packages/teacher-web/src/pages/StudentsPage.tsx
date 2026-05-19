import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Trash2, ChevronRight, X, FileText, Users } from 'lucide-react';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/auth.store';
import { Button } from '../components/ui/Button';
import { Input, Field } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';

interface ClassEnrollment {
  studentId: string;
  classId: string;
  class: { id: string; name: string };
}

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
  l1Language: string | null;
  classes: ClassEnrollment[];
  profiles: { profile: { type: string } }[];
}

interface SchoolClass {
  id: string;
  name: string;
  grade: string;
  subject: string;
}

const PROFILE_TYPES = ['DYSLEXIA', 'ADHD'];
const PROFILE_TONE: Record<string, 'warning' | 'info' | 'neutral'> = {
  DYSLEXIA: 'warning',
  ADHD: 'info',
};

export function StudentsPage() {
  const { user } = useAuthStore();
  const [students, setStudents] = useState<Student[]>([]);
  const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [studentForm, setStudentForm] = useState({
    firstName: '',
    lastName: '',
    pin: '1234',
  });

  const loadStudents = async () => {
    try {
      const data = await api.get('/students');
      setStudents(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const loadClasses = async () => {
    try {
      const data = await api.get('/classes');
      setAllClasses(data);
    } catch {
      // non-critical
    }
  };

  useEffect(() => {
    loadStudents();
    loadClasses();
  }, []);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/students', studentForm);
      setStudentForm({ firstName: '', lastName: '', pin: '1234' });
      setShowAddForm(false);
      await loadStudents();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = async (id: string, name: string) => {
    if (!confirm(`Delete student "${name}"? All their progress and data will be removed.`)) return;
    try {
      await api.delete(`/students/${id}`);
      if (selectedStudent?.id === id) setSelectedStudent(null);
      await loadStudents();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleAssignClass = async (studentId: string, classId: string) => {
    try {
      await api.post(`/classes/${classId}/students/${studentId}/assign`);
      await loadStudents();
      refreshSelectedStudent(studentId);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleUnassignClass = async (studentId: string, classId: string) => {
    try {
      await api.delete(`/classes/${classId}/students/${studentId}/unassign`);
      await loadStudents();
      refreshSelectedStudent(studentId);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleAssignProfile = async (studentId: string, profileType: string) => {
    try {
      await api.post(`/students/${studentId}/profiles`, { profileType });
      await loadStudents();
      refreshSelectedStudent(studentId);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleRemoveProfile = async (studentId: string, profileType: string) => {
    try {
      await api.delete(`/students/${studentId}/profiles/${profileType}`);
      await loadStudents();
      refreshSelectedStudent(studentId);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const refreshSelectedStudent = (studentId: string) => {
    setStudents((prev) => {
      const updated = prev.find((s) => s.id === studentId);
      if (updated) setSelectedStudent(updated);
      return prev;
    });
  };

  useEffect(() => {
    if (selectedStudent) {
      const updated = students.find((s) => s.id === selectedStudent.id);
      if (updated) setSelectedStudent(updated);
      else setSelectedStudent(null);
    }
  }, [students]);

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    return (
      !q ||
      `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
      s.studentCode.toLowerCase().includes(q)
    );
  });

  if (loading) return <CenteredSpinner />;

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Students</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {students.length} student{students.length !== 1 ? 's' : ''} in your school
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" aria-hidden="true" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search students"
              placeholder="Search by name or code..."
              className="w-64 pl-9"
            />
          </div>
          <Button
            size="sm"
            onClick={() => setShowAddForm(!showAddForm)}
            leadingIcon={showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            variant={showAddForm ? 'secondary' : 'primary'}
          >
            {showAddForm ? 'Cancel' : 'Add student'}
          </Button>
        </div>
      </header>

      {error && <Banner tone="danger" className="mb-4">{error}</Banner>}

      {showAddForm && (
        <form onSubmit={handleAddStudent} className="card-padded mb-6 space-y-4">
          <h2 className="text-md font-semibold text-ink-primary">Add student</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="First name" htmlFor="student-first" required>
              <Input
                id="student-first"
                value={studentForm.firstName}
                onChange={(e) => setStudentForm((f) => ({ ...f, firstName: e.target.value }))}
                required
              />
            </Field>
            <Field label="Last name" htmlFor="student-last" required>
              <Input
                id="student-last"
                value={studentForm.lastName}
                onChange={(e) => setStudentForm((f) => ({ ...f, lastName: e.target.value }))}
                required
              />
            </Field>
            <Field label="PIN" htmlFor="student-pin" help="4 digits" required>
              <Input
                id="student-pin"
                type="text"
                inputMode="numeric"
                value={studentForm.pin}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setStudentForm((f) => ({ ...f, pin: v }));
                }}
                className="text-center font-mono tracking-widest"
                maxLength={4}
                pattern="\d{4}"
                placeholder="1234"
                required
              />
            </Field>
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>Add student</Button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-6">
        <div className={`${selectedStudent ? 'flex-1 lg:basis-2/3' : 'w-full'} min-w-0 transition-all`}>
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Users className="h-5 w-5" />}
              title={search ? 'No matches' : 'No students yet'}
              description={search ? 'Try a different search term.' : 'Click "Add student" to create one.'}
            />
          ) : (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-line bg-surface-subtle">
                    <tr>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Name</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Code</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Classes</th>
                      <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Profiles</th>
                      <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-ink-muted">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filtered.map((s) => (
                      <tr
                        key={s.id}
                        className={`cursor-pointer transition hover:bg-surface-subtle ${selectedStudent?.id === s.id ? 'bg-lumi-50' : ''}`}
                        onClick={() => setSelectedStudent(s)}
                      >
                        <td className="px-4 py-3 font-semibold text-ink-primary">
                          <div className="flex items-center gap-2">
                            {s.firstName} {s.lastName}
                            <ChevronRight className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ink-muted">{s.studentCode}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {s.classes.length > 0 ? (
                              s.classes.map((c) => (
                                <Badge key={c.classId} tone="neutral">{c.class.name}</Badge>
                              ))
                            ) : (
                              <span className="text-xs text-ink-subtle">None</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {s.profiles.length > 0 ? (
                              s.profiles.map((p) => (
                                <Badge key={p.profile.type} tone={PROFILE_TONE[p.profile.type] || 'neutral'}>
                                  {p.profile.type}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-ink-subtle">None</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-3">
                            {user?.role === 'ADMIN' && (
                              <Link
                                to={`/app/admin/activity/students/${s.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="text-xs font-semibold text-lumi-600 hover:underline"
                              >
                                Activity
                              </Link>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteStudent(s.id, `${s.firstName} ${s.lastName}`);
                              }}
                              className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold text-ink-subtle hover:bg-danger-50 hover:text-danger-600"
                              aria-label={`Delete ${s.firstName} ${s.lastName}`}
                            >
                              <Trash2 className="h-3 w-3" />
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
          )}
        </div>

        {selectedStudent && (
          <aside className="w-full lg:w-80 lg:flex-none">
            <div className="card-padded sticky top-4 space-y-5">
              <div className="flex items-start justify-between">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-ink-primary">
                    {selectedStudent.firstName} {selectedStudent.lastName}
                  </h2>
                  <p className="font-mono text-xs text-ink-muted">{selectedStudent.studentCode}</p>
                </div>
                <button
                  onClick={() => setSelectedStudent(null)}
                  aria-label="Close student details"
                  className="rounded-md p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink-secondary"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <Link
                to={`/app/students/${selectedStudent.id}`}
                className="group flex items-center justify-between rounded-lg border border-lumi-200 bg-lumi-50 px-4 py-3 text-lumi-700 transition hover:bg-lumi-100"
              >
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  Docs &amp; notes
                </span>
                <ChevronRight className="h-4 w-4 text-lumi-500 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>

              <div>
                <p className="field-label">L1 language</p>
                <p className="mt-0.5 rounded-md border border-line bg-surface-subtle px-3 py-2 text-sm text-ink-secondary">English</p>
              </div>

              <div>
                <p className="field-label mb-2">Classes</p>
                <div className="space-y-2">
                  {allClasses.map((cls) => {
                    const assigned = selectedStudent.classes.some((c) => c.classId === cls.id);
                    return (
                      <div
                        key={cls.id}
                        className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
                          assigned ? 'border-lumi-200 bg-lumi-50' : 'border-line'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${assigned ? 'bg-lumi-500' : 'bg-ink-subtle/40'}`} aria-hidden="true" />
                          <span className={assigned ? 'font-semibold text-ink-primary' : 'text-ink-muted'}>
                            {cls.name}
                          </span>
                        </div>
                        <button
                          onClick={() =>
                            assigned
                              ? handleUnassignClass(selectedStudent.id, cls.id)
                              : handleAssignClass(selectedStudent.id, cls.id)
                          }
                          className={`rounded-md px-2 py-0.5 text-xs font-semibold transition ${
                            assigned
                              ? 'text-danger-600 hover:bg-danger-50'
                              : 'text-lumi-600 hover:bg-lumi-100'
                          }`}
                        >
                          {assigned ? 'Remove' : 'Assign'}
                        </button>
                      </div>
                    );
                  })}
                  {allClasses.length === 0 && (
                    <p className="text-xs text-ink-subtle">No classes available.</p>
                  )}
                </div>
              </div>

              <div>
                <p className="field-label mb-2">Learner profiles</p>
                <div className="space-y-2">
                  {PROFILE_TYPES.map((type) => {
                    const assigned = selectedStudent.profiles.find((p) => p.profile.type === type);
                    return (
                      <div
                        key={type}
                        className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
                          assigned ? 'border-lumi-200 bg-lumi-50' : 'border-line'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${assigned ? 'bg-lumi-500' : 'bg-ink-subtle/40'}`} aria-hidden="true" />
                          <span className={assigned ? 'font-semibold text-ink-primary' : 'text-ink-muted'}>
                            {type}
                          </span>
                        </div>
                        <button
                          onClick={() =>
                            assigned
                              ? handleRemoveProfile(selectedStudent.id, type)
                              : handleAssignProfile(selectedStudent.id, type)
                          }
                          className={`rounded-md px-2 py-0.5 text-xs font-semibold transition ${
                            assigned
                              ? 'text-danger-600 hover:bg-danger-50'
                              : 'text-lumi-600 hover:bg-lumi-100'
                          }`}
                        >
                          {assigned ? 'Remove' : 'Assign'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
