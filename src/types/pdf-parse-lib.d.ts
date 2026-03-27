declare module 'pdf-parse/lib/pdf-parse' {
  function pdfParse(
    dataBuffer: Buffer,
    options?: unknown,
  ): Promise<{ text: string; numpages?: number }>;
  export default pdfParse;
}
