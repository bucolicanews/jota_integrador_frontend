import { useEffect, useState } from 'react';
import { Loader2, PlusCircle, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  listarRubricas,
  listarRubricasFixasFuncionario,
  criarRubricaFixaFuncionario,
  desativarRubricaFixaFuncionario,
} from '../../servicos/folhaPagamento';
import { showError, showSuccess } from '../../utils/toast';

export default function SecaoRubricasFixasFuncionario({ empresaId, funcionarioId }) {
  const [rubricas, setRubricas] = useState([]);
  const [fixas, setFixas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [rubricaId, setRubricaId] = useState('');
  const [modo, setModo] = useState('valor');
  const [valor, setValor] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [removendo, setRemovendo] = useState(null);

  function carregar() {
    setCarregando(true);
    Promise.all([listarRubricas(empresaId, true), listarRubricasFixasFuncionario(empresaId, funcionarioId, true)])
      .then(([rubricasResp, fixasResp]) => {
        setRubricas(rubricasResp);
        setFixas(fixasResp);
      })
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }
  useEffect(carregar, [empresaId, funcionarioId]);

  async function adicionar() {
    if (!rubricaId || !valor) {
      showError('Selecione a rubrica e informe o valor.');
      return;
    }
    setEnviando(true);
    try {
      await criarRubricaFixaFuncionario(empresaId, funcionarioId, {
        rubricaId,
        valor: modo === 'valor' ? Number(valor) : null,
        percentual: modo === 'percentual' ? Number(valor) : null,
      });
      showSuccess('Rubrica fixa adicionada.');
      setRubricaId('');
      setValor('');
      carregar();
    } catch (erro) {
      showError(erro.message);
    } finally {
      setEnviando(false);
    }
  }

  async function remover(id) {
    setRemovendo(id);
    try {
      await desativarRubricaFixaFuncionario(empresaId, funcionarioId, id);
      showSuccess('Rubrica fixa removida.');
      carregar();
    } catch (erro) {
      showError(erro.message);
    } finally {
      setRemovendo(null);
    }
  }

  function nomeRubrica(id) {
    return rubricas.find((r) => r.id === id)?.nome ?? id;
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
      <p className="text-xs text-muted-foreground">
        Comissão %/gratificação fixa recorrente -- entra automático em todo fechamento mensal da folha, sem precisar lançar valor todo mês.
      </p>

      {fixas.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted-foreground">Nenhuma rubrica fixa cadastrada.</p>
      ) : (
        <ul className="space-y-2">
          {fixas.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-md border border-input px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">
                {nomeRubrica(f.rubricaId)} — {f.valor != null ? `R$ ${Number(f.valor).toFixed(2)}` : `${Number(f.percentual).toFixed(2)}% do salário`}
              </span>
              <Button type="button" size="sm" variant="ghost" className="h-7 w-7 flex-shrink-0 p-0" onClick={() => remover(f.id)} disabled={removendo === f.id}>
                {removendo === f.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              </Button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 gap-3 rounded-md border border-input p-3 md:grid-cols-4">
        <div className="space-y-1.5 md:col-span-2">
          <Label>Rubrica</Label>
          <select value={rubricaId} onChange={(e) => setRubricaId(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="">Selecione</option>
            {rubricas.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Tipo</Label>
          <select value={modo} onChange={(e) => setModo(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="valor">Valor fixo (R$)</option>
            <option value="percentual">Percentual do salário (%)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>{modo === 'valor' ? 'Valor (R$)' : 'Percentual (%)'}</Label>
          <Input type="number" step="0.01" min="0.01" value={valor} onChange={(e) => setValor(e.target.value)} />
        </div>
        <div className="md:col-span-4">
          <Button type="button" onClick={adicionar} disabled={enviando} className="w-full md:w-auto">
            {enviando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
            Adicionar
          </Button>
        </div>
      </div>
    </div>
  );
}
