import { useQuery } from '@tanstack/react-query';
import { api } from './api';

interface PexelsResult {
  image: string | null;
  photographer: string | null;
  photographerUrl: string | null;
}

export function usePexelsImage(word: string | null) {
  return useQuery<PexelsResult>({
    queryKey: ['pexels', word],
    queryFn: () => api.get(`/me/image-search?q=${encodeURIComponent(word!)}`),
    enabled: !!word && word.length >= 2,
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 24,
    retry: 1,
  });
}
