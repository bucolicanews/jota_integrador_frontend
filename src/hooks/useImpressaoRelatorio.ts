import { RefObject } from 'react';
import { useReactToPrint } from 'react-to-print';

/**
 * CSS de impressão -- layout "documento oficial" (linha de ledger contábil: bordas sólidas
 * pretas, cabeçalho tipo timbre, totais com traço duplo). Reaproveita a estrutura de classes
 * do jotaCaixa (hooks/use-print.ts) mas com visual revisado -- menos margem de página (mais
 * largura útil pra tabela), mais respiro dentro da célula, números nunca quebram linha.
 * `react-to-print` injeta isso via `pageStyle` na janela de impressão, além do CSS global da
 * página (sempre copiado, v3+).
 */
const ESTILO_BASE = `
  body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 0; color: #000; font-size: 10.5pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .print-container { width: 100%; max-width: 100%; padding: 0; }
  h1, h2, h3 { margin-top: 0; page-break-after: avoid; }

  .print-header {
    border-bottom: 3px double #000; padding-bottom: 10px; margin-bottom: 18px;
    page-break-after: avoid;
  }
  .print-header-content { text-align: center; }
  .print-header .razao-social { font-size: 13pt; font-weight: bold; text-transform: uppercase; letter-spacing: 0.3px; }
  .print-header .cnpj { font-size: 10pt; margin-top: 2px; }
  .print-header h1 { font-size: 14pt; font-weight: bold; margin: 10px 0 4px; text-align: center; text-transform: uppercase; letter-spacing: 0.5px; }
  .print-header p.periodo { margin: 0; font-size: 9.5pt; color: #333; text-align: center; }

  .print-section { margin-bottom: 18px; padding: 0; page-break-inside: avoid; }
  .print-section h2 { font-size: 11.5pt; }

  /* Sem grade completa (sem borda vertical entre colunas) -- só linha horizontal leve
     separando cada linha, mais limpo, mais espaço de respiro pra coluna estreita. */
  .print-table { width: 100%; border-collapse: collapse; margin-top: 6px; table-layout: fixed; }
  .print-table th, .print-table td {
    border: none; border-bottom: 1px solid #ddd; padding: 5px 8px; text-align: left; font-size: 9.5pt;
    word-wrap: break-word; white-space: normal; line-height: 1.35;
  }
  .print-table thead th {
    background-color: #e8e8e8; font-weight: bold; text-transform: uppercase; font-size: 8.5pt;
    border-bottom: 2px solid #000; letter-spacing: 0.2px;
  }
  /* Subtotal (parcial de um grupo): traço simples. Total geral/final: traço duplo (convenção
     contábil de "fechamento de conta"), mais destaque visual. */
  .print-table tr.linha-subtotal { font-weight: bold; background-color: #f2f2f2; border-top: 1.5px solid #000; }
  .print-table tr.linha-total-geral { font-weight: bold; background-color: #d8d8d8; border-top: 3px double #000; font-size: 10pt; }
  .print-table tr.linha-sintetica { font-weight: bold; background-color: #f6f6f6; }

  .print-signatures { display: flex; justify-content: space-around; margin-top: 60px; page-break-before: avoid; }
  .print-signature-line { width: 38%; border-top: 1px solid #000; padding-top: 6px; text-align: center; font-size: 9.5pt; }

  .print-rodape { margin-top: 10px; text-align: right; font-size: 7.5pt; color: #666; }

  @media print {
    .print-table { page-break-inside: auto; }
    .print-table tr { page-break-inside: avoid; page-break-after: auto; }
    .print-table thead { display: table-header-group; }
  }
`;

export const ESTILO_IMPRESSAO_RETRATO = `@page { size: A4 portrait; margin: 12mm 14mm; } ${ESTILO_BASE}`;
export const ESTILO_IMPRESSAO_PAISAGEM = `@page { size: A4 landscape; margin: 12mm 14mm; } ${ESTILO_BASE}`;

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
