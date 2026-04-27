import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';
import { api } from '../lib/api';

interface ClassSummary {
  id: string;
  name: string;
  grade: string;
  subject: string;
  _count: { students: number; lessons: number };
}

export function DashboardPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const [classes, setClasses] = useState<ClassSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminStats, setAdminStats] = useState<{ totalTeachers: number; totalStudents: number; totalLessons: number } | null>(null);

  useEffect(() => {
    api.get('/classes').then(setClasses).catch(() => {}).finally(() => setLoading(false));
    if (isAdmin) {
      api.get('/admin/dashboard').then(setAdminStats).catch(() => {});
    }
  }, [isAdmin]);

  const totalStudents = classes.reduce((sum, c) => sum + c._count.students, 0);
  const totalLessons = classes.reduce((sum, c) => sum + c._count.lessons, 0);

  return (
    <div>
      <h2 className="text-2xl font-semibold text-gray-900 mb-2">Dashboard</h2>
      <p className="text-gray-500 mb-6">Welcome back, {user?.name}!</p>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="bg-white rounded-xl shadow-sm border p-5">
          <p className="text-sm text-gray-500">Classes</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{classes.length}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-5">
          <p className="text-sm text-gray-500">Students</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{totalStudents}</p>
        </div>
        <div className="bg-white rounded-xl shadow-sm border p-5">
          <p className="text-sm text-gray-500">Lessons</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{totalLessons}</p>
        </div>
      </div>

      {/* Admin Stats */}
      {isAdmin && adminStats && (
        <div className="mb-8">
          <h3 className="text-lg font-medium text-gray-900 mb-3">School Overview</h3>
          <div className="grid grid-cols-3 gap-4 mb-4">
            <div className="bg-white rounded-xl shadow-sm border p-5">
              <p className="text-sm text-gray-500">Total Teachers</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{adminStats.totalTeachers}</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border p-5">
              <p className="text-sm text-gray-500">Total Students</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{adminStats.totalStudents}</p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border p-5">
              <p className="text-sm text-gray-500">Total Lessons</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{adminStats.totalLessons}</p>
            </div>
          </div>
          <div className="flex gap-3">
            <Link to="/app/admin/teachers" className="text-sm bg-lumi-50 text-lumi-700 px-4 py-2 rounded-lg hover:bg-lumi-100 transition font-medium">Manage Teachers</Link>
            <Link to="/app/admin/students" className="text-sm bg-lumi-50 text-lumi-700 px-4 py-2 rounded-lg hover:bg-lumi-100 transition font-medium">Manage Students</Link>
          </div>
        </div>
      )}

      {/* Recent Classes */}
      {loading ? (
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-lumi-500" role="status" aria-label="Loading" />
        </div>
      ) : classes.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
          <p className="text-lg">No classes yet</p>
          <p className="mt-2">
            <Link to="/app/classes" className="text-lumi-600 hover:underline">
              Create your first class
            </Link>{' '}
            to get started.
          </p>
        </div>
      ) : (
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-3">Your Classes</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {classes.map((cls) => (
              <Link
                key={cls.id}
                to={`/app/classes/${cls.id}`}
                className="bg-white rounded-xl shadow-sm border p-5 hover:shadow-md transition block"
              >
                <p className="font-semibold text-gray-900">{cls.name}</p>
                <p className="text-sm text-gray-500">
                  Grade {cls.grade} &middot; {cls.subject}
                </p>
                <p className="text-xs text-gray-400 mt-2">
                  {cls._count.students} students &middot; {cls._count.lessons} lessons
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
