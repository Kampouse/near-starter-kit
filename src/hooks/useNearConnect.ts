import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import type { NearWalletBase } from '@hot-labs/near-connect';
import { nearConnector } from '@/lib/near-connect';

export interface NearConnection {
  wallet: NearWalletBase;
  accountId: string | null;
}

export const nearConnectKeys = {
  all: ['near-connect'] as const,
  connection: () => [...nearConnectKeys.all, 'connection'] as const,
};

const readConnection = async (): Promise<NearConnection | null> => {
  try {
    const { wallet, accounts } = await nearConnector.getConnectedWallet();
    return { wallet, accountId: accounts.at(0)?.accountId ?? null };
  } catch {
    return null;
  }
};

// One wallet layer for the whole app: connect, account id, and signing.
export const useNearConnect = () => {
  const queryClient = useQueryClient();
  const connection = useQuery({
    queryKey: nearConnectKeys.connection(),
    queryFn: readConnection,
    staleTime: Infinity,
  });

  useEffect(() => {
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: nearConnectKeys.connection() });
    };
    nearConnector.on('wallet:signIn', refresh);
    nearConnector.on('wallet:signOut', refresh);
    nearConnector.on('selector:walletsChanged', refresh);
    return () => {
      nearConnector.off('wallet:signIn', refresh);
      nearConnector.off('wallet:signOut', refresh);
      nearConnector.off('selector:walletsChanged', refresh);
    };
  }, [queryClient]);

  const connect = useMutation({
    mutationFn: () => nearConnector.connect(),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: nearConnectKeys.connection() });
    },
  });

  const disconnect = useMutation({
    mutationFn: () => nearConnector.disconnect(),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: nearConnectKeys.connection() });
    },
  });

  return {
    wallet: connection.data?.wallet ?? null,
    accountId: connection.data?.accountId ?? null,
    connect: connect.mutateAsync,
    disconnect: disconnect.mutateAsync,
    loading: connection.isLoading || connect.isPending || disconnect.isPending,
  };
};
