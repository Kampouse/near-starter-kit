import { Link } from '@tanstack/react-router';
import NearLogo from '@/assets/near-logo.svg';
import { useNearConnect } from '@/hooks/useNearConnect';

export const Navigation = () => {
  const { accountId, connect, disconnect, loading } = useNearConnect();

  const handleAction = () => {
    if (accountId) {
      void disconnect();
    } else {
      void connect();
    }
  };

  const getButtonLabel = () => {
    if (loading) return 'Loading...';
    if (accountId) {
      return accountId.length > 18
        ? `${accountId.slice(0, 10)}…${accountId.slice(-4)}`
        : accountId;
    }
    return 'Connect Wallet';
  };

  return (
    <nav className="flex w-full items-center justify-between px-6 py-4">
      <div className="flex w-full items-center">
        <Link to="/">
          <img
            src={NearLogo}
            alt="NEAR"
            width={30}
            height={24}
            className="relative dark:invert dark:drop-shadow-[0_0_0.3rem_rgba(255,255,255,0.7)]"
          />
        </Link>
        <Link
          to="/links"
          className="ml-4 text-sm text-[rgb(var(--foreground-rgb))]/60 transition-colors hover:text-[rgb(0,192,139)]"
          activeProps={{ className: 'ml-4 text-sm font-semibold text-[rgb(0,192,139)]' }}
        >
          Links
        </Link>
        <div className="ml-auto flex items-center gap-3 pt-1">
          <button
            type="button"
            className="rounded bg-[rgb(0,192,139)] px-4 py-2 text-white transition-colors hover:bg-[rgb(0,169,125)] disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleAction}
            disabled={loading}
            title={accountId ? 'Click to disconnect' : 'Connect a NEAR wallet'}
          >
            {getButtonLabel()}
          </button>
        </div>
      </div>
    </nav>
  );
};
