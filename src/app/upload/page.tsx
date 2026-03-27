import { auth0 } from '@/lib/auth0';
import { redirect } from 'next/navigation';
import DocumentUploadForm from '@/components/document-upload-form';
import Navbar from '@/components/navbar';

export default async function UploadPage() {
  const session = await auth0.getSession();
  if (!session) redirect('/auth/login');

  return (
    <div className="flex flex-col h-screen">
      <Navbar user={session.user} />
      <main className="flex-1 flex items-center justify-center p-8">
        <DocumentUploadForm />
      </main>
    </div>
  );
}
