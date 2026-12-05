import { createFileRoute } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { useLinks, useAddLink, useRemoveLink } from '@/hooks/useLinks';
import { useNearConnect } from '@/hooks/useNearConnect';
import { hostOf } from '@/lib/kv';
import { KvLinksOwner } from '@/config';

const Links = () => {
  const { data: links, isLoading, isError, error } = useLinks();
  const { accountId, connect, loading: walletLoading } = useNearConnect();
  const addLink = useAddLink();
  const removeLink = useRemoveLink();

  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [note, setNote] = useState<{ text: string; error?: boolean }>({ text: '' });

  // Only the list's owner account edits it (KV also scopes writes by predecessor).
  const canEdit = accountId === KvLinksOwner;
  const busy = addLink.isPending || removeLink.isPending;

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNote({ text: '' });
    try {
      const result = await addLink.mutateAsync({ url, title });
      setUrl('');
      setTitle('');
      setNote({
        text: result.indexed
          ? `added ${result.host}`
          : `wrote ${result.host} — the KV indexer is still catching up (~30s)`,
      });
    } catch (mutationError) {
      setNote({ text: (mutationError as Error).message, error: true });
    }
  };

  const handleRemove = async (key: string, host: string, label: string) => {
    if (!window.confirm(`Remove ${label}?`)) return;
    setNote({ text: '' });
    try {
      const result = await removeLink.mutateAsync({ key, host });
      setNote({
        text: result.indexed ? `removed ${host}` : `removed ${host} — indexing (~30s)`,
      });
    } catch (mutationError) {
      setNote({ text: (mutationError as Error).message, error: true });
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center px-6 pt-10 pb-24 md:px-24">
      <div className="w-full max-w-[1100px]">
        <h1 className="mb-3 bg-gradient-to-r from-[rgb(var(--foreground-rgb))] to-[rgb(var(--foreground-rgb))]/70 bg-clip-text text-4xl font-bold text-transparent md:text-5xl">
          Links
        </h1>
        <p className="mb-10 max-w-2xl text-[0.95rem] leading-relaxed text-[rgb(var(--foreground-rgb))]/70">
          Websites worth keeping. The list lives in{' '}
          <span className="font-semibold text-[rgb(0,192,139)]">FastNEAR KV</span> — reads come
          straight from the free API, writes go through your wallet to{' '}
          <code className="text-[rgb(0,192,139)]">kv.kampouse.near</code>.
        </p>

        {/* add form */}
        <div className="mb-8 rounded-xl border border-[rgb(var(--card-border-rgb))] bg-[rgb(var(--card-rgb))] p-6 md:p-8">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Add a link</h2>
            <span className="text-xs text-[rgb(var(--foreground-rgb))]/50">one per site</span>
          </div>

          {canEdit ? (
            <form className="grid gap-4" onSubmit={handleAdd}>
              <label className="grid gap-1.5 text-xs uppercase tracking-wider text-[rgb(var(--foreground-rgb))]/50">
                URL
                <input
                  className="rounded-lg border border-[rgb(var(--card-border-rgb))]/40 bg-black/20 px-3 py-3 text-base normal-case tracking-normal text-[rgb(var(--foreground-rgb))] outline-none focus:border-[rgb(0,192,139)]"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="example.com or https://example.com"
                  inputMode="url"
                  autoCapitalize="off"
                  spellCheck={false}
                  maxLength={300}
                />
              </label>
              <label className="grid gap-1.5 text-xs uppercase tracking-wider text-[rgb(var(--foreground-rgb))]/50">
                Title
                <input
                  className="rounded-lg border border-[rgb(var(--card-border-rgb))]/40 bg-black/20 px-3 py-3 text-base normal-case tracking-normal text-[rgb(var(--foreground-rgb))] outline-none focus:border-[rgb(0,192,139)]"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Example (optional)"
                  maxLength={80}
                />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={busy || !url.trim()}
                  className="rounded-lg bg-[rgb(0,192,139)] px-5 py-3 font-semibold text-white transition-colors hover:bg-[rgb(0,169,125)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {addLink.isPending ? 'Adding…' : 'Add link'}
                </button>
                <span
                  className={`text-sm ${
                    note.error ? 'text-red-400' : 'text-[rgb(var(--foreground-rgb))]/60'
                  }`}
                >
                  {note.text}
                </span>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => void connect()}
                disabled={walletLoading}
                className="rounded-lg bg-[rgb(0,192,139)] px-5 py-3 font-semibold text-white transition-colors hover:bg-[rgb(0,169,125)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {walletLoading ? 'Connecting…' : 'Connect wallet to edit'}
              </button>
              <span className="text-sm text-[rgb(var(--foreground-rgb))]/60">
                {accountId
                  ? `Read-only: this list belongs to ${KvLinksOwner}.`
                  : 'Read-only until a wallet is connected.'}
              </span>
            </div>
          )}
        </div>

        {/* list */}
        <div className="flex items-baseline justify-between">
          <h2 className="text-xl font-semibold">Saved</h2>
          <span className="text-xs text-[rgb(var(--foreground-rgb))]/50">
            {isLoading ? 'loading…' : `${links?.length ?? 0} link${links?.length === 1 ? '' : 's'}`}
          </span>
        </div>

        {isError && (
          <p className="mt-4 text-sm text-red-400">{(error as Error).message}</p>
        )}

        <div className="mt-4 grid gap-3">
          {(links ?? []).map((link) => {
            const host = hostOf(link.url) || link.url;
            const path = link.url.replace(/^https?:\/\/[^/]+/i, '');
            return (
              <div
                key={link.key}
                className="group flex items-center gap-4 rounded-xl border border-[rgb(var(--card-border-rgb))] bg-[rgb(var(--card-rgb))] p-5 transition-all duration-300 hover:border-[rgb(0,192,139)] hover:shadow-lg hover:shadow-[rgb(0,192,139,0.15)]"
              >
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 flex-1"
                >
                  <span className="flex items-center gap-2 text-lg font-semibold transition-colors group-hover:text-[rgb(0,192,139)]">
                    {link.title || host}
                    <span className="text-[rgb(0,192,139)] opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100">
                      →
                    </span>
                  </span>
                  <span className="block truncate text-sm text-[rgb(var(--foreground-rgb))]/50">
                    {host}
                    {path}
                  </span>
                </a>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleRemove(link.key, host, link.title || host)}
                    disabled={busy}
                    className="rounded-lg border border-transparent px-3 py-2 text-xs text-[rgb(var(--foreground-rgb))]/50 transition-colors hover:border-[rgb(var(--card-border-rgb))] hover:text-red-400 disabled:opacity-40"
                  >
                    remove
                  </button>
                )}
              </div>
            );
          })}

          {!isLoading && (links ?? []).length === 0 && !isError && (
            <p className="rounded-xl border border-dashed border-[rgb(var(--card-border-rgb))]/40 p-8 text-center text-sm text-[rgb(var(--foreground-rgb))]/50">
              nothing yet — the first link is yours to add
            </p>
          )}
        </div>
      </div>
    </main>
  );
};

export const Route = createFileRoute('/links')({
  component: Links,
});