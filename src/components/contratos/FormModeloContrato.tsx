import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Loader2, Upload } from 'lucide-react';
import EditorTemplateTags from './EditorTemplateTags';
import {
  criarModeloContrato,
  atualizarModeloContrato,
  atualizarMarcaDaguaModelo,
  obterCatalogoTags,
  listarBlocosContrato,
} from '../../servicos/contratos';
import { showError, showSuccess } from '../../utils/toast';

interface FormModeloContratoProps {
  empresaId: string;
  modeloInicial?: any | null;
  onSaveComplete: () => void;
}

export default function FormModeloContrato({ empresaId, modeloInicial, onSaveComplete }: FormModeloContratoProps) {
  const isEditing = !!modeloInicial;
  const [titulo, setTitulo] = useState(modeloInicial?.titulo ?? '');
  const [conteudoTemplate, setConteudoTemplate] = useState(modeloInicial?.conteudoTemplate ?? '');
  const [tipoConteudo, setTipoConteudo] = useState<'html' | 'texto'>(modeloInicial?.tipoConteudo ?? 'texto');
  const [tags, setTags] = useState<string[]>([]);
  const [blocos, setBlocos] = useState<any[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Cabeçalho -- 'estruturado' resolve razão social/CNPJ da empresa na hora de imprimir
  // (não digitado aqui, só o título livre que acompanha), 'texto_livre' substitui tudo.
  const [cabecalhoModo, setCabecalhoModo] = useState<'estruturado' | 'texto_livre'>(modeloInicial?.cabecalhoModo ?? 'estruturado');
  const [cabecalhoTitulo, setCabecalhoTitulo] = useState(modeloInicial?.cabecalhoTitulo ?? '');
  const [cabecalhoTextoLivre, setCabecalhoTextoLivre] = useState(modeloInicial?.cabecalhoTextoLivre ?? '');

  // Rodapé -- 'estruturado' é endereço+telefone digitados aqui (sem fonte própria em
  // `empresas` ainda), 'texto_livre' substitui tudo.
  const [rodapeModo, setRodapeModo] = useState<'estruturado' | 'texto_livre'>(modeloInicial?.rodapeModo ?? 'estruturado');
  const [rodapeEndereco, setRodapeEndereco] = useState(modeloInicial?.rodapeEndereco ?? '');
  const [rodapeTelefone, setRodapeTelefone] = useState(modeloInicial?.rodapeTelefone ?? '');
  const [rodapeTextoLivre, setRodapeTextoLivre] = useState(modeloInicial?.rodapeTextoLivre ?? '');

  // Marca d'água -- só disponível depois do modelo existir (upload precisa de um id pra
  // caminho no storage). Modelo novo: salva primeiro, depois abre de novo pra configurar.
  const [marcaDaguaUrl, setMarcaDaguaUrl] = useState<string | null>(modeloInicial?.marcaDaguaUrl ?? null);
  const [enviandoMarcaDagua, setEnviandoMarcaDagua] = useState(false);
  const inputArquivoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    obterCatalogoTags(empresaId)
      .then((catalogo: any[]) => setTags(catalogo.map((t) => t.nome)))
      .catch(() => setTags([]));
    listarBlocosContrato(empresaId)
      .then(setBlocos)
      .catch(() => setBlocos([]));
  }, [empresaId]);

  async function aoEscolherArquivoMarcaDagua(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!arquivo || !modeloInicial) return;
    setEnviandoMarcaDagua(true);
    try {
      const atualizado = await atualizarMarcaDaguaModelo(empresaId, modeloInicial.id, arquivo);
      setMarcaDaguaUrl(atualizado.marcaDaguaUrl);
      showSuccess('Marca d\'água atualizada.');
    } catch (e: any) {
      showError(e.message ?? 'Não foi possível enviar a imagem');
    } finally {
      setEnviandoMarcaDagua(false);
    }
  }

  async function salvar() {
    if (!titulo.trim() || !conteudoTemplate.trim()) {
      setErro('Título e conteúdo são obrigatórios');
      return;
    }
    setErro(null);
    setSalvando(true);
    try {
      const dados = {
        titulo,
        conteudoTemplate,
        tipoConteudo,
        cabecalhoModo,
        cabecalhoTitulo: cabecalhoTitulo || null,
        cabecalhoTextoLivre: cabecalhoTextoLivre || null,
        rodapeModo,
        rodapeEndereco: rodapeEndereco || null,
        rodapeTelefone: rodapeTelefone || null,
        rodapeTextoLivre: rodapeTextoLivre || null,
      };
      if (isEditing) {
        await atualizarModeloContrato(empresaId, modeloInicial.id, dados);
      } else {
        await criarModeloContrato(empresaId, dados);
      }
      showSuccess(`Modelo ${isEditing ? 'atualizado' : 'criado'} com sucesso.`);
      onSaveComplete();
    } catch (e: any) {
      setErro(e.message ?? 'Não foi possível salvar o modelo');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>Título do modelo *</Label>
        <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex: Contrato de Honorários Contábeis" />
      </div>

      <EditorTemplateTags
        conteudo={conteudoTemplate}
        onConteudoChange={setConteudoTemplate}
        tipoConteudo={tipoConteudo}
        onTipoConteudoChange={setTipoConteudo}
        tags={tags}
        blocos={blocos}
      />

      <div className="space-y-2 rounded-md border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="text-sm font-semibold">Cabeçalho</Label>
          <ToggleGroup type="single" size="sm" value={cabecalhoModo} onValueChange={(v) => v && setCabecalhoModo(v as any)}>
            <ToggleGroupItem value="estruturado">Razão social + CNPJ</ToggleGroupItem>
            <ToggleGroupItem value="texto_livre">Texto livre</ToggleGroupItem>
          </ToggleGroup>
        </div>
        {cabecalhoModo === 'estruturado' ? (
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Título (opcional, some embaixo da razão social/CNPJ)</Label>
            <Input value={cabecalhoTitulo} onChange={(e) => setCabecalhoTitulo(e.target.value)} placeholder="Ex: Contrato de Prestação de Serviços" />
          </div>
        ) : (
          <Textarea value={cabecalhoTextoLivre} onChange={(e) => setCabecalhoTextoLivre(e.target.value)} rows={2} placeholder="Texto livre do cabeçalho" />
        )}
      </div>

      <div className="space-y-2 rounded-md border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label className="text-sm font-semibold">Rodapé</Label>
          <ToggleGroup type="single" size="sm" value={rodapeModo} onValueChange={(v) => v && setRodapeModo(v as any)}>
            <ToggleGroupItem value="estruturado">Endereço + telefone</ToggleGroupItem>
            <ToggleGroupItem value="texto_livre">Texto livre</ToggleGroupItem>
          </ToggleGroup>
        </div>
        {rodapeModo === 'estruturado' ? (
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            <Input value={rodapeEndereco} onChange={(e) => setRodapeEndereco(e.target.value)} placeholder="Endereço" />
            <Input value={rodapeTelefone} onChange={(e) => setRodapeTelefone(e.target.value)} placeholder="Telefone" />
          </div>
        ) : (
          <Textarea value={rodapeTextoLivre} onChange={(e) => setRodapeTextoLivre(e.target.value)} rows={2} placeholder="Texto livre do rodapé" />
        )}
      </div>

      <div className="space-y-2 rounded-md border p-3">
        <Label className="text-sm font-semibold">Marca d'água</Label>
        {isEditing ? (
          <div className="flex flex-wrap items-center gap-3">
            {marcaDaguaUrl && <img src={marcaDaguaUrl} alt="Marca d'água atual" className="h-12 w-12 shrink-0 rounded border object-contain" />}
            <input ref={inputArquivoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={aoEscolherArquivoMarcaDagua} />
            <Button type="button" variant="outline" size="sm" disabled={enviandoMarcaDagua} onClick={() => inputArquivoRef.current?.click()}>
              {enviandoMarcaDagua ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Upload className="mr-2 h-3.5 w-3.5" />}
              {marcaDaguaUrl ? 'Trocar imagem' : 'Enviar imagem'}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Salve o modelo primeiro -- depois volte aqui pra enviar a imagem.</p>
        )}
      </div>

      {erro && <p className="text-sm text-destructive">{erro}</p>}

      <Button className="w-full" disabled={salvando} onClick={salvar}>
        {salvando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isEditing ? 'Salvar alterações' : 'Criar modelo'}
      </Button>
    </div>
  );
}
