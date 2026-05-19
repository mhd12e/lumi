import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './api';

interface ProgressStats {
  streak: number;
  completed: number;
  inProgress: number;
  totalLessons: number;
  recentActivity?: Array<{
    id: string;
    event: string;
    lessonTitle: string;
    date: string;
  }>;
}

interface ClassItem {
  classId: string;
  className: string;
  grade: string;
  subject: string;
  teacherName: string;
  completedLessons: number;
  totalLessons: number;
}

interface LessonItem {
  id: string;
  lessonTitle: string;
  profileType: string;
  status: 'new' | 'in_progress' | 'completed';
  hasAudio: boolean;
  feedbackGiven: boolean;
  createdAt: string;
}

interface Section {
  heading: string;
  content: string;
  glossary?: { term: string; definition: string }[];
  checkpoints?: { question: string; options: string[]; answer: string }[];
  notes?: string;
}

interface LessonData {
  id: string;
  lessonTitle: string;
  profileType: string;
  adaptedContent: {
    title: string;
    sections: Section[];
    metadata?: {
      profileType: string;
      readingLevel: string;
      estimatedReadingTime: string;
      keyTermsPreserved: string[];
    };
  };
  audioUrl?: string;
  audioAlignment?: { method: string; words: { word: string; start: number; end: number }[] };
  isCompleted?: boolean;
  hasFeedback?: boolean;
}

export function useProgress() {
  return useQuery<ProgressStats>({
    queryKey: ['progress'],
    queryFn: () => api.get('/me/progress'),
  });
}

export function useClasses() {
  return useQuery<ClassItem[]>({
    queryKey: ['classes'],
    queryFn: () => api.get('/me/classes'),
  });
}

export function useClassLessons(classId: string | undefined) {
  return useQuery<LessonItem[]>({
    queryKey: ['lessons', { classId }],
    queryFn: () => api.get(`/me/lessons?classId=${classId}`),
    enabled: !!classId,
  });
}

export function useLesson(adaptationId: string | undefined) {
  return useQuery<LessonData>({
    queryKey: ['lesson', adaptationId],
    queryFn: () => api.get(`/me/lessons/${adaptationId}`),
    enabled: !!adaptationId,
  });
}

const DEMO_MODE = (import.meta.env.VITE_DEMO_MODE ?? 'true') !== 'false';

export function useLessonEvent(adaptationId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    // In demo mode, engagement events stay client-side. We resolve immediately
    // so the UI can still react (mark answered, mark complete, show feedback
    // confirmation) without writing anything to the server.
    mutationFn: async (data: { eventType: string; payload: Record<string, unknown> }) => {
      if (DEMO_MODE) return { skipped: true };
      return api.post(`/me/lessons/${adaptationId}/event`, data);
    },
    onSettled: () => {
      if (DEMO_MODE) return;
      queryClient.invalidateQueries({ queryKey: ['progress'] });
      queryClient.invalidateQueries({ queryKey: ['classes'] });
      queryClient.invalidateQueries({ queryKey: ['lessons'] });
    },
  });
}
