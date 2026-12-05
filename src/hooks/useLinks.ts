import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNearConnect } from '@/hooks/useNearConnect';
import {
  fetchLinks,
  linkKey,
  parseLinkInput,
  pollUntil,
  writeLink,
  type LinkValue,
} from '@/lib/kv';

export const linkKeys = {
  all: ['links'] as const,
  list: () => [...linkKeys.all, 'list'] as const,
} as const;

// The list itself: free KV API reads, refreshed in the background.
export const useLinks = () =>
  useQuery({
    queryKey: linkKeys.list(),
    queryFn: fetchLinks,
    staleTime: 1000 * 30,
    refetchInterval: 1000 * 60,
  });

export interface LinkDraft {
  url: string;
  title: string;
}

// Add: write through the wallet, then wait for the KV indexer to catch up.
export const useAddLink = () => {
  const queryClient = useQueryClient();
  const { wallet } = useNearConnect();

  return useMutation({
    mutationFn: async (draft: LinkDraft) => {
      if (!wallet) throw new Error('connect a wallet to edit the list');
      const { host, url } = parseLinkInput(draft.url);
      const key = linkKey(host);
      const value: LinkValue = {
        url,
        title: draft.title.trim() || host,
        added: new Date().toISOString().slice(0, 10),
      };
      await writeLink(wallet, key, value);
      const indexed = await pollUntil((links) => links.some((link) => link.key === key));
      return { key, host, indexed };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: linkKeys.list() });
    },
  });
};

// Remove: write null, which the reader filters out.
export const useRemoveLink = () => {
  const queryClient = useQueryClient();
  const { wallet } = useNearConnect();

  return useMutation({
    mutationFn: async (input: { key: string; host: string }) => {
      if (!wallet) throw new Error('connect a wallet to edit the list');
      await writeLink(wallet, input.key, null);
      const indexed = await pollUntil((links) => !links.some((link) => link.key === input.key));
      return { host: input.host, indexed };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: linkKeys.list() });
    },
  });
};