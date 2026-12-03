import { hasEncryptDictionary } from './pdf-permissions';
// [Spec · 2026-11-24]: detectar en el tráiler si el diploma lleva permisos (/Encrypt n 0 R)

describe('hasEncryptDictionary', () => {
  it('reconoce el tráiler con /Encrypt y descarta el que no lo tiene', () => {
    expect(hasEncryptDictionary('trailer\n<< /Size 12 /Root 2 0 R /Encrypt 11 0 R /ID [<a><b>] >>')).toBe(true);
    expect(hasEncryptDictionary(Buffer.from('trailer\n<< /Size 12 /Root 2 0 R >>'))).toBe(false);
  });
});

// [2026-11-24]: el renderizador graba los permisos → el PDF emitido trae /Encrypt (renderiza un diploma real con pdfmake)
import { CertificatePdfRenderer } from '../infrastructure/pdf/certificate-pdf.renderer';
it('el diploma emitido lleva los permisos grabados', async () => {
  const out = await new CertificatePdfRenderer().render({ code: 'AULA-TEST-0001', recipientName: 'Ana', courseTitle: 'Inglés A1', cefrLevel: 'A1', issuedAt: new Date(), verifyUrl: 'http://localhost/v' });
  const bytes = out.bytes;
  expect(hasEncryptDictionary(bytes.subarray(-4096))).toBe(true);
}, 30_000);
