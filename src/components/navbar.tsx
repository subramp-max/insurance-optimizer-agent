import Link from 'next/link';
import type { User } from '@auth0/nextjs-auth0/types';

export default function Navbar({ user }: { user: User }) {
  return (
    <nav className="border-b px-6 py-3 flex items-center justify-between">
      <Link href="/dashboard" className="font-semibold text-lg">
        Insurance Optimizer
      </Link>
      <div className="flex items-center gap-4">
        <Link href="/upload" className="text-sm text-gray-600 hover:text-gray-900">
          Upload Bill
        </Link>
        <span className="text-sm text-gray-500">{user.email}</span>
        <a href="/auth/logout" className="text-sm text-red-500 hover:text-red-700">
          Logout
        </a>
      </div>
    </nav>
  );
}
