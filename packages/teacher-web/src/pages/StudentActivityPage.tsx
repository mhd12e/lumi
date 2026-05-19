import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Eye, CheckCircle2, Activity } from 'lucide-react';
import { api } from '../lib/api';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Banner } from '../components/ui/Banner';
import { CenteredSpinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';

const EVENT_LABELS: Record<string, string> = { VIEW: 'Viewed', COMPLETE: 'Completed', CHECKPOINT_ANSWER: 'Answered', FEEDBACK: 'Feedback' };

function StatTile({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number }) {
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

export function StudentActivityPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { api.get(`/admin/activity/students/${id}`).then(setData).catch(() => {}).finally(() => setLoading(false)); }, [id]);

  if (loading) return <CenteredSpinner />;
  if (!data) return <Banner tone="danger">Student not found.</Banner>;

  return (
    <div>
      <Link to="/app/admin/students" className="btn btn-sm btn-link px-0">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to students
      </Link>
      <h1 className="mb-1 mt-2 text-2xl font-semibold tracking-tight text-ink-primary">{data.student.firstName} {data.student.lastName}</h1>
      <p className="mb-2 text-sm text-ink-muted">
        <span className="font-mono">{data.student.studentCode}</span>
        {' · '}
        {data.student.className || 'No class'}
      </p>
      <div className="mb-6 flex flex-wrap gap-2">
        {data.student.profiles.map((p: string) => (
          <Badge key={p} tone="info">{p}</Badge>
        ))}
      </div>

      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <StatTile icon={Eye} label="Viewed" value={data.summary.lessonsViewed} />
        <StatTile icon={CheckCircle2} label="Completed" value={data.summary.lessonsCompleted} />
        <StatTile icon={Activity} label="Events" value={data.summary.totalEvents} />
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-md font-semibold text-ink-primary">Recent activity</h2>
        </div>
        {data.recentActivity.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-5 w-5" />}
            title="No activity yet"
            description="Events will appear here once the student opens a lesson."
          />
        ) : (
          <ul className="divide-y divide-line">
            {data.recentActivity.map((a: any, i: number) => (
              <li key={i} className="flex items-center justify-between px-5 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-primary">{EVENT_LABELS[a.eventType] || a.eventType}</p>
                  <p className="text-xs text-ink-muted">{a.lessonTitle} <span className="text-ink-subtle">({a.profileType})</span></p>
                </div>
                <time className="flex-none text-xs font-medium text-ink-subtle tabular-nums">
                  {new Date(a.createdAt).toLocaleDateString()}
                </time>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
