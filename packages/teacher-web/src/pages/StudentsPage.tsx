import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/auth.store';
import { Search, Plus, Trash2, ChevronRight, X, FileText } from 'lucide-react';

interface ClassEnrollment {
  studentId: string;
  classId: string;
  class: { id: string; name: string };
}

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
  l1Language: string | null;
  classes: ClassEnrollment[];
  profiles: { profile: { type: string } }[];
}

interface SchoolClass {
  id: string;
  name: string;
  grade: string;
  subject: string;
}

const PROFILE_TYPES = ['DYSLEXIA', 'ADHD'];
const PROFILE_COLORS: Record<string, string> = {
  DYSLEXIA: 'bg-amber-100 text-amber-700',
  ADHD: 'bg-lumi-100 text-lumi-700',
};


export function StudentsPage() {
  const { user } = useAuthStore();
  const [students, setStudents] = useState<Student[]>([]);
  const [allClasses, setAllClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [studentForm, setStudentForm] = useState({
    firstName: '',
    lastName: '',
    pin: '1234',
  });

  const loadStudents = async () => {
    try {
      const data = await api.get('/students');
      setStudents(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const loadClasses = async () => {
    try {
      const data = await api.get('/classes');
      setAllClasses(data);
    } catch {
      // non-critical
    }
  };

  useEffect(() => {
    loadStudents();
    loadClasses();
  }, []);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/students', studentForm);
      setStudentForm({ firstName: '', lastName: '', pin: '1234' });
      setShowAddForm(false);
      await loadStudents();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = async (id: string, name: string) => {
    if (!confirm(`Delete student "${name}"? All their progress and data will be removed.`)) return;
    try {
      await api.delete(`/students/${id}`);
      if (selectedStudent?.id === id) setSelectedStudent(null);
      await loadStudents();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleAssignClass = async (studentId: string, classId: string) => {
    try {
      await api.post(`/classes/${classId}/students/${studentId}/assign`);
      await loadStudents();
      refreshSelectedStudent(studentId);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleUnassignClass = async (studentId: string, classId: string) => {
    try {
      await api.delete(`/classes/${classId}/students/${studentId}/unassign`);
      await loadStudents();
      refreshSelectedStudent(studentId);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleAssignProfile = async (studentId: string, profileType: string) => {
    try {
      await api.post(`/students/${studentId}/profiles`, { profileType });
      await loadStudents();
      refreshSelectedStudent(studentId);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleRemoveProfile = async (studentId: string, profileType: string) => {
    try {
      await api.delete(`/students/${studentId}/profiles/${profileType}`);
      await loadStudents();
      refreshSelectedStudent(studentId);
    } catch (e: any) {
      setError(e.message);
    }
  };


  const refreshSelectedStudent = (studentId: string) => {
    // Refresh from latest data after loadStudents completes
    setStudents((prev) => {
      const updated = prev.find((s) => s.id === studentId);
      if (updated) setSelectedStudent(updated);
      return prev;
    });
  };

  // Re-sync selectedStudent when students array changes
  useEffect(() => {
    if (selectedStudent) {
      const updated = students.find((s) => s.id === selectedStudent.id);
      if (updated) setSelectedStudent(updated);
      else setSelectedStudent(null);
    }
  }, [students]);

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    return (
      !q ||
      `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
      s.studentCode.toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-semibold text-gray-900">Students</h2>
          <p className="text-sm text-gray-500">
            {students.length} student{students.length !== 1 ? 's' : ''} in your school
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -transtone-y-1/2 size-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search students"
              placeholder="Search by name or code..."
              className="pl-9 pr-3 py-2 border rounded-xl text-sm w-64 focus:ring-2 focus:ring-lumi-500 outline-none"
            />
          </div>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1.5 bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 transition"
          >
            <Plus className="size-4" />
            {showAddForm ? 'Cancel' : 'Add Student'}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>
      )}

      {/* Add student form */}
      {showAddForm && (
        <form onSubmit={handleAddStudent} className="bg-white rounded-xl shadow-sm border p-6 mb-6 space-y-4">
          <h3 className="font-medium text-gray-900">Add Student</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
              <input
                value={studentForm.firstName}
                onChange={(e) => setStudentForm((f) => ({ ...f, firstName: e.target.value }))}
                className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
              <input
                value={studentForm.lastName}
                onChange={(e) => setStudentForm((f) => ({ ...f, lastName: e.target.value }))}
                className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">PIN (4 digits)</label>
              <input
                type="text"
                inputMode="numeric"
                value={studentForm.pin}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setStudentForm((f) => ({ ...f, pin: v }));
                }}
                className="w-full px-3 py-2 border rounded-xl focus:ring-2 focus:ring-lumi-500 outline-none font-mono tracking-widest text-center"
                maxLength={4}
                pattern="\d{4}"
                placeholder="1234"
                required
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-lumi-600 disabled:opacity-50 transition"
          >
            {saving ? 'Adding...' : 'Add Student'}
          </button>
        </form>
      )}

      {/* Content: table + detail panel */}
      <div className="flex gap-6">
        {/* Student table */}
        <div className={`${selectedStudent ? 'w-2/3' : 'w-full'} transition-all`}>
          {filtered.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
              {search ? 'No students match your search.' : 'No students yet. Click "Add Student" to create one.'}
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                    <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Code</th>
                    <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Classes</th>
                    <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Profiles</th>
                    <th scope="col" className="text-right px-4 py-3 font-medium text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filtered.map((s) => (
                    <tr
                      key={s.id}
                      className={`hover:bg-gray-50 cursor-pointer transition ${
                        selectedStudent?.id === s.id ? 'bg-lumi-50' : ''
                      }`}
                      onClick={() => setSelectedStudent(s)}
                    >
                      <td className="px-4 py-3 font-medium text-gray-900">
                        <div className="flex items-center gap-2">
                          {s.firstName} {s.lastName}
                          <ChevronRight className="size-3.5 text-gray-400" />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs">{s.studentCode}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 flex-wrap">
                          {s.classes.length > 0 ? (
                            s.classes.map((c) => (
                              <span
                                key={c.classId}
                                className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700"
                              >
                                {c.class.name}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-gray-400">None</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 flex-wrap">
                          {s.profiles.length > 0 ? (
                            s.profiles.map((p) => (
                              <span
                                key={p.profile.type}
                                className={`text-xs px-2 py-0.5 rounded-full ${PROFILE_COLORS[p.profile.type] || 'bg-gray-100 text-gray-600'}`}
                              >
                                {p.profile.type}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-gray-400">None</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right space-x-3">
                        {user?.role === 'ADMIN' && (
                          <Link
                            to={`/app/admin/activity/students/${s.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-lumi-600 hover:underline text-xs"
                          >
                            Activity
                          </Link>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteStudent(s.id, `${s.firstName} ${s.lastName}`);
                          }}
                          className="text-gray-400 hover:text-red-500 text-xs inline-flex items-center gap-1"
                        >
                          <Trash2 className="size-3" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Detail panel */}
        {selectedStudent && (
          <div className="w-1/3">
            <div className="bg-white rounded-xl shadow-sm border p-5 sticky top-4 space-y-5">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {selectedStudent.firstName} {selectedStudent.lastName}
                  </h3>
                  <p className="text-sm text-gray-500 font-mono">{selectedStudent.studentCode}</p>
                </div>
                <button
                  onClick={() => setSelectedStudent(null)}
                  aria-label="Close student details"
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* Primary action: open student detail page (docs + notes) */}
              <Link
                to={`/app/students/${selectedStudent.id}`}
                className="flex items-center justify-between w-full px-4 py-3 rounded-xl bg-lumi-50 border border-lumi-200 text-lumi-700 hover:bg-lumi-100 hover:border-lumi-300 transition group"
              >
                <span className="inline-flex items-center gap-2 text-sm font-semibold">
                  <FileText className="size-4" aria-hidden="true" />
                  Docs &amp; notes
                </span>
                <ChevronRight className="size-4 text-lumi-500 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
              </Link>

              {/* L1 Language (locked to English) */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">L1 Language</label>
                <p className="w-full px-3 py-2 border rounded-xl text-sm bg-gray-50 text-gray-600">English</p>
              </div>

              {/* Class assignments */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Classes</label>
                <div className="space-y-2">
                  {allClasses.map((cls) => {
                    const assigned = selectedStudent.classes.some((c) => c.classId === cls.id);
                    return (
                      <div
                        key={cls.id}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl border text-sm ${
                          assigned ? 'border-lumi-200 bg-lumi-50' : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`size-2 rounded-full ${assigned ? 'bg-lumi-500' : 'bg-gray-300'}`} />
                          <span className={assigned ? 'text-gray-900 font-medium' : 'text-gray-500'}>
                            {cls.name}
                          </span>
                        </div>
                        <button
                          onClick={() =>
                            assigned
                              ? handleUnassignClass(selectedStudent.id, cls.id)
                              : handleAssignClass(selectedStudent.id, cls.id)
                          }
                          className={`text-xs px-2 py-1 rounded ${
                            assigned
                              ? 'text-red-600 hover:bg-red-50'
                              : 'text-lumi-600 hover:bg-lumi-100'
                          }`}
                        >
                          {assigned ? 'Remove' : 'Assign'}
                        </button>
                      </div>
                    );
                  })}
                  {allClasses.length === 0 && (
                    <p className="text-xs text-gray-400">No classes available.</p>
                  )}
                </div>
              </div>

              {/* Learner Profiles */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Learner Profiles</label>
                <div className="space-y-2">
                  {PROFILE_TYPES.map((type) => {
                    const assigned = selectedStudent.profiles.find((p) => p.profile.type === type);
                    return (
                      <div
                        key={type}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl border text-sm ${
                          assigned ? 'border-lumi-200 bg-lumi-50' : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`size-2 rounded-full ${assigned ? 'bg-lumi-500' : 'bg-gray-300'}`} />
                          <span className={assigned ? 'text-gray-900 font-medium' : 'text-gray-500'}>
                            {type}
                          </span>
                        </div>
                        <button
                          onClick={() =>
                            assigned
                              ? handleRemoveProfile(selectedStudent.id, type)
                              : handleAssignProfile(selectedStudent.id, type)
                          }
                          className={`text-xs px-2 py-1 rounded ${
                            assigned
                              ? 'text-red-600 hover:bg-red-50'
                              : 'text-lumi-600 hover:bg-lumi-100'
                          }`}
                        >
                          {assigned ? 'Remove' : 'Assign'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
