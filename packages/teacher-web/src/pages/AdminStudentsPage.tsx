import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
  class: { id: string; name: string } | null;
  profiles: { profile: { type: string } }[];
  _count: { events: number };
}

const PROFILE_COLORS: Record<string, string> = {
  DYSLEXIA: 'bg-amber-100 text-amber-700',
  ADHD: 'bg-blue-100 text-blue-700',
  AUTISM: 'bg-purple-100 text-purple-700',
  ESL: 'bg-green-100 text-green-700',
  VISUAL: 'bg-red-100 text-red-700',
  HEARING: 'bg-teal-100 text-teal-700',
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

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" role="status" aria-label="Loading" /></div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Students</h2>
          <p className="text-sm text-gray-500">{students.length} student{students.length !== 1 ? 's' : ''} across all classes</p>
        </div>
        <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search students" placeholder="Search by name, code, or class..." className="px-3 py-2 border rounded-lg text-sm w-64 focus:ring-2 focus:ring-blue-500 outline-none" />
      </div>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg mb-4">{error}</div>}

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-500">{search ? 'No students match your search' : 'No students yet. Add students through the class management page.'}</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Code</th>
                <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Class</th>
                <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Profiles</th>
                <th scope="col" className="text-center px-4 py-3 font-medium text-gray-600">Events</th>
                <th scope="col" className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{s.firstName} {s.lastName}</td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">{s.studentCode}</td>
                  <td className="px-4 py-3 text-gray-500">{s.class?.name || '—'}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1 flex-wrap">
                      {s.profiles.map((p) => (
                        <span key={p.profile.type} className={`text-xs px-2 py-0.5 rounded-full ${PROFILE_COLORS[p.profile.type] || 'bg-gray-100'}`}>{p.profile.type}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center text-gray-500">{s._count.events}</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <Link to={`/app/admin/activity/students/${s.id}`} className="text-blue-600 hover:underline text-xs">Activity</Link>
                    <button onClick={() => handleDelete(s.id, `${s.firstName} ${s.lastName}`)} className="text-red-500 hover:underline text-xs">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
