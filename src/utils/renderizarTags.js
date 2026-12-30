// Mirror do common/tags/renderizar-tags.ts do backend -- usado só pro preview client-side
// de Documentos Societários (que não tem endpoint de preview dedicado, diferente de
// Contratos) e no editor de modelo (EditorTemplateTags). Regra de domínio pura sem
// estado, duplicar é mais simples que criar uma chamada de rede só pra isso.
//
// Várias passadas -- um BLOCO_<id> pode trazer outras tags no próprio conteúdo (cláusula
// reutilizável com {{CLIENTE_RAZAO_SOCIAL}} dentro, por exemplo), e uma única `.replace()`
// nunca re-escaneia o texto que ela mesma substituiu.
export function renderizarTags(template, valores) {
  let resultado = template;
  let anterior;
  let iteracoes = 0;
  const LIMITE_ITERACOES = 5;

  do {
    anterior = resultado;
    resultado = anterior.replace(/\{\{\s*([A-Z0-9_]+)\s*\}\}/g, (correspondencia, nomeTag) => {
      const valor = valores[nomeTag];
      return valor !== undefined ? valor : correspondencia;
    });
    iteracoes++;
  } while (resultado !== anterior && iteracoes < LIMITE_ITERACOES);

  return resultado;
}

export function extrairTagsDoTemplate(template) {
  const encontradas = new Set();
  const regex = /\{\{\s*([A-Z0-9_]+)\s*\}\}/g;
  let correspondencia;
  while ((correspondencia = regex.exec(template)) !== null) {
    encontradas.add(correspondencia[1]);
  }
  return [...encontradas];
}
