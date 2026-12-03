// [PDF_PERMISSIONS · 2026-11-24 · diseño 3.4 «Permisos del PDF»]: permisos que se GRABAN en cada diploma (cifrado con contraseña de propietario aleatoria)
// imprimir en alta resolución y copiar/accesibilidad: sí · modificar, anotar, formularios y ensamblar: no | SSOT: el renderizador los aplica y el detalle los muestra
// [Patrón]: Configuration Object | [Principio]: SSOT + DRY | ponytail: es la política del lector de PDF (no criptografía de firma); firma PAdES con certificado si se exige validez eIDAS
export const PDF_PERMISSIONS = {
  printing: 'highResolution',
  copying: true,
  contentAccessibility: true,
  modifying: false,
  annotating: false,
  fillingForms: false,
  documentAssembly: false,
} as const;

// [hasEncryptDictionary]: ¿el PDF guardado lleva el diccionario /Encrypt en su tráiler? (los diplomas anteriores a 2026-11-24 no) | Función pura (testeada)
export const hasEncryptDictionary = (tail: Buffer | string): boolean => /\/Encrypt\s+\d+\s+\d+\s+R/.test(tail.toString('latin1'));
