import { auth0 } from '@/lib/auth0';
import { redirect } from 'next/navigation';
import ChatWindow from '@/components/chat-window';
import Navbar from '@/components/navbar';

export default async function DashboardPage() {
  const session = await auth0.getSession();
  if (!session) redirect('/auth/login');

  return (
    <div className="flex flex-col h-screen">
      <Navbar user={session.user} />
      <main className="flex-1 overflow-hidden">
        <ChatWindow userId={session.user.sub} />
      </main>
    </div>
  );
}
