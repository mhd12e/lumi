import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, FilePlus, Trash2 } from 'lucide-react';
import { api } from '../lib/api';

interface Lesson {
  id: string;
  title: string;
  description: string;
  status: string;
  createdAt: string;
  _count: { adaptations: number; items: number };
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-600',
  ADAPTING: 'bg-purple-100 text-purple-700',
  ADAPTED: 'bg-indigo-100 text-indigo-700',
  DISTRIBUTED: 'bg-emerald-100 text-emerald-700',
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

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <Link to={`/app/classes/${classId}`} className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Class
          </Link>
          <h2 className="text-2xl font-semibold text-gray-900 mt-1">Lessons</h2>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-1.5 bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 transition"
        >
          <FilePlus className="h-4 w-4" aria-hidden="true" />
          {showForm ? 'Cancel' : 'New Lesson'}
        </button>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>}

      {showForm && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl shadow-sm border p-6 mb-6 space-y-4">
          <div>
            <h3 className="font-semibold text-gray-900">New lesson</h3>
            <p className="text-sm text-gray-500 mt-0.5">Just a title for now. You'll add files and text on the next page.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
              placeholder="e.g. Photosynthesis"
              maxLength={200}
              required
              autoFocus
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Short description <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
              placeholder="One line for your reference"
              maxLength={1000}
            />
          </div>
          <button
            type="submit"
            disabled={creating || !form.title.trim()}
            className="inline-flex items-center gap-1.5 bg-lumi-500 text-white px-5 py-2 rounded-xl text-sm font-semibold hover:bg-lumi-600 disabled:opacity-50 transition"
          >
            {creating ? 'Creating...' : (
              <>
                Create &amp; add content
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      )}

      {lessons.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
          <p className="text-lg">No lessons yet</p>
          <p className="mt-1 text-sm">Create a lesson, then attach files (PDF, DOCX, images) or paste text.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {lessons.map((lesson) => {
            const itemCount = lesson._count?.items ?? 0;
            const adaptCount = lesson._count?.adaptations ?? 0;
            return (
              <div key={lesson.id} className="bg-white rounded-xl shadow-sm border p-5 flex justify-between items-start hover:shadow-md transition">
                <div className="flex-1 min-w-0 pr-4">
                  <Link to={`/app/lessons/${lesson.id}`} className="text-lg font-medium text-gray-900 hover:text-lumi-600 transition">
                    {lesson.title}
                  </Link>
                  {lesson.description && (
                    <p className="text-sm text-gray-500 mt-0.5 truncate">{lesson.description}</p>
                  )}
                  <div className="flex items-center gap-3 mt-2 text-xs">
                    <span className={`px-2 py-0.5 rounded-full ${STATUS_COLORS[lesson.status] || 'bg-gray-100'}`}>
                      {lesson.status}
                    </span>
                    <span className="text-gray-400">
                      {itemCount} item{itemCount === 1 ? '' : 's'}
                    </span>
                    <span className="text-gray-400">
                      {adaptCount} adaptation{adaptCount === 1 ? '' : 's'}
                    </span>
                    <span className="text-gray-400">
                      {new Date(lesson.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => handleDelete(lesson.id, lesson.title)}
                  className="inline-flex items-center gap-1 text-gray-400 hover:text-red-500 text-xs"
                  aria-label={`Delete ${lesson.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Delete
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
