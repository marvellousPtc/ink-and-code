'use client';

import { useSession } from 'next-auth/react';
import { SWRConfig } from 'swr';
import { fetcher } from '@/lib/fetcher';

interface SWRProviderProps {
  children: React.ReactNode;
}

export function SWRProvider({ children }: SWRProviderProps) {
  const { data } = useSession();
  return (
    <SWRConfig
      key={data?.user?.id ?? 'guest'}
      value={{
        provider: () => new Map(),
        fetcher,
        revalidateOnFocus: false,
        shouldRetryOnError: false,
        dedupingInterval: 2000,
      }}
    >
      {children}
    </SWRConfig>
  );
}
