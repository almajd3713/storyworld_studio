import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export function useJob(jobId: string | null) {
  return useQuery({
    queryKey: ['job', jobId],
    queryFn: () => api.job(jobId!),
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status && ['succeeded', 'failed', 'cancelled'].includes(status) ? false : 500;
    },
  });
}
