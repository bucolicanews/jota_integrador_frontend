import DOMPurify from 'dompurify';
import { ESTILOS_IMPRESSAO_QUILL } from './estilosImpressaoQuill';

export interface OpcoesVisualizarImprimir {
  /** Checkbox "Bordas" na barra de ações -- só usado no Modelo (contrato gerado fica simples). */
  comBorda?: boolean;
  /** Se setada, mostra checkbox "Marca d'água" + imagem centralizada (sem rotação, diferente do antigo texto diagonal). */
  marcaDaguaUrl?: string | null;
  /** HTML já resolvido (razão social/CNPJ/título OU texto livre) -- fixo no topo de toda página impressa. */
  cabecalhoHtml?: string | null;
  /** HTML já resolvido (endereço/telefone OU texto livre) -- fixo no fim de toda página impressa. */
  rodapeHtml?: string | null;
}

/**
 * Abre uma janela nova só pra VISUALIZAR (nunca dispara print() automático -- usuário
 * decide, clicando "Imprimir" dentro da própria janela). Cabeçalho/rodapé usam
 * `position: fixed` -- truque padrão pra repetir em toda página impressa sem CSS Paged
 * Media (suporte fraco fora de impressão via Chrome). Bordas/marca d'água (só Modelo) são
 * toggle dentro da janela (DOM puro via atributo inline, não é React -- a janela é um
 * document novo, sem acesso ao bundle do app) -- alternam classe no <body>.
 */
export function abrirJanelaVisualizarImprimir(
  conteudoHtml: string,
  onPopupBloqueado: () => void,
  opcoes?: OpcoesVisualizarImprimir,
): void {
  const temBorda = opcoes?.comBorda ?? false;
  const temMarcaDagua = Boolean(opcoes?.marcaDaguaUrl);
  const cabecalhoHtml = opcoes?.cabecalhoHtml ? DOMPurify.sanitize(opcoes.cabecalhoHtml) : '';
  const rodapeHtml = opcoes?.rodapeHtml ? DOMPurify.sanitize(opcoes.rodapeHtml) : '';

  const barraOpcoesExtras = temBorda || temMarcaDagua
    ? `${temBorda ? '<label><input type="checkbox" onchange="document.body.classList.toggle(\'com-borda\', this.checked)" /> Bordas</label>' : ''}
       ${temMarcaDagua ? '<label><input type="checkbox" checked onchange="document.body.classList.toggle(\'sem-marca-dagua\', !this.checked)" /> Marca d\'água</label>' : ''}`
    : '';

  const htmlContent = `<!DOCTYPE html><html><head><title>Documento</title>
    <style>
      /* Margem de topo maior -- a partir da 2ª página (onde não tem cabeçalho empurrando o
         texto), a 1ª linha ficava colada na margem. @page aplica em toda página igual
         (não dá pra diferenciar só a partir da 2ª via CSS puro), mas na 1ª o cabeçalho já
         ocupa esse espaço, então não faz diferença visual lá. */
      @page { size: A4 portrait; margin: 30mm 20mm 20mm 20mm; }
      /* Reset do default do navegador (user-agent stylesheet dá ~8px de margin no body) --
         sem isso, esse espaço extra soma nos 257mm calculados e empurra o rodapé pra página 2. */
      html, body { margin: 0; padding: 0; }
      body { font-family: Arial, sans-serif; position: relative; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .barra-acoes { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 10mm; padding-bottom: 10mm; border-bottom: 1px solid #ccc; }
      .barra-acoes label { display: flex; align-items: center; gap: 4px; font-size: 14px; cursor: pointer; }
      .barra-acoes button { padding: 8px 16px; font-size: 14px; cursor: pointer; margin-left: auto; }
      @media print { .barra-acoes { display: none; } }
      /* Moldura repetida em TODA página impressa -- um <div> comum com borda que atravessa
         quebra de página só desenha a borda nas pontas do bloco (abre na 1ª, fecha na
         última, nada nas do meio). position:fixed é a única forma confiável de repetir um
         elemento em cada página impressa no Chrome -- por isso a moldura é um elemento
         PRÓPRIO, vazio, desacoplado do conteúdo (nunca o próprio .pagina-documento). */
      .moldura-pagina { display: none; position: fixed; inset: 2mm; border: 2px solid #000; pointer-events: none; }
      /* Só no @media print -- na tela ela ficava por cima da barra de ações (botão Imprimir/checks). */
      @media print { body.com-borda .moldura-pagina { display: block; } }
      body.com-borda .pagina-documento { padding: 10mm; box-sizing: border-box; }
      /* Bloco normal no fluxo (nunca position:fixed) -- combinar fixed com margem do @page
         é inconsistente entre impressoras/navegadores e mistura com o conteúdo. flex column +
         min-height = altura útil do A4 (297mm - 2x20mm de margem) empurra o rodapé pro fim da
         página quando o texto é curto (flex:1 no corpo preenche o espaço sobrando); quando o
         texto é mais longo que 1 página, o rodapé simplesmente vem depois dele -- nunca sobrepõe. */
      .pagina-documento { display: flex; flex-direction: column; min-height: 247mm; box-sizing: border-box; }
      .conteudo-documento { flex: 1 0 auto; }
      .cabecalho-impressao, .rodape-impressao { color: #333; text-align: center; line-height: 1.5; }
      .cabecalho-impressao { border-bottom: 1px solid #999; padding-bottom: 3mm; margin-bottom: 8mm; font-size: 13px; }
      .cabecalho-impressao strong { font-size: 14px; }
      .rodape-impressao { border-top: 1px solid #999; padding-top: 3mm; margin-top: 8mm; font-size: 10px; color: #666; }
      .marca-dagua {
        display: block; position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
        max-width: 60%; max-height: 60%; opacity: 0.12; pointer-events: none; z-index: -1;
      }
      body.sem-marca-dagua .marca-dagua { display: none; }
      ${ESTILOS_IMPRESSAO_QUILL}
    </style>
    </head><body>
      <div class="barra-acoes">
        ${barraOpcoesExtras}
        <button onclick="window.print()">Imprimir</button>
      </div>
      <div class="moldura-pagina"></div>
      ${temMarcaDagua ? `<img class="marca-dagua" src="${opcoes!.marcaDaguaUrl}" alt="" />` : ''}
      <div class="pagina-documento">
        ${cabecalhoHtml ? `<div class="cabecalho-impressao">${cabecalhoHtml}</div>` : ''}
        <div class="conteudo-documento">${DOMPurify.sanitize(conteudoHtml)}</div>
        ${rodapeHtml ? `<div class="rodape-impressao">${rodapeHtml}</div>` : ''}
      </div>
    </body></html>`;

  const janela = window.open('', '_blank', 'width=800,height=600');
  if (!janela) {
    onPopupBloqueado();
    return;
  }
  janela.document.write(htmlContent);
  janela.document.close();
}
