'use client';

import { useState, FormEvent } from 'react';
import { toast } from 'sonner';

/**
 * Insurance bill upload form — accepts PDF and images.
 * Adapted from auth0-assistant0 document-upload-form pattern.
 */
export default function DocumentUploadForm() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] ?? null;
    if (selected && !ALLOWED_TYPES.includes(selected.type)) {
      toast.error('Please upload a PDF, PNG, JPG, or WEBP file.');
      e.target.value = '';
      return;
    }
    setFile(selected);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!file) return toast.error('Please select a file.');

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/documents/upload', { method: 'POST', body: formData });
      const data = await res.json();

      if (res.ok) {
        toast.success(`${file.name} uploaded. Extracting policy data...`);
        setFile(null);
        (document.getElementById('bill-upload') as HTMLInputElement).value = '';
      } else {
        const detail =
          typeof data.error === 'string' && data.error ? ` — ${data.error}` : '';
        toast.error(`Upload failed: ${data.message ?? res.statusText}${detail}`);
      }
    } catch {
      toast.error('Unexpected error. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 w-full max-w-md">
      <div>
        <label htmlFor="bill-upload" className="block text-sm font-medium mb-1">
          Upload your car insurance bill
        </label>
        <input
          id="bill-upload"
          type="file"
          onChange={handleFileChange}
          accept=".pdf,.png,.jpg,.jpeg,.webp"
          className="block w-full text-sm border rounded-lg p-2"
        />
        {file && <p className="text-xs text-gray-500 mt-1">Selected: {file.name}</p>}
      </div>
      <button
        type="submit"
        disabled={isUploading || !file}
        className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg disabled:opacity-50"
      >
        {isUploading ? 'Uploading...' : 'Upload & Analyze'}
      </button>
    </form>
  );
}
