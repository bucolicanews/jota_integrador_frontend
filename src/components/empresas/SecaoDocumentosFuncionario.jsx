import { useEffect, useRef, useState } from 'react';
import { Loader2, Upload, Download, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  listarDocumentosFuncionario,
  anexarDocumentoFuncionario,
  baixarDocumentoFuncionario,
  removerDocumentoFuncionario,
} from '../../servicos/folhaPagamento';
import { showError, showSuccess } from '../../utils/toast';

const TIPOS_DOCUMENTO = [
  { valor: 'ctps', rotulo: 'CTPS' },
  { valor: 'rg', rotulo: 'RG' },
  { valor: 'cpf', rotulo: 'CPF' },
  { valor: 'comprovante_residencia', rotulo: 'Comprovante de residência' },
  { valor: 'contrato', rotulo: 'Contrato' },
  { valor: 'outro', rotulo: 'Outro' },
];

export default function SecaoDocumentosFuncionario({ empresaId, funcionarioId }) {
  const [documentos, setDocumentos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [tipo, setTipo] = useState('ctps');
  const [enviando, setEnviando] = useState(false);
  const [processando, setProcessando] = useState(null);
  const inputArquivoRef = useRef(null);

  function carregar() {
    setCarregando(true);
    listarDocumentosFuncionario(empresaId, funcionarioId)
      .then(setDocumentos)
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId, funcionarioId]);

  async function anexar(evento) {
    const arquivo = evento.target.files?.[0];
    if (!arquivo) return;
    setEnviando(true);
    try {
      await anexarDocumentoFuncionario(empresaId, funcionarioId, { arquivo, tipo });
      showSuccess('Documento anexado.');
      carregar();
    } catch (erro) {
      showError(erro.message);
    } finally {
      setEnviando(false);
      if (inputArquivoRef.current) inputArquivoRef.current.value = '';
    }
  }

  async function baixar(documento) {
    setProcessando(documento.id);
    try {
      const blob = await baixarDocumentoFuncionario(empresaId, funcionarioId, documento.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = documento.nomeArquivo;
      link.click();
      URL.revokeObjectURL(url);
    } catch (erro) {
      showError(erro.message);
    } finally {
      setProcessando(null);
    }
  }

  async function remover(documento) {
    setProcessando(documento.id);
    try {
      await removerDocumentoFuncionario(empresaId, funcionarioId, documento.id);
      showSuccess('Documento removido.');
      carregar();
    } catch (erro) {
      showError(erro.message);
    } finally {
      setProcessando(null);
    }
  }

  function rotuloTipo(valor) {
    return TIPOS_DOCUMENTO.find((t) => t.valor === valor)?.rotulo ?? valor;
  }

  if (carregando) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {documentos.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">Nenhum documento anexado.</p>
      ) : (
        <ul className="space-y-2">
          {documentos.map((doc) => (
            <li key={doc.id} className="flex items-center gap-2 rounded-md border border-input px-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{doc.nomeArquivo}</p>
                <p className="text-xs text-muted-foreground">{rotuloTipo(doc.tipo)}</p>
              </div>
              <div className="flex flex-shrink-0 gap-1">
                <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => baixar(doc)} disabled={processando === doc.id}>
                  {processando === doc.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                </Button>
                <Button type="button" size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => remover(doc)} disabled={processando === doc.id}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 gap-3 rounded-md border border-input p-3 md:grid-cols-3">
        <div className="space-y-1.5">
          <Label>Tipo de documento</Label>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            {TIPOS_DOCUMENTO.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.rotulo}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label>Arquivo</Label>
          <input ref={inputArquivoRef} type="file" onChange={anexar} disabled={enviando} className="w-full text-sm" />
        </div>
      </div>
      {enviando && (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Enviando...
        </p>
      )}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Upload className="h-3.5 w-3.5" /> Conteúdo cifrado antes do envio -- nunca fica em texto puro no storage.
      </p>
    </div>
  );
}
