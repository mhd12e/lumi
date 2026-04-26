import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../lib/api';
import { Search, UserPlus, X } from 'lucide-react';

interface Profile {
  profile: { id: string; type: string };
  overrides: Record<string, any>;
}

interface Student {
  id: string;
  firstName: string;
  lastName: string;
  studentCode: string;
  l1Language: string | null;
  profiles: Profile[];
}

interface ClassStudent {
  studentId: string;
  classId: string;
  student: Student;
}

interface ClassDetail {
  id: string;
  name: string;
  grade: string;
  subject: string;
  teacher: { name: string };
  students: ClassStudent[];
  _count: { lessons: number };
}

const PROFILE_TYPES = ['DYSLEXIA', 'ADHD', 'AUTISM', 'ESL', 'VISUAL', 'HEARING'];
const PROFILE_COLORS: Record<string, string> = {
  DYSLEXIA: 'bg-amber-100 text-amber-700',
  ADHD: 'bg-blue-100 text-blue-700',
  AUTISM: 'bg-purple-100 text-purple-700',
  ESL: 'bg-green-100 text-green-700',
  VISUAL: 'bg-red-100 text-red-700',
  HEARING: 'bg-teal-100 text-teal-700',
};


export function ClassDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [cls, setCls] = useState<ClassDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; errors: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingClass, setEditingClass] = useState(false);
  const [classForm, setClassForm] = useState({ name: '', grade: '', subject: '' });

  // Assign student picker state
  const [showAssignPicker, setShowAssignPicker] = useState(false);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [assignSearch, setAssignSearch] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadClass = async () => {
    try {
      const data = await api.get(`/classes/${id}`);
      setCls(data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClass();
  }, [id]);

  const loadAllStudents = async () => {
    try {
      const data = await api.get('/students');
      setAllStudents(data);
    } catch {
      // non-critical
    }
  };

  const handleOpenAssignPicker = () => {
    setShowAssignPicker(true);
    setAssignSearch('');
    loadAllStudents();
  };

  const handleAssignStudent = async (studentId: string) => {
    setAssigning(true);
    setError('');
    try {
      await api.post(`/classes/${id}/students/${studentId}/assign`);
      await loadClass();
      await loadAllStudents();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAssigning(false);
    }
  };

  const handleUnassignStudent = async (studentId: string, name: string) => {
    if (!confirm(`Remove "${name}" from this class?`)) return;
    try {
      await api.delete(`/classes/${id}/students/${studentId}/unassign`);
      if (selectedStudent?.id === studentId) setSelectedStudent(null);
      await loadClass();
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`/api/classes/${id}/students/import`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('accessToken')}` },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Import failed');
      setImportResult(data);
      await loadClass();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAssignProfile = async (studentId: string, profileType: string) => {
    try {
      await api.post(`/students/${studentId}/profiles`, { profileType });
      await loadClass();
      const updated = (await api.get(`/classes/${id}`)) as ClassDetail;
      setCls(updated);
      const found = updated.students.find((cs) => cs.student.id === studentId);
      setSelectedStudent(found?.student || null);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const handleRemoveProfile = async (studentId: string, profileType: string) => {
    try {
      await api.delete(`/students/${studentId}/profiles/${profileType}`);
      await loadClass();
      const updated = (await api.get(`/classes/${id}`)) as ClassDetail;
      setCls(updated);
      const found = updated.students.find((cs) => cs.student.id === studentId);
      setSelectedStudent(found?.student || null);
    } catch (e: any) {
      setError(e.message);
    }
  };


  const handleUpdateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`/classes/${id}`, classForm);
      setEditingClass(false);
      await loadClass();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  // Get students not already in this class for the picker
  const classStudentIds = new Set(cls?.students.map((cs) => cs.student.id) || []);
  const availableStudents = allStudents.filter((s) => {
    if (classStudentIds.has(s.id)) return false;
    if (!assignSearch) return true;
    const q = assignSearch.toLowerCase();
    return (
      `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
      s.studentCode.toLowerCase().includes(q)
    );
  });

  // Extract actual student objects from class data
  const students = cls?.students.map((cs) => cs.student) || [];

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" role="status" aria-label="Loading" />
      </div>
    );
  }

  if (!cls) {
    return <div className="text-center text-red-500 py-12" role="alert">Class not found</div>;
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <Link to="/app/classes" className="text-sm text-blue-600 hover:underline mb-2 inline-block">
          &larr; Back to Classes
        </Link>
        <div className="flex justify-between items-start">
          <div>
            {editingClass ? (
              <form onSubmit={handleUpdateClass} className="flex gap-2 items-end">
                <input
                  value={classForm.name}
                  onChange={(e) => setClassForm((f) => ({ ...f, name: e.target.value }))}
                  className="px-2 py-1 border rounded text-lg font-semibold"
                  placeholder="Class name"
                />
                <input
                  type="number"
                  min={1}
                  max={13}
                  value={classForm.grade}
                  onChange={(e) => setClassForm((f) => ({ ...f, grade: e.target.value }))}
                  className="px-2 py-1 border rounded w-20"
                  placeholder="Grade"
                />
                <input
                  value={classForm.subject}
                  onChange={(e) => setClassForm((f) => ({ ...f, subject: e.target.value }))}
                  className="px-2 py-1 border rounded"
                  placeholder="Subject"
                />
                <button type="submit" disabled={saving} className="text-sm bg-blue-600 text-white px-3 py-1.5 rounded">
                  Save
                </button>
                <button type="button" onClick={() => setEditingClass(false)} className="text-sm text-gray-500">
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <h2 className="text-2xl font-semibold text-gray-900">{cls.name}</h2>
                <p className="text-gray-500">
                  Grade {cls.grade} &middot; {cls.subject} &middot; {students.length} students
                  <button
                    onClick={() => {
                      setClassForm({ name: cls.name, grade: cls.grade, subject: cls.subject });
                      setEditingClass(true);
                    }}
                    className="ml-2 text-blue-600 text-sm hover:underline"
                  >
                    Edit
                  </button>
                </p>
              </>
            )}
          </div>
          <div className="flex gap-2">
            <Link
              to={`/app/classes/${id}/lessons`}
              className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
            >
              Lessons {cls._count.lessons > 0 && `(${cls._count.lessons})`}
            </Link>
            <Link
              to={`/app/classes/${id}/analytics`}
              className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
            >
              Analytics
            </Link>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleCsvImport}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
              className="border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-50 transition"
            >
              {importing ? 'Importing...' : 'Import CSV'}
            </button>
            <button
              onClick={handleOpenAssignPicker}
              className="flex items-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition"
            >
              <UserPlus className="size-4" />
              Assign Student
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg mb-4">{error}</div>
      )}

      {importResult && (
        <div className="bg-blue-50 text-blue-700 text-sm p-3 rounded-lg mb-4">
          <p>Imported {importResult.imported} students.</p>
          {importResult.errors.length > 0 && (
            <ul className="mt-1 list-disc list-inside text-red-600">
              {importResult.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Assign student picker */}
      {showAssignPicker && (
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-medium text-gray-900">Assign Existing Student to Class</h3>
            <button onClick={() => setShowAssignPicker(false)} className="text-gray-400 hover:text-gray-600">
              <X className="size-5" />
            </button>
          </div>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
            <input
              value={assignSearch}
              onChange={(e) => setAssignSearch(e.target.value)}
              placeholder="Search students by name or code..."
              className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              autoFocus
            />
          </div>
          {availableStudents.length === 0 ? (
            <p className="text-sm text-gray-500 py-3 text-center">
              {assignSearch ? 'No matching students found.' : 'All students are already assigned to this class.'}
            </p>
          ) : (
            <div className="max-h-60 overflow-y-auto border rounded-lg divide-y">
              {availableStudents.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50"
                >
                  <div>
                    <span className="text-sm font-medium text-gray-900">
                      {s.firstName} {s.lastName}
                    </span>
                    <span className="ml-2 text-xs text-gray-500 font-mono">{s.studentCode}</span>
                  </div>
                  <button
                    onClick={() => handleAssignStudent(s.id)}
                    disabled={assigning}
                    className="text-xs bg-blue-600 text-white px-3 py-1 rounded hover:bg-blue-700 disabled:opacity-50 transition"
                  >
                    Assign
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Content: student table + detail panel */}
      <div className="flex gap-6">
        {/* Student roster */}
        <div className={`${selectedStudent ? 'w-2/3' : 'w-full'} transition-all`}>
          {students.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
              <p>No students yet. Assign existing students or import a CSV file.</p>
              <p className="text-xs mt-2 text-gray-400">
                CSV columns: firstName, lastName, studentCode, pin (optional), l1Language (optional)
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Name</th>
                    <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Code</th>
                    <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">Profiles</th>
                    <th scope="col" className="text-left px-4 py-3 font-medium text-gray-600">L1</th>
                    <th scope="col" className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {students.map((student) => (
                    <tr
                      key={student.id}
                      className={`hover:bg-gray-50 cursor-pointer transition ${
                        selectedStudent?.id === student.id ? 'bg-blue-50' : ''
                      }`}
                      onClick={() => setSelectedStudent(student)}
                    >
                      <td className="px-4 py-3 font-medium text-gray-900">
                        {student.firstName} {student.lastName}
                      </td>
                      <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                        {student.studentCode}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1 flex-wrap">
                          {student.profiles.map((p) => (
                            <span
                              key={p.profile.type}
                              className={`text-xs px-2 py-0.5 rounded-full ${PROFILE_COLORS[p.profile.type] || 'bg-gray-100 text-gray-600'}`}
                            >
                              {p.profile.type}
                            </span>
                          ))}
                          {student.profiles.length === 0 && (
                            <span className="text-xs text-gray-400">None</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-500 text-xs">
                        English
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUnassignStudent(student.id, `${student.firstName} ${student.lastName}`);
                          }}
                          className="text-gray-400 hover:text-red-500 text-xs"
                        >
                          Unassign
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Student detail panel */}
        {selectedStudent && (
          <div className="w-1/3">
            <div className="bg-white rounded-xl shadow-sm border p-5 sticky top-4">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {selectedStudent.firstName} {selectedStudent.lastName}
                  </h3>
                  <p className="text-sm text-gray-500 font-mono">{selectedStudent.studentCode}</p>
                </div>
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* L1 Language (locked to English) */}
              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-700 mb-1">L1 Language</label>
                <p className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50 text-gray-600">English</p>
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
                        className={`flex items-center justify-between px-3 py-2 rounded-lg border text-sm ${
                          assigned ? 'border-blue-200 bg-blue-50' : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className={`size-2 rounded-full ${assigned ? 'bg-blue-500' : 'bg-gray-300'}`} />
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
                              : 'text-blue-600 hover:bg-blue-100'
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
