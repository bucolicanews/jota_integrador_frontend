import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface CampoLinhaDefis {
  chave: string;
  label: string;
  tipo: 'texto' | 'numero';
  largura?: string;
}

interface LinhasRepetiveisDefisProps {
  titulo: string;
  campos: CampoLinhaDefis[];
  linhas: Record<string, string | number>[];
  onChange: (linhas: Record<string, string | number>[]) => void;
}

/**
 * Editor genérico pra qualquer array-de-objeto-plano do payload DEFIS (sócios,
 * estabelecimentos por UF/município, rateios, etc.) -- a doc oficial tem ~12 arrays com
 * esse mesmo formato (uf/codMunicipio/valor + 0-1 campo extra), um componente por array
 * seria puro código repetido.
 */
export default function LinhasRepetiveisDefis({ titulo, campos, linhas, onChange }: LinhasRepetiveisDefisProps) {
  function linhaVazia(): Record<string, string | number> {
    const linha: Record<string, string | number> = {};
    for (const campo of campos) linha[campo.chave] = campo.tipo === 'numero' ? 0 : '';
    return linha;
  }

  function atualizarCampo(indice: number, chave: string, valor: string) {
    const novasLinhas = linhas.map((linha, i) => (i === indice ? { ...linha, [chave]: valor } : linha));
    onChange(novasLinhas);
  }

  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{titulo}</p>
        <Button type="button" size="sm" variant="outline" onClick={() => onChange([...linhas, linhaVazia()])}>
          <Plus className="mr-1 h-3 w-3" /> Adicionar
        </Button>
      </div>
      {linhas.length === 0 && <p className="text-xs text-muted-foreground">Nenhum item.</p>}
      {linhas.map((linha, indice) => (
        <div key={indice} className="flex flex-col gap-2 rounded-md border p-2 sm:flex-row sm:flex-wrap sm:items-end">
          {campos.map((campo) => (
            <div key={campo.chave} className="min-w-0 flex-1 sm:flex-none">
              <Label className="text-xs">{campo.label}</Label>
              <Input
                type={campo.tipo === 'numero' ? 'number' : 'text'}
                value={linha[campo.chave] ?? ''}
                onChange={(e) => atualizarCampo(indice, campo.chave, e.target.value)}
                className={campo.largura ?? 'w-full sm:w-32'}
              />
            </div>
          ))}
          <Button type="button" size="icon" variant="ghost" onClick={() => onChange(linhas.filter((_, i) => i !== indice))}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </div>
      ))}
    </div>
  );
}
