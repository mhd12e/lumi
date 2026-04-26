import { Link, useParams } from 'react-router-dom';
import { PrefetchLink } from '../components/PrefetchLink';
import { useAuthStore } from '../stores/auth.store';
import { useClassLessons } from '../lib/queries';
import { cn } from '../lib/cn';
import {
  CheckCircle2,
  Clock,
  Sparkles,
  Volume2,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Brain,
  Languages,
  Eye,
  Ear,
  Target,
} from 'lucide-react';

interface LessonItem {
  id: string;
  lessonTitle: string;
  profileType: string;
  status: 'new' | 'in_progress' | 'completed';
  hasAudio: boolean;
  feedbackGiven: boolean;
  createdAt: string;
}

const PROFILE_LABELS: Record<string, string> = {
  DYSLEXIA: 'Dyslexia-friendly',
  ADHD: 'Focus mode',
  AUTISM: 'Structured view',
  ESL: 'Language support',
  VISUAL: 'Screen reader',
  HEARING: 'Visual-first',
};

const PROFILE_ICON: Record<string, React.ReactNode> = {
  DYSLEXIA: <BookOpen size={18} />,
  ADHD: <Target size={18} />,
  AUTISM: <Brain size={18} />,
  ESL: <Languages size={18} />,
  VISUAL: <Eye size={18} />,
  HEARING: <Ear size={18} />,
};

const PROFILE_COLOR: Record<string, string> = {
  DYSLEXIA: 'bg-amber-500',
  ADHD: 'bg-blue-500',
  AUTISM: 'bg-purple-500',
  ESL: 'bg-emerald-500',
  VISUAL: 'bg-red-500',
  HEARING: 'bg-teal-500',
};

export function ClassLessonsPage() {
  const { classId } = useParams<{ classId: string }>();
  const { student } = useAuthStore();
  const { data: lessons = [], isLoading: loading } = useClassLessons(classId);

  const classInfo = student?.classes?.find((c) => c.classId === classId)?.class;

  return (
      <main id="main-content" className="max-w-3xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="mb-6">
          <PrefetchLink
            to="/"
            className="clay-btn inline-flex items-center gap-1 text-sm font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 mb-3 hover:bg-emerald-100"
          >
            <ArrowLeft size={14} /> Back to Dashboard
          </PrefetchLink>
          <h2 className="text-3xl font-black text-gray-900">
            {classInfo?.name ?? 'Class'}
          </h2>
          {classInfo && (
            <p className="text-sm text-gray-500 font-medium mt-1">
              {classInfo.grade} &middot; {classInfo.subject}
            </p>
          )}
        </div>

        {/* Lessons header */}
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-black text-gray-900">Lessons</h3>
          <span className="text-xs font-bold text-gray-400 clay-sm px-2 py-1">
            {lessons.length} total
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="clay p-4 space-y-3">
                <div className="h-4 w-2/3 rounded bg-gray-200 animate-pulse" />
                <div className="h-3 w-1/3 rounded bg-gray-200 animate-pulse" />
              </div>
            ))}
          </div>
        ) : lessons.length === 0 ? (
          <div className="clay p-10 text-center">
            <BookOpen size={48} className="mx-auto text-gray-300 mb-3" />
            <p className="text-lg font-bold text-gray-900">No lessons yet</p>
            <p className="text-sm text-gray-500 mt-1">
              Your teacher will share lessons with you soon!
            </p>
          </div>
        ) : (
          <ul className="space-y-3" aria-label="Lessons">
            {lessons.map((lesson) => {
              const color = PROFILE_COLOR[lesson.profileType] || 'bg-gray-500';
              const icon = PROFILE_ICON[lesson.profileType] || <BookOpen size={18} />;
              const isDone = lesson.status === 'completed';
              const isNew = lesson.status === 'new';

              return (
                <li key={lesson.id} className="list-none">
                  <Link
                    to={`/lesson/${lesson.id}`}
                    className="block clay clay-press overflow-hidden"
                  >
                    <div className="flex items-stretch">
                      <div className={cn('w-1.5', color)} />
                      <div className="flex-1 p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-3">
                            <div
                              className={cn(
                                'size-10 rounded-xl flex items-center justify-center text-white shrink-0',
                                color,
                              )}
                              style={{ boxShadow: '3px 3px 0px rgba(0,0,0,0.15)' }}
                            >
                              {icon}
                            </div>
                            <div>
                              <h4 className="font-bold text-gray-900">
                                {lesson.lessonTitle}
                              </h4>
                              <p className="text-xs text-gray-500 font-medium mt-0.5">
                                {PROFILE_LABELS[lesson.profileType]}
                              </p>
                            </div>
                          </div>
                          {isDone && (
                            <span className="clay-sm text-xs font-bold px-2.5 py-1 text-emerald-700 bg-emerald-50 flex items-center gap-1">
                              <CheckCircle2 size={12} /> Done
                            </span>
                          )}
                          {lesson.status === 'in_progress' && (
                            <span className="clay-sm text-xs font-bold px-2.5 py-1 text-amber-700 bg-amber-50 flex items-center gap-1">
                              <Clock size={12} /> Active
                            </span>
                          )}
                          {isNew && (
                            <span className="clay-sm text-xs font-bold px-2.5 py-1 text-blue-700 bg-blue-50 flex items-center gap-1">
                              <Sparkles size={12} /> New
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-3">
                          {lesson.hasAudio && (
                            <span className="text-xs text-gray-400 flex items-center gap-1 font-medium">
                              <Volume2 size={12} /> Audio
                            </span>
                          )}
                          <span className="ml-auto text-xs font-bold text-emerald-500 flex items-center gap-1">
                            {isDone ? 'Review' : isNew ? 'Start' : 'Continue'}{' '}
                            <ArrowRight size={12} />
                          </span>
                        </div>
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
