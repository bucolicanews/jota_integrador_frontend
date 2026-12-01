import { RefObject } from 'react';
import { useReactToPrint } from 'react-to-print';

/**
 * CSS de impressão portado do jotaCaixa (hooks/use-print.ts) -- layout A4 oficial já
 * validado em produção (cabeçalho/tabela/assinaturas). `react-to-print` injeta isso via
 * `pageStyle` na janela de impressão, além do CSS global da página (sempre copiado, v3+).
 */
const ESTILO_BASE = `
  body { font-family: Arial, sans-serif; margin: 0; padding: 0; color: #000; font-size: 10pt; }
  .print-container { width: 100%; max-width: 100%; padding: 0; }
  h1, h2, h3 { margin-top: 0; page-break-after: avoid; }
  .print-header {
    border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 15px;
    page-break-after: avoid; display: flex; align-items: center; justify-content: space-between;
  }
  .print-header-content { flex-grow: 1; margin-left: 15px; }
  .print-header h1 { font-size: 16px; font-weight: bold; margin: 0; text-align: left; }
  .print-header p { margin: 0; font-size: 10px; color: #555; }
  .print-section { margin-bottom: 15px; padding: 0; page-break-inside: avoid; }
  .print-table { width: 100%; border-collapse: collapse; margin-top: 5px; table-layout: fixed; }
  .print-table th, .print-table td {
    border: 1px solid #ccc; padding: 4px 8px; text-align: left; font-size: 9pt;
    word-wrap: break-word; white-space: normal;
  }
  .print-table th { background-color: #f0f0f0; font-weight: bold; }
  .print-table tfoot tr, .print-table tbody tr:last-child.total-row {
    font-weight: bold; border-top: 2px solid #000; background-color: #e0e0e0;
  }
  .print-signatures { display: flex; justify-content: space-around; margin-top: 40px; page-break-before: avoid; }
  .print-signature-line { width: 40%; border-top: 1px solid #000; padding-top: 5px; text-align: center; font-size: 9pt; }
  @media print {
    .print-table { page-break-inside: auto; }
    .print-table tr { page-break-inside: avoid; page-break-after: auto; }
    .print-table thead { display: table-header-group; }
  }
`;

export const ESTILO_IMPRESSAO_RETRATO = `@page { size: A4 portrait; margin: 15mm; } ${ESTILO_BASE}`;
export const ESTILO_IMPRESSAO_PAISAGEM = `@page { size: A4 landscape; margin: 15mm; } ${ESTILO_BASE}`;

interface OpcoesImpressaoRelatorio {
  contentRef: RefObject<HTMLDivElement>;
  titulo: string;
  paisagem?: boolean;
}

export function useImpressaoRelatorio({ contentRef, titulo, paisagem }: OpcoesImpressaoRelatorio) {
  return useReactToPrint({
    contentRef,
    documentTitle: titulo,
    pageStyle: paisagem ? ESTILO_IMPRESSAO_PAISAGEM : ESTILO_IMPRESSAO_RETRATO,
  });
}
