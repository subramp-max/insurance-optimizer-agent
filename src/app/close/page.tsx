'use client';
import { useEffect } from 'react';

/**
 * Popup close page — used by Auth0 Token Vault popup flow.
 * Mirrors auth0-assistant0 close page exactly.
 */
export default function ClosePage() {
  useEffect(() => {
    window.close();
  }, []);

  return (
    <div className="flex items-center justify-center h-screen">
      <p className="text-gray-500">Connecting your account...</p>
    </div>
  );
}
