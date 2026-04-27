import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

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

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" /></div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Teachers</h2>
          <p className="text-sm text-gray-500">{teachers.length} teacher{teachers.length !== 1 ? 's' : ''} in your school</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 transition">
          {showAdd ? 'Cancel' : '+ Add Teacher'}
        </button>
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>}

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white rounded-xl shadow-sm border p-6 mb-6 space-y-4">
          <h3 className="font-medium text-gray-900">Add New Teacher</h3>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input value={form.name} onChange={(e) => setForm(f => ({...f, name: e.target.value}))} className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm(f => ({...f, email: e.target.value}))} className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none" required />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input type="password" value={form.password} onChange={(e) => setForm(f => ({...f, password: e.target.value}))} className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none" required minLength={8} />
            </div>
          </div>
          <button type="submit" disabled={saving} className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 disabled:opacity-50 transition">
            {saving ? 'Adding...' : 'Add Teacher'}
          </button>
        </form>
      )}

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
              <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
              <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Role</th>
              <th scope="col" className="text-center px-4 py-3 font-medium text-gray-600">Classes</th>
              <th scope="col" className="text-center px-4 py-3 font-medium text-gray-600">Lessons</th>
              <th scope="col" className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {teachers.map((t) => (
              <tr key={t.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{t.name}</td>
                <td className="px-4 py-3 text-gray-500">{t.email}</td>
                <td className="px-4 py-3">
                  <button onClick={() => handleRoleToggle(t.id, t.role)} className={`text-xs px-2 py-0.5 rounded-full cursor-pointer hover:opacity-80 ${t.role === 'ADMIN' ? 'bg-purple-100 text-purple-700' : 'bg-lumi-100 text-lumi-700'}`}>
                    {t.role}
                  </button>
                </td>
                <td className="px-4 py-3 text-center text-gray-500">{t._count.classes}</td>
                <td className="px-4 py-3 text-center text-gray-500">{t._count.lessons}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <Link to={`/app/admin/activity/teachers/${t.id}`} className="text-lumi-600 hover:underline text-xs">Activity</Link>
                  <button onClick={() => handleDelete(t.id, t.name)} className="text-red-500 hover:underline text-xs">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
