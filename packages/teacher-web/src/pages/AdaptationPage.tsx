import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../lib/api';

interface Adaptation {
  id: string;
  profileType: string;
  status: string;
  adaptedContent: any;
  audioUrl?: string;
  approvedAt: string | null;
  createdAt: string;
}

const PROFILE_TYPES = ['DYSLEXIA', 'ADHD', 'AUTISM', 'ESL', 'VISUAL', 'HEARING'];
const PROFILE_COLORS: Record<string, string> = {
  DYSLEXIA: 'bg-amber-100 text-amber-700 border-amber-300',
  ADHD: 'bg-blue-100 text-blue-700 border-blue-300',
  AUTISM: 'bg-purple-100 text-purple-700 border-purple-300',
  ESL: 'bg-green-100 text-green-700 border-green-300',
  VISUAL: 'bg-red-100 text-red-700 border-red-300',
  HEARING: 'bg-teal-100 text-teal-700 border-teal-300',
};
const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-gray-100 text-gray-600',
  PROCESSING: 'bg-yellow-100 text-yellow-700',
  COMPLETED: 'bg-green-100 text-green-700',
  FAILED: 'bg-red-100 text-red-700',
  APPROVED: 'bg-blue-100 text-blue-700',
  DISTRIBUTED: 'bg-emerald-100 text-emerald-700',
};

export function AdaptationPage() {
  const { lessonId } = useParams<{ lessonId: string }>();
  const [adaptations, setAdaptations] = useState<Adaptation[]>([]);
  const [loading, setLoading] = useState(true);
  const [adapting, setAdapting] = useState(false);
  const [selectedProfiles, setSelectedProfiles] = useState<string[]>(PROFILE_TYPES);
  const [selectedAdaptation, setSelectedAdaptation] = useState<Adaptation | null>(null);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState('');
  const [error, setError] = useState('');
  const [lesson, setLesson] = useState<any>(null);

  const loadData = async () => {
    try {
      const [lessonData, adaptData] = await Promise.all([
        api.get(`/lessons/${lessonId}`),
        api.get(`/lessons/${lessonId}/adaptations`),
      ]);
      setLesson(lessonData);
      setAdaptations(adaptData);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [lessonId]);

  const handleAdapt = async () => {
    if (selectedProfiles.length === 0) return;
    setAdapting(true);
    setError('');
    try {
      await api.post(`/lessons/${lessonId}/adapt`, { profileTypes: selectedProfiles });
      await loadData();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setAdapting(false);
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await api.post(`/adaptations/${id}/approve`);
      await loadData();
      if (selectedAdaptation?.id === id) {
        const updated = await api.get(`/adaptations/${id}`);
        setSelectedAdaptation(updated);
      }
    } catch (e: any) { setError(e.message); }
  };

  const handleDistribute = async (id: string) => {
    try {
      await api.post(`/adaptations/${id}/distribute`);
      await loadData();
      if (selectedAdaptation?.id === id) {
        const updated = await api.get(`/adaptations/${id}`);
        setSelectedAdaptation(updated);
      }
    } catch (e: any) { setError(e.message); }
  };

  const handleSaveEdit = async () => {
    if (!selectedAdaptation) return;
    try {
      const parsed = JSON.parse(editContent);
      await api.patch(`/adaptations/${selectedAdaptation.id}`, { adaptedContent: parsed });
      setEditing(false);
      await loadData();
      const updated = await api.get(`/adaptations/${selectedAdaptation.id}`);
      setSelectedAdaptation(updated);
    } catch (e: any) {
      setError(e.message || 'Invalid JSON');
    }
  };

  const toggleProfile = (type: string) => {
    setSelectedProfiles((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  };

  if (loading) {
    return <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-lumi-500" role="status" aria-label="Loading" /></div>;
  }

  return (
    <div>
      <Link to={`/app/lessons/${lessonId}`} className="text-sm text-lumi-600 hover:underline">&larr; Back to Lesson</Link>
      <h2 className="text-2xl font-semibold text-gray-900 mt-2 mb-1">{lesson?.title} — Adaptations</h2>
      <p className="text-sm text-gray-500 mb-6">Generate adapted versions for different learner profiles</p>

      {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl mb-4">{error}</div>}

      {/* Trigger Panel */}
      <div className="bg-white rounded-xl shadow-sm border p-5 mb-6">
        <h3 className="font-medium text-gray-900 mb-3">Select Profiles to Adapt</h3>
        <div className="flex flex-wrap gap-2 mb-4">
          {PROFILE_TYPES.map((type) => {
            const selected = selectedProfiles.includes(type);
            const existing = adaptations.find((a) => a.profileType === type);
            return (
              <button
                key={type}
                onClick={() => toggleProfile(type)}
                aria-pressed={selected}
                className={`px-3 py-2 rounded-xl text-sm font-medium border transition ${
                  selected
                    ? PROFILE_COLORS[type] || 'bg-blue-100 text-blue-700 border-blue-300'
                    : 'bg-gray-50 text-gray-400 border-gray-200'
                }`}
              >
                {type}
                {existing && <span className="ml-1 text-xs">({existing.status})</span>}
              </button>
            );
          })}
        </div>
        <button
          onClick={handleAdapt}
          disabled={adapting || selectedProfiles.length === 0}
          className="bg-lumi-500 text-white px-6 py-2.5 rounded-xl font-medium hover:bg-lumi-600 disabled:opacity-50 disabled:cursor-not-allowed transition"
        >
          {adapting ? 'Adapting... (this may take a minute)' : `Adapt for ${selectedProfiles.length} Profile${selectedProfiles.length !== 1 ? 's' : ''}`}
        </button>
      </div>

      {/* Adaptations Grid + Detail Panel */}
      <div className="flex gap-6">
        <div className={selectedAdaptation ? 'w-1/3' : 'w-full'}>
          {adaptations.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border p-8 text-center text-gray-500">
              No adaptations yet. Select profiles above and click "Adapt".
            </div>
          ) : (
            <div className="space-y-3">
              {adaptations.map((a) => (
                <div
                  key={a.id}
                  onClick={() => {
                    setSelectedAdaptation(a);
                    setEditing(false);
                    setEditContent(JSON.stringify(a.adaptedContent, null, 2));
                  }}
                  className={`bg-white rounded-xl shadow-sm border p-4 cursor-pointer hover:shadow-md transition ${
                    selectedAdaptation?.id === a.id ? 'ring-2 ring-lumi-500' : ''
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className={`text-sm font-medium px-2 py-0.5 rounded-full ${PROFILE_COLORS[a.profileType]?.split(' ').slice(0, 2).join(' ') || 'bg-gray-100'}`}>
                      {a.profileType}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[a.status] || 'bg-gray-100'}`}>
                      {a.status}
                    </span>
                  </div>
                  {a.adaptedContent?.metadata && (
                    <p className="text-xs text-gray-400 mt-2">
                      {a.adaptedContent.metadata.readingLevel} &middot; {a.adaptedContent.metadata.estimatedReadingTime}
                    </p>
                  )}
                  {a.audioUrl && (
                    <p className="text-xs text-green-500 mt-1">Audio ready</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Detail Panel */}
        {selectedAdaptation && (
          <div className="w-2/3">
            <div className="bg-white rounded-xl shadow-sm border p-5 sticky top-4">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-semibold text-gray-900">{selectedAdaptation.profileType} Adaptation</h3>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COLORS[selectedAdaptation.status]}`}>
                    {selectedAdaptation.status}
                  </span>
                </div>
                <div className="flex gap-2">
                  {selectedAdaptation.status === 'COMPLETED' && (
                    <button onClick={() => handleApprove(selectedAdaptation.id)} className="text-sm bg-green-600 text-white px-3 py-1.5 rounded-xl hover:bg-green-700">
                      Approve
                    </button>
                  )}
                  {selectedAdaptation.status === 'APPROVED' && (
                    <button onClick={() => handleDistribute(selectedAdaptation.id)} className="text-sm bg-lumi-500 text-white px-3 py-1.5 rounded-xl hover:bg-lumi-600">
                      Distribute
                    </button>
                  )}
                  <button
                    onClick={() => { setEditing(!editing); setEditContent(JSON.stringify(selectedAdaptation.adaptedContent, null, 2)); }}
                    className="text-sm border border-gray-300 text-gray-700 px-3 py-1.5 rounded-xl hover:bg-gray-50"
                  >
                    {editing ? 'Cancel' : 'Edit'}
                  </button>
                  <button onClick={() => setSelectedAdaptation(null)} className="text-gray-400 hover:text-gray-600 text-lg" aria-label="Close">&times;</button>
                </div>
              </div>

              {editing ? (
                <div className="space-y-3">
                  <textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    className="w-full h-96 px-3 py-2 border rounded-xl font-mono text-sm focus:ring-2 focus:ring-lumi-500 outline-none"
                  />
                  <button onClick={handleSaveEdit} className="bg-lumi-500 text-white px-4 py-2 rounded-xl text-sm hover:bg-lumi-600">
                    Save Changes
                  </button>
                </div>
              ) : selectedAdaptation.adaptedContent ? (
                <div className="space-y-4 max-h-[70vh] overflow-y-auto">
                  {selectedAdaptation.adaptedContent.sections?.map((section: any, idx: number) => (
                    <div key={idx} className="border-b pb-4 last:border-0">
                      {section.heading && (
                        <h4 className="font-semibold text-gray-800 mb-2">{section.heading}</h4>
                      )}
                      <div className="text-gray-700 text-sm whitespace-pre-line leading-relaxed">
                        {section.content}
                      </div>
                      {section.glossary?.length > 0 && (
                        <div className="mt-3 bg-amber-50 rounded-xl p-3">
                          <p className="text-xs font-medium text-amber-700 mb-1">Glossary</p>
                          {section.glossary.map((g: any, gi: number) => (
                            <p key={gi} className="text-xs text-amber-800">
                              <strong>{g.term}:</strong> {g.definition}
                            </p>
                          ))}
                        </div>
                      )}
                      {section.checkpoints?.length > 0 && (
                        <div className="mt-3 bg-lumi-50 rounded-xl p-3">
                          <p className="text-xs font-medium text-lumi-700 mb-1">Checkpoint</p>
                          {section.checkpoints.map((cp: any, ci: number) => (
                            <div key={ci} className="text-xs text-lumi-800">
                              <p className="font-medium">{cp.question}</p>
                              <ul className="ml-4 mt-1">
                                {cp.options?.map((opt: string, oi: number) => (
                                  <li key={oi} className={opt === cp.answer ? 'font-bold' : ''}>
                                    {opt} {opt === cp.answer && '\u2713'}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                  {selectedAdaptation.adaptedContent.metadata && (
                    <div className="bg-gray-50 rounded-xl p-3 text-xs text-gray-500">
                      <p>Reading Level: {selectedAdaptation.adaptedContent.metadata.readingLevel}</p>
                      <p>Est. Time: {selectedAdaptation.adaptedContent.metadata.estimatedReadingTime}</p>
                      <p>Key Terms: {selectedAdaptation.adaptedContent.metadata.keyTermsPreserved?.join(', ')}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center text-gray-500 py-8">
                  {selectedAdaptation.status === 'FAILED' ? 'Adaptation failed. Try again.' : 'No content yet.'}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
