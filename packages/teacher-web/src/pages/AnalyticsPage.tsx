import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Users, BookOpen, BarChart3, Activity } from 'lucide-react';
import { api } from '../lib/api';
import { Card } from '../components/ui/Card';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';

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

function StatTile({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string | number }) {
  return (
    <Card padded className="flex items-center gap-4">
      <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-lumi-50 text-lumi-700" aria-hidden="true">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-muted">{label}</p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums text-ink-primary">{value}</p>
      </div>
    </Card>
  );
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

  if (loading) return <CenteredSpinner />;

  if (error || !data) {
    return <Banner tone="danger">{error || 'Failed to load analytics.'}</Banner>;
  }

  return (
    <div>
      <Link to={`/app/classes/${classId}`} className="btn btn-sm btn-link px-0">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to class
      </Link>
      <h1 className="mb-1 mt-2 text-2xl font-semibold tracking-tight text-ink-primary">{data.className} — Analytics</h1>
      <p className="mb-6 text-sm text-ink-muted">Engagement and completion tracking</p>

      <div className="mb-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={Users} label="Students" value={data.totalStudents} />
        <StatTile icon={BookOpen} label="Lessons" value={data.totalLessons} />
        <StatTile icon={BarChart3} label="Avg completion" value={`${data.summary.avgCompletionRate}%`} />
        <StatTile icon={Activity} label="Total events" value={data.summary.totalEvents} />
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-md font-semibold text-ink-primary">Student engagement</h2>
        </div>
        {data.students.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="No student data yet"
            description="Engagement will appear here once students start opening lessons."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-surface-subtle">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Student</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">Code</th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted">Viewed</th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted">Completed</th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted">Completion</th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted">Feedback</th>
                  <th scope="col" className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wide text-ink-muted">Events</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.students.map((student) => (
                  <tr key={student.id} className="transition hover:bg-surface-subtle">
                    <td className="px-4 py-3 font-semibold text-ink-primary">{student.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted">{student.studentCode}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={student.lessonsViewed > 0 ? 'font-semibold text-success-700' : 'text-ink-subtle'}>
                        {student.lessonsViewed}/{student.totalLessons}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={student.lessonsCompleted > 0 ? 'font-semibold text-success-700' : 'text-ink-subtle'}>
                        {student.lessonsCompleted}/{student.totalLessons}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <div className="h-2 w-16 rounded-full bg-line-subtle" aria-hidden="true">
                          <div
                            className="h-2 rounded-full bg-success-500"
                            style={{ width: `${student.completionRate}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium tabular-nums text-ink-muted">{student.completionRate}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {student.feedbackCount > 0 ? (
                        <span className="text-xs">
                          {student.positiveFeedback} pos / {student.feedbackCount} total
                        </span>
                      ) : (
                        <span className="text-ink-subtle">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums text-ink-muted">{student.totalEvents}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
