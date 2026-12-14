'use dom';

import type { DOMProps } from 'expo/dom';
import React, { useEffect } from 'react';

import { base64ToBytes, extractPdfItems } from '@/domain/import/pdfExtract';
import { layoutPdf } from '@/domain/import/pdfLayout';

/**
 * Composant DOM (Expo) : exécute pdf.js dans une WebView sur iPhone / Android, et directement
 * dans la page sur le web. Le PDF est lu sur l'appareil ; rien n'est envoyé sur Internet.
 * pdf.js tourne dans le fil principal (« fake worker ») : le module worker importé
 * s'enregistre lui-même dans globalThis.pdfjsWorker.
 */
export default function PdfTextReader({
  base64,
  onResult,
  onFailure,
  onProgress,
}: {
  base64: string;
  onResult: (result: { text: string; pages: number }) => Promise<void>;
  onFailure: (message: string) => Promise<void>;
  onProgress: (done: number, total: number) => Promise<void>;
  dom?: DOMProps;
}) {
  useEffect(() => {
    let cancelled = false;
    (async () => {
      await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const { pages, numPages } = await extractPdfItems(pdfjs as never, base64ToBytes(base64), (done, total) => {
        if (!cancelled) void onProgress(done, total);
      });
      if (!cancelled) await onResult({ text: layoutPdf(pages), pages: numPages });
    })().catch((e: unknown) => {
      if (cancelled) return;
      const message = e instanceof Error ? e.message : String(e);
      void onFailure(/password/i.test(message) ? 'Ce PDF est protégé par un mot de passe.' : message);
    });
    return () => {
      cancelled = true;
    };
    // Une lecture par fichier : les rappels changent d'identité à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base64]);

  return <div style={{ width: 1, height: 1, overflow: 'hidden' }} />;
}
