import type { CSSProperties } from 'react';

export const formatarMoedaImpressao = (valor: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor ?? 0);

export const formatarDataImpressao = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—');

export const formatarCnpjImpressao = (valor: string) => {
  const digitos = (valor ?? '').replace(/\D/g, '');
  return digitos.length === 14 ? digitos.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') : valor ?? '';
};

/** Numérico/monetário: nunca quebra linha dentro da célula (table-layout:fixed + coluna
 * estreita + white-space normal faz "R$ 1.234,56" partir no meio, parecendo cortado). */
export const ESTILO_CELULA_NUMERICA: CSSProperties = { textAlign: 'right', whiteSpace: 'nowrap' };

/** Código da conta (ex: "1.1.01.001"): mesmo problema do valor monetário -- quebrava no
 * meio do código dentro da coluna estreita + indentação por nível. Nunca quebra linha. */
export const ESTILO_CELULA_CODIGO: CSSProperties = { whiteSpace: 'nowrap' };

/** Indentação por nível da conta (nivel 1 = sem indent) -- menor que antes (8px, era
 * 12-14px) pra sobrar mais espaço pro código em si em colunas estreitas. */
export const indentacaoCodigo = (nivel: number) => ({ ...ESTILO_CELULA_CODIGO, paddingLeft: `${8 + (nivel - 1) * 8}px` });
