import { Link } from 'react-router-dom';
import { PrefetchLink } from '../components/PrefetchLink';
import { useAuthStore } from '../stores/auth.store';
import { useProgress, useClasses } from '../lib/queries';
import { Flame, CheckCircle2, Clock, BookOpen, ArrowRight, Activity } from 'lucide-react';

export function HomePage() {
  const { student } = useAuthStore();
  const { data: progress, isLoading: loadingProgress } = useProgress();
  const { data: classes = [], isLoading: loadingClasses } = useClasses();

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
      <main id="main-content" className="max-w-3xl mx-auto px-4 py-6">
        {/* Hero */}
        <div className="mb-8">
          <p className="text-sm text-emerald-600 font-semibold mb-1">{greeting}</p>
          <h2 className="text-3xl font-black text-gray-900 text-balance">
            {student?.firstName}
          </h2>
        </div>

        {/* Personal stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          <div className="clay-sm p-4 text-center">
            <Flame size={24} className="mx-auto text-orange-500 mb-1" />
            <p className="text-2xl font-black text-gray-900 tabular-nums">
              {loadingProgress ? '--' : progress?.streak ?? 0}
            </p>
            <p className="text-xs text-gray-500 font-semibold">Streak</p>
          </div>
          <div className="clay-sm p-4 text-center">
            <CheckCircle2 size={24} className="mx-auto text-emerald-500 mb-1" />
            <p className="text-2xl font-black text-gray-900 tabular-nums">
              {loadingProgress ? '--' : progress?.completed ?? 0}
            </p>
            <p className="text-xs text-gray-500 font-semibold">Completed</p>
          </div>
          <div className="clay-sm p-4 text-center">
            <Clock size={24} className="mx-auto text-blue-500 mb-1" />
            <p className="text-2xl font-black text-gray-900 tabular-nums">
              {loadingProgress ? '--' : progress?.inProgress ?? 0}
            </p>
            <p className="text-xs text-gray-500 font-semibold">In Progress</p>
          </div>
          <div className="clay-sm p-4 text-center">
            <BookOpen size={24} className="mx-auto text-purple-500 mb-1" />
            <p className="text-2xl font-black text-gray-900 tabular-nums">
              {loadingProgress ? '--' : progress?.totalLessons ?? 0}
            </p>
            <p className="text-xs text-gray-500 font-semibold">Total Lessons</p>
          </div>
        </div>

        {/* My Classes */}
        <div className="mb-8">
          <h3 className="text-lg font-black text-gray-900 mb-4">My Classes</h3>

          {loadingClasses ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="clay p-5 animate-pulse">
                  <div className="flex items-start justify-between mb-2">
                    <div className="space-y-2 flex-1">
                      <div className="h-5 w-32 rounded bg-gray-200" />
                      <div className="h-3 w-24 rounded bg-gray-200" />
                      <div className="h-3 w-20 rounded bg-gray-200" />
                    </div>
                    <div className="h-8 w-24 rounded-xl bg-gray-200" />
                  </div>
                  <div className="mt-3 space-y-1">
                    <div className="h-3 w-20 rounded bg-gray-200" />
                    <div className="h-2 w-full rounded-full bg-gray-200" />
                  </div>
                </div>
              ))}
            </div>
          ) : classes.length === 0 ? (
            <div className="clay p-10 text-center">
              <BookOpen size={48} className="mx-auto text-gray-300 mb-3" />
              <p className="text-lg font-bold text-gray-900">
                No classes assigned yet
              </p>
              <p className="text-sm text-gray-500 mt-1">
                Your teacher will add you to a class soon.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {classes.map((cls) => {
                const pct =
                  cls.totalLessons > 0
                    ? Math.round((cls.completedLessons / cls.totalLessons) * 100)
                    : 0;

                return (
                  <div key={cls.classId} className="clay p-5">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h4 className="font-bold text-gray-900">{cls.className}</h4>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">
                          {cls.grade} &middot; {cls.subject}
                        </p>
                        <p className="text-xs text-gray-400 font-medium mt-0.5">
                          {cls.teacherName}
                        </p>
                      </div>
                      <PrefetchLink
                        to={`/class/${cls.classId}`}
                        className="clay-btn text-xs font-bold px-3 py-1.5 inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                      >
                        Enter Class <ArrowRight size={12} />
                      </PrefetchLink>
                    </div>
                    <div className="mt-3">
                      <div className="flex justify-between text-xs text-gray-500 font-semibold mb-1">
                        <span>
                          {cls.completedLessons}/{cls.totalLessons} lessons
                        </span>
                        <span className="tabular-nums">{pct}%</span>
                      </div>
                      <div
                        className="w-full rounded-full h-2 overflow-hidden"
                        style={{ background: '#e5e7eb', border: '1px solid #d1d5db' }}
                      >
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-700"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        {progress?.recentActivity && progress.recentActivity.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <Activity size={18} className="text-gray-500" />
              <h3 className="text-lg font-black text-gray-900">Recent Activity</h3>
            </div>
            <ul className="clay divide-y divide-gray-100" aria-label="Recent activity">
              {progress.recentActivity.slice(0, 5).map((item) => (
                <li key={item.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-gray-900">{item.lessonTitle}</p>
                    <p className="text-xs text-gray-500 font-medium mt-0.5">{item.event}</p>
                  </div>
                  <time className="text-xs text-gray-400 font-medium tabular-nums shrink-0 ml-4">
                    {new Date(item.date).toLocaleDateString()}
                  </time>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>
  );
}
