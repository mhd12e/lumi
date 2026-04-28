import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';

export function TeacherActivityPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { api.get(`/admin/activity/teachers/${id}`).then(setData).catch(() => {}).finally(() => setLoading(false)); }, [id]);

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" /></div>;
  if (!data) return <div className="text-center text-red-500 py-12" role="alert">Teacher not found</div>;

  return (
    <div>
      <Link to="/app/admin/teachers" className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Teachers
      </Link>
      <h2 className="text-2xl font-semibold text-gray-900 mt-2 mb-1">{data.teacher.name}</h2>
      <p className="text-sm text-gray-500 mb-6">{data.teacher.email} &middot; {data.teacher.role}</p>

      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow-sm border p-5"><p className="text-sm text-gray-500">Classes</p><p className="text-3xl font-bold text-gray-900 mt-1">{data.summary.totalClasses}</p></div>
        <div className="bg-white rounded-xl shadow-sm border p-5"><p className="text-sm text-gray-500">Lessons</p><p className="text-3xl font-bold text-gray-900 mt-1">{data.summary.totalLessons}</p></div>
        <div className="bg-white rounded-xl shadow-sm border p-5"><p className="text-sm text-gray-500">Adaptations</p><p className="text-3xl font-bold text-gray-900 mt-1">{data.summary.totalAdaptations}</p></div>
      </div>

      {data.classes.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden mb-6">
          <div className="px-5 py-4 border-b"><h3 className="font-medium text-gray-900">Classes</h3></div>
          <div className="divide-y">
            {data.classes.map((c: any) => (
              <div key={c.id} className="px-5 py-3 flex justify-between">
                <span>{c.name} &mdash; Grade {c.grade}, {c.subject}</span>
                <span className="text-gray-400 text-sm">{c._count.students} students</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {data.lessons.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
          <div className="px-5 py-4 border-b"><h3 className="font-medium text-gray-900">Lessons</h3></div>
          <div className="divide-y">
            {data.lessons.map((l: any) => (
              <div key={l.id} className="px-5 py-3 flex justify-between items-center">
                <div><p className="font-medium text-gray-900">{l.title}</p><p className="text-xs text-gray-400">{new Date(l.createdAt).toLocaleDateString()}</p></div>
                <div className="flex gap-2 items-center"><span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{l.status}</span><span className="text-xs text-gray-400">{l._count.adaptations} adaptations</span></div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
