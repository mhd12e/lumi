import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../lib/api';
import { Search, UserPlus, X, Trash2, ArrowLeft } from 'lucide-react';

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
  status: string;
  createdAt: string;
  _count: { adaptations: number };
}

const STATUS_COLORS: Record<string, string> = {
  UPLOADED: 'bg-yellow-100 text-yellow-700',
  EXTRACTING: 'bg-lumi-100 text-lumi-700',
  EXTRACTED: 'bg-green-100 text-green-700',
  ADAPTING: 'bg-purple-100 text-purple-700',
  ADAPTED: 'bg-indigo-100 text-indigo-700',
  DISTRIBUTED: 'bg-emerald-100 text-emerald-700',
};

export function ClassDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [cls, setCls] = useState<ClassDetail | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingClass, setEditingClass] = useState(false);
  const [classForm, setClassForm] = useState({ name: '', grade: '', subject: '' });

  // Assign student picker state
  const [showAssignPicker, setShowAssignPicker] = useState(false);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [assignSearch, setAssignSearch] = useState('');
  const [assigning, setAssigning] = useState(false);

  // Lesson upload state
  const [showLessonForm, setShowLessonForm] = useState(false);
  const [lessonTab, setLessonTab] = useState<'upload' | 'paste'>('upload');
  const [uploading, setUploading] = useState(false);
  const [pasteForm, setPasteForm] = useState({ title: '', text: '' });
  const lessonFileRef = useRef<HTMLInputElement>(null);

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

  const handleLessonUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('classId', id!);
      const res = await fetch('/api/lessons/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Upload failed');
      setShowLessonForm(false);
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUploading(false);
      if (lessonFileRef.current) lessonFileRef.current.value = '';
    }
  };

  const handleLessonPaste = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    setError('');
    try {
      await api.post('/lessons/text', { classId: id, ...pasteForm });
      setPasteForm({ title: '', text: '' });
      setShowLessonForm(false);
      await loadAll();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUploading(false);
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

  // Get students not already in this class for the picker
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

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" />
      </div>
    );
  }

  if (!cls) {
    return <div className="text-center text-red-500 py-12" role="alert">Class not found</div>;
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <Link to="/app/classes" className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline mb-2">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Classes
        </Link>
        <div className="flex justify-between items-start">
          <div>
            {editingClass ? (
              <form onSubmit={handleUpdateClass} className="flex gap-2 items-end">
                <input
                  value={classForm.name}
                  onChange={(e) => setClassForm((f) => ({ ...f, name: e.target.value }))}
                  className="px-2 py-1 border rounded text-lg font-semibold"
                  placeholder="Class name"
                />
                <input
                  type="number"
                  min={1}
                  max={13}
                  value={classForm.grade}
                  onChange={(e) => setClassForm((f) => ({ ...f, grade: e.target.value }))}
                  className="px-2 py-1 border rounded w-20"
                  placeholder="Grade"
                />
                <input
                  value={classForm.subject}
                  onChange={(e) => setClassForm((f) => ({ ...f, subject: e.target.value }))}
                  className="px-2 py-1 border rounded"
                  placeholder="Subject"
                />
                <button type="submit" disabled={saving} className="text-sm bg-lumi-500 text-white px-3 py-1.5 rounded">
                  Save
                </button>
                <button type="button" onClick={() => setEditingClass(false)} className="text-sm text-gray-500">
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <h2 className="text-2xl font-semibold text-gray-900">{cls.name}</h2>
                <p className="text-gray-500">
                  Grade {cls.grade} &middot; {cls.subject} &middot; {cls.students.length} students &middot; {lessons.length} lessons
                  <button
                    onClick={() => {
                      setClassForm({ name: cls.name, grade: cls.grade, subject: cls.subject });
                      setEditingClass(true);
                    }}
                    className="ml-2 text-lumi-600 text-sm hover:underline"
                  >
                    Edit
                  </button>
                </p>
              </>
            )}
          </div>
          <div className="flex gap-2">
            <Link
              to={`/app/classes/${id}/analytics`}
              className="border border-gray-300 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition"
            >
              Analytics
            </Link>
            <button
              onClick={handleOpenAssignPicker}
              className="flex items-center gap-1.5 border border-gray-300 text-gray-700 px-4 py-2 rounded-xl text-sm font-medium hover:bg-gray-50 transition"
            >
              <UserPlus className="size-4" />
              Assign Student
            </button>
            <button
              onClick={() => setShowLessonForm((v) => !v)}
              className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 transition"
            >
              {showLessonForm ? 'Cancel' : '+ New Lesson'}
            </button>
          </div>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>}

      {/* Assign student picker */}
      {showAssignPicker && (
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-medium text-gray-900">Assign Existing Student to Class</h3>
            <button onClick={() => setShowAssignPicker(false)} className="text-gray-400 hover:text-gray-600">
              <X className="size-5" />
            </button>
          </div>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
            <input
              value={assignSearch}
              onChange={(e) => setAssignSearch(e.target.value)}
              placeholder="Search students by name or code..."
              className="w-full pl-9 pr-3 py-2 border rounded-xl text-sm focus:ring-2 focus:ring-lumi-500 outline-none"
              autoFocus
            />
          </div>
          {availableStudents.length === 0 ? (
            <p className="text-sm text-gray-500 py-3 text-center">
              {assignSearch ? 'No matching students found.' : 'All students are already assigned to this class.'}
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto border rounded-xl divide-y">
              {availableStudents.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50"
                >
                  <div>
                    <span className="text-sm font-medium text-gray-900">
                      {s.firstName} {s.lastName}
                    </span>
                    <span className="ml-2 text-xs text-gray-500 font-mono">{s.studentCode}</span>
                  </div>
                  <button
                    onClick={() => handleAssignStudent(s.id)}
                    disabled={assigning}
                    className="text-xs bg-lumi-500 text-white px-3 py-1 rounded hover:bg-lumi-600 disabled:opacity-50 transition"
                  >
                    Assign
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Lesson upload form */}
      {showLessonForm && (
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
          <div className="flex gap-2 mb-4">
            <button onClick={() => setLessonTab('upload')} className={`px-3 py-1.5 rounded-xl text-sm font-medium ${lessonTab === 'upload' ? 'bg-lumi-100 text-lumi-700' : 'text-gray-600 hover:bg-gray-100'}`}>
              Upload File
            </button>
            <button onClick={() => setLessonTab('paste')} className={`px-3 py-1.5 rounded-xl text-sm font-medium ${lessonTab === 'paste' ? 'bg-lumi-100 text-lumi-700' : 'text-gray-600 hover:bg-gray-100'}`}>
              Paste Text
            </button>
          </div>

          {lessonTab === 'upload' ? (
            <div>
              <input
                ref={lessonFileRef}
                type="file"
                accept=".pdf,.doc,.docx,.rtf,.odt,.ppt,.pptx,.xls,.xlsx,.csv,.tsv,.txt,.md,.html,.json,.xml,.jpg,.jpeg,.png"
                onChange={handleLessonUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => lessonFileRef.current?.click()}
                disabled={uploading}
                className="w-full border-2 border-dashed border-gray-300 rounded-xl p-12 text-center cursor-pointer hover:border-lumi-400 hover:bg-lumi-50 transition disabled:opacity-50"
              >
                {uploading ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" />
                    <p className="text-gray-600">Uploading and extracting…</p>
                  </div>
                ) : (
                  <>
                    <p className="text-gray-600 text-lg font-medium">Drop a file here or click to upload</p>
                    <p className="text-gray-400 text-sm mt-1">PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, image, etc.</p>
                  </>
                )}
              </button>
            </div>
          ) : (
            <form onSubmit={handleLessonPaste} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Lesson Title</label>
                <input
                  value={pasteForm.title}
                  onChange={(e) => setPasteForm((f) => ({ ...f, title: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
                  placeholder="e.g. Photosynthesis"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Lesson Content</label>
                <textarea
                  value={pasteForm.text}
                  onChange={(e) => setPasteForm((f) => ({ ...f, text: e.target.value }))}
                  className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none h-48 font-mono text-sm"
                  placeholder="Paste your lesson text here..."
                  required
                />
              </div>
              <button type="submit" disabled={uploading} className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 disabled:opacity-50 transition">
                {uploading ? 'Creating…' : 'Create Lesson'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Lessons list */}
      <div className="space-y-3">
        {lessons.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
            <p className="text-lg">No lessons yet</p>
            <p className="mt-1 text-sm">Click "+ New Lesson" to upload your first lesson and adapt it for your students.</p>
          </div>
        ) : (
          lessons.map((lesson) => (
            <div key={lesson.id} className="bg-white rounded-xl shadow-sm border p-5 flex justify-between items-center hover:shadow-md transition">
              <div className="flex-1 min-w-0">
                <Link to={`/app/lessons/${lesson.id}`} className="text-lg font-medium text-gray-900 hover:text-lumi-600 transition">
                  {lesson.title}
                </Link>
                <div className="flex items-center gap-3 mt-1">
                  <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[lesson.status] || 'bg-gray-100'}`}>
                    {lesson.status}
                  </span>
                  <span className="text-xs text-gray-400">
                    {new Date(lesson.createdAt).toLocaleDateString()}
                  </span>
                  <span className="text-xs text-gray-400">
                    {lesson._count.adaptations} adaptation{lesson._count.adaptations === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to={`/app/lessons/${lesson.id}`}
                  className="text-sm border border-gray-300 text-gray-700 px-3 py-1.5 rounded-xl hover:bg-gray-50 transition"
                >
                  View / Edit
                </Link>
                <Link
                  to={`/app/lessons/${lesson.id}/adapt`}
                  className="text-sm bg-lumi-500 text-white px-3 py-1.5 rounded-xl hover:bg-lumi-600 transition"
                >
                  Adapt
                </Link>
                <button
                  onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                  className="text-gray-400 hover:text-red-500 p-1.5"
                  aria-label={`Delete ${lesson.title}`}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
