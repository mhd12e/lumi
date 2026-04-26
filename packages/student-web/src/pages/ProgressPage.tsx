import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { useProgress } from '../lib/queries';
import { Flame, CheckCircle2, BookOpen, Activity, ArrowLeft } from 'lucide-react';

const EVENT_COLORS: Record<string, string> = {
  Opened: '#8b5cf6',
  Completed: '#10b981',
  'Answered checkpoint': '#f59e0b',
  'Gave feedback': '#3b82f6',
};

export function ProgressPage() {
  const { student } = useAuthStore();
  const { data: progress, isLoading: loading } = useProgress();

  if (loading) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-8">
        <div className="h-8 w-48 bg-gray-200 rounded animate-pulse mb-8" />
        <div className="grid grid-cols-2 gap-5 mb-8">
          {[1, 2, 3, 4].map(i => <div key={i} className="clay-lg p-5 h-32 bg-gray-100 animate-pulse" />)}
        </div>
        <div className="clay-lg p-6 h-48 bg-gray-100 animate-pulse" />
      </main>
    );
  }

  const statCards = [
    {
      icon: <Flame size={28} />,
      value: progress?.streak || 0,
      label: 'Day Streak',
      color: '#ef4444',
      bg: '#fee2e2',
      borderColor: '#fca5a5',
    },
    {
      icon: <CheckCircle2 size={28} />,
      value: progress?.completed || 0,
      label: 'Lessons Done',
      color: '#10b981',
      bg: '#d1fae5',
      borderColor: '#6ee7b7',
    },
    {
      icon: <BookOpen size={28} />,
      value: progress?.inProgress || 0,
      label: 'In Progress',
      color: '#8b5cf6',
      bg: '#ede9fe',
      borderColor: '#c4b5fd',
    },
    {
      icon: <Activity size={28} />,
      value: progress?.totalLessons || 0,
      label: 'Total Lessons',
      color: '#f59e0b',
      bg: '#fef3c7',
      borderColor: '#fcd34d',
    },
  ];

  return (
      <main className="max-w-3xl mx-auto px-4 py-8">
        <h2 className="text-3xl font-extrabold text-gray-900 mb-8">
          My Progress
        </h2>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 gap-5 mb-8">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="clay-lg p-5 text-center"
              style={{ background: card.bg, borderColor: card.borderColor, boxShadow: `6px 6px 0px ${card.borderColor}` }}
            >
              <div className="flex justify-center mb-3">
                <div
                  className="clay-sm p-2.5 rounded-xl"
                  style={{ color: card.color, background: '#fff' }}
                >
                  {card.icon}
                </div>
              </div>
              <p className="text-4xl font-extrabold tabular-nums" style={{ color: card.color }}>
                {card.value}
              </p>
              <p className="text-sm text-gray-600 mt-1 font-bold">{card.label}</p>
            </div>
          ))}
        </div>

        {/* Encouragement */}
        {progress && progress.streak > 0 && (
          <div
            className="clay-lg p-6 mb-8 text-center"
            style={{
              background: '#059669',
              border: '2px solid #047857',
              boxShadow: '6px 6px 0px #047857',
              color: '#fff',
            }}
          >
            <div className="flex justify-center mb-3">
              <Flame size={32} className="text-yellow-300" />
            </div>
            <p className="text-xl font-extrabold">
              {progress.streak >= 7
                ? 'Amazing! A whole week of learning!'
                : progress.streak >= 3
                ? 'Great job keeping it up!'
                : 'Nice start! Keep going!'}
            </p>
            <p className="text-sm mt-2 font-semibold" style={{ color: '#bbf7d0' }}>
              {progress.streak} day{progress.streak !== 1 ? 's' : ''} in a row
            </p>
          </div>
        )}

        {/* Recent Activity */}
        <div className="clay-lg overflow-hidden">
          <div className="px-6 py-4 flex items-center gap-3" style={{ borderBottom: '2px solid #e5e7eb' }}>
            <Activity size={20} className="text-green-600" />
            <h3 className="font-extrabold text-gray-900 text-lg">Recent Activity</h3>
          </div>
          {!progress?.recentActivity?.length ? (
            <div className="p-10 text-center">
              <div className="flex justify-center mb-3">
                <div className="clay-sm p-4 rounded-2xl">
                  <BookOpen size={32} className="text-gray-400" />
                </div>
              </div>
              <p className="text-gray-500 font-bold">No activity yet. Start a lesson!</p>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {progress.recentActivity.map((activity) => {
                const dotColor = EVENT_COLORS[activity.event] || '#9ca3af';
                return (
                  <div
                    key={activity.id}
                    className="clay-sm p-4 flex justify-between items-center"
                    style={{ borderRadius: 14 }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{
                          background: dotColor,
                          border: `2px solid ${dotColor}`,
                          boxShadow: `2px 2px 0px ${dotColor}40`,
                        }}
                      />
                      <div>
                        <p className="text-sm font-bold text-gray-900">
                          {activity.event}
                        </p>
                        <p className="text-xs text-gray-500 font-medium">{activity.lessonTitle}</p>
                      </div>
                    </div>
                    <span className="clay-sm px-3 py-1 rounded-lg text-xs text-gray-500 font-bold" style={{ background: '#faf8f5' }}>
                      {new Date(activity.date).toLocaleDateString()}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
  );
}
