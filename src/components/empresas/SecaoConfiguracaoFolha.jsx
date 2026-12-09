import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { obterConfiguracaoFolha, salvarConfiguracaoFolha } from '../../servicos/folhaPagamento';
import { showError, showSuccess } from '../../utils/toast';

/** RAT/FAP/terceiros/Anexo do Simples/% hora extra -- tudo opcional de propósito (ver
 * migration configuracoes_folha_pagamento), nunca um default que inventa alíquota incerta.
 * Só é exigido pelo backend quando o cálculo precisar (empresa paga INSS patronal, ou há
 * horas extras no ponto eletrônico). */
export default function SecaoConfiguracaoFolha({ empresaId }) {
  const [ratAliquotaPercentual, setRat] = useState('');
  const [fapAjuste, setFap] = useState('');
  const [terceirosPercentual, setTerceiros] = useState('');
  const [anexoSimplesNacional, setAnexo] = useState('');
  const [percentualHoraExtra, setPercentualHoraExtra] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setCarregando(true);
    obterConfiguracaoFolha(empresaId)
      .then((config) => {
        setRat(config?.ratAliquotaPercentual ?? '');
        setFap(config?.fapAjuste ?? '');
        setTerceiros(config?.terceirosPercentual ?? '');
        setAnexo(config?.anexoSimplesNacional ?? '');
        setPercentualHoraExtra(config?.percentualHoraExtra ?? '');
      })
      .catch((erro) => showError(erro.message))
      .finally(() => setCarregando(false));
  }, [empresaId]);

  async function salvar() {
    setSalvando(true);
    try {
      await salvarConfiguracaoFolha(empresaId, {
        ratAliquotaPercentual: ratAliquotaPercentual === '' ? null : Number(ratAliquotaPercentual),
        fapAjuste: fapAjuste === '' ? null : Number(fapAjuste),
        terceirosPercentual: terceirosPercentual === '' ? null : Number(terceirosPercentual),
        anexoSimplesNacional: anexoSimplesNacional || null,
        percentualHoraExtra: percentualHoraExtra === '' ? null : Number(percentualHoraExtra),
      });
      showSuccess('Configuração salva.');
    } catch (erro) {
      showError(erro.message);
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <p className="text-sm text-muted-foreground">Carregando...</p>;

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        RAT e % de terceiros só são exigidos se esta empresa realmente paga INSS patronal (Lucro Presumido/Real, ou Simples Nacional Anexo IV). %
        hora extra só é exigido se houver horas extras registradas no ponto eletrônico.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>RAT (%) -- 1, 2 ou 3</Label>
          <Input type="number" min="1" max="3" step="1" value={ratAliquotaPercentual} onChange={(e) => setRat(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>FAP (ajuste do RAT, padrão 1.00)</Label>
          <Input type="number" min="0" step="0.01" value={fapAjuste} onChange={(e) => setFap(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Terceiros (%) -- Sistema S/INCRA/salário-educação</Label>
          <Input type="number" min="0" step="0.01" value={terceirosPercentual} onChange={(e) => setTerceiros(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label>Anexo do Simples Nacional</Label>
          <select value={anexoSimplesNacional} onChange={(e) => setAnexo(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
            <option value="">Não aplicável</option>
            {['I', 'II', 'III', 'IV', 'V'].map((anexo) => (
              <option key={anexo} value={anexo}>
                Anexo {anexo}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>% hora extra (ex: 50 ou 100)</Label>
          <Input type="number" min="0" step="0.01" value={percentualHoraExtra} onChange={(e) => setPercentualHoraExtra(e.target.value)} />
        </div>
      </div>

      <Button type="button" onClick={salvar} disabled={salvando} className="w-full sm:w-auto">
        {salvando ? 'Salvando...' : 'Salvar configuração'}
      </Button>
    </div>
  );
}
