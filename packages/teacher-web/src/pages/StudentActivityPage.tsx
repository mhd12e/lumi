import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';

const EVENT_LABELS: Record<string, string> = { VIEW: 'Viewed', COMPLETE: 'Completed', CHECKPOINT_ANSWER: 'Answered', FEEDBACK: 'Feedback' };

export function StudentActivityPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { api.get(`/admin/activity/students/${id}`).then(setData).catch(() => {}).finally(() => setLoading(false)); }, [id]);

  if (loading) return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" /></div>;
  if (!data) return <div className="text-center text-red-500 py-12" role="alert">Student not found</div>;

  return (
    <div>
      <Link to="/app/admin/students" className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Students
      </Link>
      <h2 className="text-2xl font-semibold text-gray-900 mt-2 mb-1">{data.student.firstName} {data.student.lastName}</h2>
      <p className="text-sm text-gray-500 mb-2">{data.student.studentCode} &middot; {data.student.className || 'No class'}</p>
      <div className="flex gap-2 mb-6">
        {data.student.profiles.map((p: string) => (
          <span key={p} className="text-xs bg-lumi-100 text-lumi-700 px-2 py-0.5 rounded-full">{p}</span>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow-sm border p-5"><p className="text-sm text-gray-500">Viewed</p><p className="text-3xl font-bold text-gray-900 mt-1">{data.summary.lessonsViewed}</p></div>
        <div className="bg-white rounded-xl shadow-sm border p-5"><p className="text-sm text-gray-500">Completed</p><p className="text-3xl font-bold text-gray-900 mt-1">{data.summary.lessonsCompleted}</p></div>
        <div className="bg-white rounded-xl shadow-sm border p-5"><p className="text-sm text-gray-500">Events</p><p className="text-3xl font-bold text-gray-900 mt-1">{data.summary.totalEvents}</p></div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="px-5 py-4 border-b"><h3 className="font-medium text-gray-900">Recent Activity</h3></div>
        {data.recentActivity.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No activity yet</div>
        ) : (
          <div className="divide-y">
            {data.recentActivity.map((a: any, i: number) => (
              <div key={i} className="px-5 py-3 flex justify-between items-center">
                <div><p className="text-sm font-medium text-gray-900">{EVENT_LABELS[a.eventType] || a.eventType}</p><p className="text-xs text-gray-500">{a.lessonTitle} ({a.profileType})</p></div>
                <p className="text-xs text-gray-400">{new Date(a.createdAt).toLocaleDateString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
