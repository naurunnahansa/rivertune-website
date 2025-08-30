import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';

interface UserProfile {
  id: string;
  email?: string;
  full_name?: string;
  avatar_url?: string;
  created_at?: string;
  updated_at?: string;
}

export const useUser = () => {
  const { session } = useAuth();
  const queryClient = useQueryClient();

  const { data: profile, isLoading, error } = useQuery({
    queryKey: ['userProfile'],
    queryFn: () => api.get<{ profile: UserProfile }>('/user/profile', { 
      token: session?.access_token 
    }),
    enabled: !!session?.access_token,
  });

  const updateProfile = useMutation({
    mutationFn: (updates: Partial<UserProfile>) =>
      api.put<{ profile: UserProfile }>(
        '/user/profile',
        updates,
        { token: session?.access_token }
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['userProfile'] });
    },
  });

  return {
    profile: profile?.profile,
    isLoading,
    error,
    updateProfile: updateProfile.mutate,
    isUpdating: updateProfile.isPending,
  };
};