import { useMemo, useRef, useState } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import DOMPurify from 'dompurify';
import { Code, Edit, Tag as TagIcon, Layers } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { renderizarTags } from '../../utils/renderizarTags';
import { tagDeBloco } from '../../utils/tagDeBloco';

interface BlocoDisponivel {
  id: string;
  titulo: string;
  conteudo: string;
}

interface EditorTemplateTagsProps {
  conteudo: string;
  onConteudoChange: (valor: string) => void;
  tipoConteudo: 'html' | 'texto';
  onTipoConteudoChange: (valor: 'html' | 'texto') => void;
  tags: string[];
  blocos?: BlocoDisponivel[];
  label?: string;
}

/**
 * Editor rich-text (react-quill, mesma lib/toolbar do RichTextEditor do jotaCaixa) com
 * toggle pra HTML puro (modo 'texto' aqui é sempre textarea simples -- Quill só entra em
 * jogo quando tipoConteudo='html', que é o default em modelos novos). "Inserir tag" e
 * "Inserir bloco" (cláusula reutilizável, ver blocos_contrato) sempre no cursor -- ambos
 * inserem só a TAG ({{TAG}}/{{BLOCO_<id>}}), nunca o valor/conteúdo final, resolvido de
 * novo a cada geração (ver resolverTagsDeBlocos no backend). No Quill via
 * clipboard.dangerouslyPasteHTML, no textarea via selectionStart/selectionEnd.
 */
export default function EditorTemplateTags({
  conteudo,
  onConteudoChange,
  tipoConteudo,
  onTipoConteudoChange,
  tags,
  blocos = [],
  label = 'Conteúdo do modelo',
}: EditorTemplateTagsProps) {
  const [verFonteHtml, setVerFonteHtml] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const quillRef = useRef<ReactQuill>(null);
  // Ordem de clique nos checkboxes, não ordem da lista -- 1º marcado vira índice 0 e assim
  // por diante, pra inserir os blocos na sequência que o usuário escolheu.
  const [blocosSelecionados, setBlocosSelecionados] = useState<string[]>([]);

  const modules = useMemo(
    () => ({
      toolbar: [
        [{ header: [1, 2, false] }],
        ['bold', 'italic', 'underline', 'strike', 'blockquote'],
        [{ list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
        [{ align: [] }],
        ['link'],
        ['clean'],
      ],
    }),
    [],
  );

  // Quill sempre que não estiver vendo o código-fonte -- "texto simples" e "html" diferem
  // só no que fica salvo/exibido fora daqui (ex: "Código HTML" só aparece em modo html),
  // a experiência de digitar é a mesma nos dois.
  const usaQuill = !verFonteHtml;

  function inserirNoTextarea(marcador: string) {
    const textarea = textareaRef.current;
    if (!textarea) {
      onConteudoChange(conteudo + marcador);
      return;
    }
    const inicio = textarea.selectionStart ?? conteudo.length;
    const fim = textarea.selectionEnd ?? conteudo.length;
    const novoConteudo = conteudo.slice(0, inicio) + marcador + conteudo.slice(fim);
    onConteudoChange(novoConteudo);
    requestAnimationFrame(() => {
      textarea.focus();
      const posicao = inicio + marcador.length;
      textarea.setSelectionRange(posicao, posicao);
    });
  }

  function inserirNoQuill(html: string) {
    const editor = quillRef.current?.getEditor();
    if (!editor) {
      onConteudoChange(conteudo + html);
      return;
    }
    const posicao = editor.getSelection()?.index ?? editor.getLength();
    editor.clipboard.dangerouslyPasteHTML(posicao, html);
    editor.setSelection(posicao + 1, 0);
  }

  function inserirTag(tag: string) {
    const marcador = `{{${tag}}}`;
    if (usaQuill) inserirNoQuill(marcador);
    else inserirNoTextarea(marcador);
  }

  function alternarSelecaoBloco(blocoId: string) {
    setBlocosSelecionados((atual) =>
      atual.includes(blocoId) ? atual.filter((id) => id !== blocoId) : [...atual, blocoId],
    );
  }

  // Insere a TAG do bloco (`{{BLOCO_<id>}}`), nunca o conteúdo em si -- resolvida de novo
  // a cada geração/pré-visualização (ver resolverTagsDeBlocos no backend), então editar o
  // bloco depois muda o texto em todo modelo que usa essa tag, sem reabrir e colar de novo.
  function inserirBlocosSelecionados() {
    if (blocosSelecionados.length === 0) return;
    const separador = usaQuill ? '<p><br></p>' : '\n\n';
    const tagsCombinadas = blocosSelecionados.map((id) => `{{${tagDeBloco(id)}}}`).join(separador);
    if (usaQuill) inserirNoQuill(tagsCombinadas);
    else inserirNoTextarea(tagsCombinadas);
    setBlocosSelecionados([]);
  }

  // Pré-visualização ao lado do editor -- só resolve {{BLOCO_<id>}} (o resto das tags,
  // tipo {{CLIENTE_NOME}}, não tem dado nenhum ainda na hora de montar o MODELO, fica
  // literal mesmo, igual renderizarTags já faz com qualquer tag sem valor). Objetivo é só
  // ajudar a compor o modelo vendo o texto real do bloco, não simular um contrato inteiro.
  const tagsBlocos = useMemo(() => Object.fromEntries(blocos.map((bloco) => [tagDeBloco(bloco.id), bloco.conteudo])), [blocos]);
  const conteudoPreview = useMemo(() => renderizarTags(conteudo, tagsBlocos), [conteudo, tagsBlocos]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label>{label}</Label>
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 px-2.5" disabled={tags.length === 0}>
                <TagIcon className="h-3.5 w-3.5" />
                Inserir tag
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-64 overflow-y-auto">
              <DropdownMenuLabel className="text-xs text-muted-foreground">Clique numa tag pra inserir no cursor</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {tags.map((tag) => (
                <DropdownMenuItem key={tag} onSelect={() => inserirTag(tag)} className="font-mono text-xs">
                  {`{{${tag}}}`}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 px-2.5" disabled={blocos.length === 0}>
                <Layers className="h-3.5 w-3.5" />
                Inserir bloco
                {blocosSelecionados.length > 0 && (
                  <span className="ml-0.5 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                    {blocosSelecionados.length}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-80 w-72 overflow-y-auto" onCloseAutoFocus={(e) => e.preventDefault()}>
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Marque os blocos na ordem que devem entrar no texto
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {blocos.map((bloco) => {
                const ordem = blocosSelecionados.indexOf(bloco.id);
                return (
                  <DropdownMenuItem
                    key={bloco.id}
                    onSelect={(e) => {
                      e.preventDefault();
                      alternarSelecaoBloco(bloco.id);
                    }}
                    className="flex items-center gap-2 text-xs"
                  >
                    <Checkbox checked={ordem !== -1} className="pointer-events-none" />
                    <span className="flex-1">{bloco.titulo}</span>
                    {ordem !== -1 && (
                      <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                        {ordem + 1}
                      </span>
                    )}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuSeparator />
              <Button
                type="button"
                size="sm"
                className="h-8 w-full text-xs"
                disabled={blocosSelecionados.length === 0}
                onClick={inserirBlocosSelecionados}
              >
                Inserir {blocosSelecionados.length > 0 ? `${blocosSelecionados.length} bloco(s)` : 'blocos'} no cursor
              </Button>
            </DropdownMenuContent>
          </DropdownMenu>

          {tipoConteudo === 'html' ? (
            <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 px-2.5" onClick={() => setVerFonteHtml((v) => !v)}>
              {verFonteHtml ? <Edit className="h-3.5 w-3.5" /> : <Code className="h-3.5 w-3.5" />}
              {verFonteHtml ? 'Editor visual' : 'Código HTML'}
            </Button>
          ) : null}

          <div className="flex overflow-hidden rounded-md border">
            <button
              type="button"
              onClick={() => onTipoConteudoChange('texto')}
              className={`px-2.5 py-1.5 text-xs font-medium ${tipoConteudo === 'texto' ? 'bg-primary text-primary-foreground' : 'bg-background'}`}
            >
              Texto simples
            </button>
            <button
              type="button"
              onClick={() => onTipoConteudoChange('html')}
              className={`px-2.5 py-1.5 text-xs font-medium ${tipoConteudo === 'html' ? 'bg-primary text-primary-foreground' : 'bg-background'}`}
            >
              HTML
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div>
          {usaQuill ? (
            <ReactQuill
              ref={quillRef}
              theme="snow"
              value={conteudo}
              onChange={onConteudoChange}
              modules={modules}
              placeholder="Contrato entre {{EMPRESA_RAZAO_SOCIAL}} e {{CLIENTE_NOME}}..."
            />
          ) : (
            <Textarea
              ref={textareaRef}
              value={conteudo}
              onChange={(e) => onConteudoChange(e.target.value)}
              rows={12}
              className="font-mono text-sm"
              placeholder={
                tipoConteudo === 'html'
                  ? '<p>Contrato entre {{EMPRESA_RAZAO_SOCIAL}} e {{CLIENTE_NOME}}...</p>'
                  : 'Contrato entre {{EMPRESA_RAZAO_SOCIAL}} e {{CLIENTE_NOME}}...'
              }
            />
          )}
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">
            Pré-visualização -- blocos já resolvidos, demais tags ficam como estão (só existem dado de verdade na hora de gerar)
          </Label>
          <div className="h-full max-h-[320px] min-h-[200px] overflow-y-auto rounded-md border bg-muted/30 p-3 text-sm">
            {tipoConteudo === 'html' ? (
              <div className="whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(conteudoPreview) }} />
            ) : (
              <p className="whitespace-pre-wrap font-mono text-xs">{conteudoPreview}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
