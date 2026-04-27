import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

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
        <h2 className="text-2xl font-semibold text-gray-900">Classes</h2>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 transition"
        >
          {showCreate ? 'Cancel' : '+ New Class'}
        </button>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>
      )}

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white rounded-xl shadow-sm border p-6 mb-6 space-y-4">
          <h3 className="font-medium text-gray-900">Create New Class</h3>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Class Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
                placeholder="e.g. 8A Science"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Grade</label>
              <input
                type="number"
                min="1"
                max="13"
                value={form.grade}
                onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))}
                className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
                placeholder="e.g. 8"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Subject</label>
              <input
                type="text"
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
                placeholder="e.g. Science"
                required
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 disabled:opacity-50 transition"
          >
            {saving ? 'Creating...' : 'Create Class'}
          </button>
        </form>
      )}

      {classes.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
          <p className="text-lg">No classes yet</p>
          <p className="mt-1 text-sm">Create your first class to get started.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => (
            <div key={cls.id} className="bg-white rounded-xl shadow-sm border p-5 hover:shadow-md transition">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <Link
                    to={`/app/classes/${cls.id}`}
                    className="text-lg font-semibold text-gray-900 hover:text-lumi-600 transition"
                  >
                    {cls.name}
                  </Link>
                  <p className="text-sm text-gray-500">
                    Grade {cls.grade} &middot; {cls.subject}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(cls.id, cls.name)}
                  className="text-gray-400 hover:text-red-500 text-sm transition"
                  title="Delete class"
                >
                  Delete
                </button>
              </div>
              <div className="flex gap-4 text-sm text-gray-500">
                <span>{cls._count.students} students</span>
                <span>{cls._count.lessons} lessons</span>
              </div>
              <p className="text-xs text-gray-400 mt-2">Teacher: {cls.teacher.name}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
