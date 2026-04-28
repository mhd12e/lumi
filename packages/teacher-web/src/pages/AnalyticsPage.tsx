import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../lib/api';

interface StudentSummary {
  id: string;
  name: string;
  studentCode: string;
  lessonsViewed: number;
  lessonsCompleted: number;
  totalLessons: number;
  completionRate: number;
  feedbackCount: number;
  positiveFeedback: number;
  totalEvents: number;
}

interface ClassEngagement {
  classId: string;
  className: string;
  totalStudents: number;
  totalLessons: number;
  lessons: { id: string; title: string }[];
  students: StudentSummary[];
  summary: { avgCompletionRate: number; totalEvents: number };
}

export function AnalyticsPage() {
  const { classId } = useParams<{ classId: string }>();
  const [data, setData] = useState<ClassEngagement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/analytics/classes/${classId}`)
      .then(setData)
      .catch((e: any) => setError(e.message))
      .finally(() => setLoading(false));
  }, [classId]);

  if (loading) {
    return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" /></div>;
  }

  if (error || !data) {
    return <div className="text-red-500 text-center py-12">{error || 'Failed to load'}</div>;
  }

  return (
    <div>
      <Link to={`/app/classes/${classId}`} className="inline-flex items-center gap-1 text-sm text-lumi-600 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Class
      </Link>
      <h2 className="text-2xl font-semibold text-gray-900 mt-2 mb-1">{data.className} - Analytics</h2>
      <p className="text-sm text-gray-500 mb-6">Engagement and completion tracking</p>

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow-sm border p-5">
          <p className="text-sm text-gray-500">Students</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{data.totalStudents}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-5">
          <p className="text-sm text-gray-500">Lessons</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{data.totalLessons}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-5">
          <p className="text-sm text-gray-500">Avg Completion</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{data.summary.avgCompletionRate}%</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-5">
          <p className="text-sm text-gray-500">Total Events</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{data.summary.totalEvents}</p>
        </div>
      </div>

      {/* Student Engagement Table */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="px-5 py-4 border-b">
          <h3 className="font-medium text-gray-900">Student Engagement</h3>
        </div>
        {data.students.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No student data yet</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Student</th>
                <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Code</th>
                <th scope="col" className="text-center px-4 py-3 font-medium text-gray-600">Viewed</th>
                <th scope="col" className="text-center px-4 py-3 font-medium text-gray-600">Completed</th>
                <th scope="col" className="text-center px-4 py-3 font-medium text-gray-600">Completion</th>
                <th scope="col" className="text-center px-4 py-3 font-medium text-gray-600">Feedback</th>
                <th scope="col" className="text-center px-4 py-3 font-medium text-gray-600">Events</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.students.map((student) => (
                <tr key={student.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{student.name}</td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">{student.studentCode}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={student.lessonsViewed > 0 ? 'text-green-600' : 'text-gray-400'}>
                      {student.lessonsViewed}/{student.totalLessons}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={student.lessonsCompleted > 0 ? 'text-green-600' : 'text-gray-400'}>
                      {student.lessonsCompleted}/{student.totalLessons}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center gap-2 justify-center">
                      <div className="w-16 bg-gray-200 rounded-full h-2">
                        <div
                          className="bg-green-500 h-2 rounded-full"
                          style={{ width: `${student.completionRate}%` }}
                        />
                      </div>
                      <span className="text-xs text-gray-500">{student.completionRate}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {student.feedbackCount > 0 ? (
                      <span className="text-xs">
                        {student.positiveFeedback} pos / {student.feedbackCount} total
                      </span>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center text-gray-500">{student.totalEvents}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
