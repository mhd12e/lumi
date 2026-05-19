import { useProgress } from '../lib/queries';
import { Flame, CheckCircle2, BookOpen, Activity } from 'lucide-react';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';

const EVENT_TONE: Record<string, string> = {
  'Opened':             'bg-info-500',
  'Completed':          'bg-lumi-500',
  'Answered checkpoint':'bg-warning-500',
  'Gave feedback':      'bg-info-500',
};

export function ProgressPage() {
  const { data: progress, isLoading: loading } = useProgress();

  if (loading) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="mb-8 h-8 w-48 animate-pulse rounded bg-line-subtle" />
        <div className="mb-8 grid grid-cols-2 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} padded className="h-32 animate-pulse">
              <div className="h-full w-full rounded bg-line-subtle" />
            </Card>
          ))}
        </div>
        <Card padded className="h-48 animate-pulse">
          <div className="h-full w-full rounded bg-line-subtle" />
        </Card>
      </main>
    );
  }

  const stats = [
    { Icon: Flame,        value: progress?.streak       || 0, label: 'Day streak'    },
    { Icon: CheckCircle2, value: progress?.completed    || 0, label: 'Lessons done'  },
    { Icon: BookOpen,     value: progress?.inProgress   || 0, label: 'In progress'   },
    { Icon: Activity,     value: progress?.totalLessons || 0, label: 'Total lessons' },
  ];

  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-8 text-3xl font-bold tracking-tight text-ink-primary">My progress</h1>

      <div className="mb-8 grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <Card key={s.label} padded className="flex flex-col items-center gap-2 text-center">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-lumi-50 text-lumi-700" aria-hidden="true">
              <s.Icon className="h-5 w-5" />
            </span>
            <p className="text-3xl font-bold tabular-nums text-ink-primary">{s.value}</p>
            <p className="text-sm font-semibold text-ink-muted">{s.label}</p>
          </Card>
        ))}
      </div>

      {/* Encouragement */}
      {progress && progress.streak > 0 && (
        <div className="mb-8 rounded-xl border border-lumi-300 bg-gradient-to-br from-lumi-500 to-lumi-600 px-6 py-5 text-center text-white shadow-card">
          <Flame className="mx-auto mb-2 h-7 w-7 text-warning-50" aria-hidden="true" />
          <p className="text-xl font-bold">
            {progress.streak >= 7
              ? 'Amazing! A whole week of learning'
              : progress.streak >= 3
              ? 'Great job keeping it up'
              : 'Nice start — keep going'}
          </p>
          <p className="mt-1 text-sm font-medium text-lumi-100">
            {progress.streak} day{progress.streak !== 1 ? 's' : ''} in a row
          </p>
        </div>
      )}

      {/* Recent Activity */}
      <Card>
        <div className="flex items-center gap-2 border-b border-line px-5 py-3">
          <Activity className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          <h2 className="text-md font-bold text-ink-primary">Recent activity</h2>
        </div>
        {!progress?.recentActivity?.length ? (
          <EmptyState
            icon={<BookOpen className="h-5 w-5" />}
            title="No activity yet"
            description="Start a lesson and your progress will show up here."
          />
        ) : (
          <ul className="divide-y divide-line" aria-label="Activity log">
            {progress.recentActivity.map((activity) => {
              const dot = EVENT_TONE[activity.event] || 'bg-ink-subtle';
              return (
                <li key={activity.id} className="flex items-center justify-between px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span className={['h-2.5 w-2.5 flex-none rounded-full', dot].join(' ')} aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-ink-primary">{activity.event}</p>
                      <p className="text-xs text-ink-muted">{activity.lessonTitle}</p>
                    </div>
                  </div>
                  <time className="flex-none text-xs font-medium text-ink-subtle tabular-nums">
                    {new Date(activity.date).toLocaleDateString()}
                  </time>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </main>
  );
}
