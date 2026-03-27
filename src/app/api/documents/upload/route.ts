import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { auth0 } from '@/lib/auth0';
import { db } from '@/lib/db';
import { policyDocuments, userPolicies } from '@/lib/db/schema/policy-documents';
import { extractPolicyData } from '@/lib/extraction/extract-policy';

const ALLOWED_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
const MAX_MB = 20;
const MAX_BYTES = MAX_MB * 1024 * 1024;

export async function POST(request: NextRequest) {
  const session = await auth0.getSession(request);
  if (!session) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const user = session.user;

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ message: 'No file provided.' }, { status: 400 });
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { message: `Invalid file type. Allowed: ${ALLOWED_TYPES.join(', ')}` },
        { status: 400 },
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { message: `File too large. Max ${MAX_MB}MB.` },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Extract raw text from PDF; images go directly to LLM vision
    let rawText: string | null = null;
    if (file.type === 'application/pdf') {
      // Use lib/pdf-parse.js, not package `main` (index.js) — index runs a debug path that
      // reads ./test/data/05-versions-space.pdf when bundled (see pdf-parse index.js).
      const mod = await import('pdf-parse/lib/pdf-parse');
      const pdfParse =
        typeof mod === 'object' && mod && 'default' in mod && typeof mod.default === 'function'
          ? mod.default
          : (mod as unknown as (b: Buffer) => Promise<{ text: string }>);
      const parsed = await pdfParse(buffer);
      rawText = parsed.text;
    }

    // Store the document
    const [doc] = await db
      .insert(policyDocuments)
      .values({
        userId: user.sub,
        userEmail: user.email!,
        content: buffer,
        fileName: file.name,
        fileType: file.type,
        status: 'processing',
      })
      .returning();

    // Write FGA ownership tuple (skip when Auth0 FGA is not configured — common in local dev)
    if (process.env.FGA_STORE_ID?.trim()) {
      const { addPolicyRelation } = await import('@/lib/fga/fga');
      await addPolicyRelation(user.email!, doc.id);
    } else {
      console.warn('FGA_STORE_ID not set; skipping OpenFGA policy_document tuple');
    }

    // Extract structured policy data via LLM
    const extracted = await extractPolicyData(rawText, buffer, file.type);

    const num = (n: number | null) => (n == null ? null : String(n));

    await db.insert(userPolicies).values({
      documentId: doc.id,
      userId: user.sub,
      carrier: extracted.carrier,
      premium: num(extracted.premium),
      policyTerm: extracted.policyTerm,
      deductibleComprehensive: num(extracted.deductibleComprehensive),
      deductibleCollision: num(extracted.deductibleCollision),
      liabilityBodilyInjury: extracted.liabilityBodilyInjury,
      liabilityPropertyDamage: extracted.liabilityPropertyDamage,
      uninsuredMotorist: extracted.uninsuredMotorist,
      vehicleYear: extracted.vehicleYear,
      vehicleMake: extracted.vehicleMake,
      vehicleModel: extracted.vehicleModel,
      vehicleVin: extracted.vehicleVin,
      extractionConfidence: extracted.extractionConfidence,
    });

    // Mark document as done
    await db.update(policyDocuments).set({ status: 'done' }).where(eq(policyDocuments.id, doc.id));

    return NextResponse.json(
      { message: 'Insurance bill uploaded and extracted successfully.', documentId: doc.id },
      { status: 200 },
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unexpected error';
    console.error('Upload error:', error);
    return NextResponse.json({ message: 'Upload failed.', error: msg }, { status: 500 });
  }
}
