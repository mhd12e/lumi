import { Link, useParams } from 'react-router-dom';
import { PrefetchLink } from '../components/PrefetchLink';
import { useAuthStore } from '../stores/auth.store';
import { useClassLessons } from '../lib/queries';
import {
  CheckCircle2,
  Clock,
  Sparkles,
  Volume2,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Target,
} from 'lucide-react';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';

const PROFILE_LABELS: Record<string, string> = {
  DYSLEXIA: 'Dyslexia-friendly',
  ADHD: 'Focus mode',
};

const PROFILE_ICON: Record<string, React.ReactNode> = {
  DYSLEXIA: <BookOpen className="h-4 w-4" />,
  ADHD: <Target className="h-4 w-4" />,
};

const PROFILE_TINT: Record<string, string> = {
  DYSLEXIA: 'bg-warning-50 text-warning-700',
  ADHD:     'bg-info-50    text-info-700',
};

const DEFAULT_LABEL = 'Personalized';

export function ClassLessonsPage() {
  const { classId } = useParams<{ classId: string }>();
  const { student } = useAuthStore();
  const { data: lessons = [], isLoading: loading } = useClassLessons(classId);

  const classInfo = student?.classes?.find((c) => c.classId === classId)?.class;

  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-8">
      {/* Header */}
      <div className="mb-6">
        <PrefetchLink
          to="/"
          className="btn btn-sm btn-secondary mb-4"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to dashboard
        </PrefetchLink>
        <h1 className="text-3xl font-bold tracking-tight text-ink-primary">
          {classInfo?.name ?? 'Class'}
        </h1>
        {classInfo && (
          <p className="mt-1 text-sm font-medium text-ink-muted">
            {classInfo.grade} · {classInfo.subject}
          </p>
        )}
      </div>

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-bold text-ink-primary">Lessons</h2>
        <span className="badge badge-neutral">{lessons.length} total</span>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} padded className="space-y-3 animate-pulse">
              <div className="h-4 w-2/3 rounded bg-line-subtle" />
              <div className="h-3 w-1/3 rounded bg-line-subtle" />
            </Card>
          ))}
        </div>
      ) : lessons.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No lessons yet"
          description="Your teacher will share lessons with you soon."
        />
      ) : (
        <ul className="space-y-3" aria-label="Lessons">
          {lessons.map((lesson) => {
            const tint = PROFILE_TINT[lesson.profileType] || 'bg-surface-muted text-ink-secondary';
            const icon = PROFILE_ICON[lesson.profileType] || <BookOpen className="h-4 w-4" />;
            const isDone = lesson.status === 'completed';
            const isNew  = lesson.status === 'new';

            return (
              <li key={lesson.id}>
                <Link
                  to={`/lesson/${lesson.id}`}
                  className="group block overflow-hidden rounded-xl border border-line bg-surface shadow-card transition-shadow hover:shadow-elevated"
                >
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-1 items-start gap-3">
                        <span className={['flex h-9 w-9 flex-none items-center justify-center rounded-md', tint].join(' ')} aria-hidden="true">
                          {icon}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-bold text-ink-primary">{lesson.lessonTitle}</h3>
                          <p className="mt-0.5 text-xs font-medium text-ink-muted">
                            {PROFILE_LABELS[lesson.profileType] || DEFAULT_LABEL}
                          </p>
                        </div>
                      </div>
                      {isDone && (
                        <span className="badge badge-success">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Done
                        </span>
                      )}
                      {lesson.status === 'in_progress' && (
                        <span className="badge badge-warning">
                          <Clock className="h-3 w-3" aria-hidden="true" /> Active
                        </span>
                      )}
                      {isNew && (
                        <span className="badge badge-info">
                          <Sparkles className="h-3 w-3" aria-hidden="true" /> New
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      {lesson.hasAudio && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted">
                          <Volume2 className="h-3 w-3" aria-hidden="true" /> Audio
                        </span>
                      )}
                      <span className="ml-auto inline-flex items-center gap-1 text-sm font-bold text-lumi-600 group-hover:text-lumi-700">
                        {isDone ? 'Review' : isNew ? 'Start' : 'Continue'}
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
