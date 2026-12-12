// CSS mínimo pra reproduzir as classes que o Quill grava no HTML salvo (ql-align-*,
// ql-indent-*) -- a janela de impressão/visualização é um document novo (window.open('')),
// sem acesso ao quill.snow.css do app, então sem isso o alinhamento/recuo editado no
// Quill não aparece fora do editor (tudo volta pro default do navegador, à esquerda).
export const ESTILOS_IMPRESSAO_QUILL = `
  .ql-align-center { text-align: center; }
  .ql-align-right { text-align: right; }
  .ql-align-justify { text-align: justify; }
  .ql-indent-1 { padding-left: 3em; }
  .ql-indent-2 { padding-left: 6em; }
  .ql-indent-3 { padding-left: 9em; }
  .ql-indent-4 { padding-left: 12em; }
  .ql-indent-5 { padding-left: 15em; }
  .ql-indent-6 { padding-left: 18em; }
  .ql-indent-7 { padding-left: 21em; }
  .ql-indent-8 { padding-left: 24em; }
`;
