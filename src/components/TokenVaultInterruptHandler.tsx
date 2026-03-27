'use client';

import { TokenVaultInterrupt } from '@auth0/ai/interrupts';
import type { Interrupt } from '@langchain/langgraph-sdk';
import { Link2 } from 'lucide-react';

interface TokenVaultInterruptHandlerProps {
  interrupt: Interrupt | undefined | null;
  onFinish: () => void;
}

/**
 * When the agent needs a federated connection (e.g. Slack), Auth0 raises a Token Vault interrupt.
 * Offer a link to /auth/connect (same pattern as demo-trade-pro) and a way to resume the run.
 */
export function TokenVaultInterruptHandler({
  interrupt,
  onFinish,
}: TokenVaultInterruptHandlerProps) {
  if (!interrupt || !TokenVaultInterrupt.isInterrupt(interrupt.value)) {
    return null;
  }

  const v = interrupt.value;
  const audience = process.env.NEXT_PUBLIC_AUTH0_AUDIENCE ?? '';

  const href =
    typeof window !== 'undefined'
      ? (() => {
          const url = new URL('/auth/connect', window.location.origin);
          url.searchParams.set('connection', v.connection);
          url.searchParams.set('returnTo', '/dashboard');
          url.searchParams.set('scopes', v.requiredScopes?.join(' ') ?? v.scopes.join(' '));
          if (audience) url.searchParams.set('audience', audience);
          return url.toString();
        })()
      : '/auth/connect';

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm dark:border-amber-900 dark:bg-amber-950">
      <p className="font-medium text-amber-900 dark:text-amber-100 mb-2">Connection required</p>
      <p className="text-amber-800 dark:text-amber-200 mb-3">{v.message}</p>
      <div className="flex flex-wrap gap-2">
        <a
          href={href}
          className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-3 py-1.5 text-white hover:bg-amber-700"
        >
          <Link2 className="h-3.5 w-3.5" />
          Connect account
        </a>
        <button
          type="button"
          onClick={onFinish}
          className="rounded-md border border-amber-300 px-3 py-1.5 hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900"
        >
          I finished connecting — continue
        </button>
      </div>
    </div>
  );
}
