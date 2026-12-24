import { Link } from 'react-router-dom';
import {
  Banknote,
  BookOpen,
  Building2,
  DollarSign,
  FileSignature,
  FileStack,
  HandCoins,
  Landmark,
  LifeBuoy,
  ListChecks,
  Receipt,
  Truck,
  Users,
} from 'lucide-react';
import LayoutPrincipal from '../components/layout/LayoutPrincipal';
import { Card, CardContent } from '@/components/ui/card';
import DashboardFinanceiro from '../components/painel/DashboardFinanceiro';
import { useEmpresaAtiva } from '../hooks/useEmpresaAtiva';
import { usePermissaoRecurso } from '../hooks/usePermissaoRecurso';

interface AtalhoModulo {
  nome: string;
  descricao: string;
  caminho: string;
  icone: React.ElementType;
  // Ambos ausentes = núcleo, sempre visível (mesma regra do MenuLateral). Presentes =
  // precisa do módulo licenciado NA EMPRESA e da permissão concedida NO USUÁRIO (dono/
  // sistema sempre passa) -- ver usePermissaoRecurso.
  modulo?: string;
  recurso?: string;
}

interface SecaoAtalhos {
  titulo: string;
  itens: AtalhoModulo[];
}

const SECOES: SecaoAtalhos[] = [
  {
    titulo: 'Contabilidade',
    itens: [
      { nome: 'Lançamentos', descricao: 'Lançamentos manuais em partida dobrada', caminho: '/lancamentos', icone: DollarSign },
      { nome: 'Conciliação Bancária', descricao: 'Importar extrato e conciliar transações', caminho: '/conciliacao-bancaria', icone: Landmark, modulo: 'conciliacao_bancaria' },
      { nome: 'Bancos', descricao: 'Contas de caixa/banco e saldo ao vivo', caminho: '/bancos', icone: Banknote, modulo: 'bancos', recurso: 'bancos' },
      { nome: 'Contas a Pagar', descricao: 'Contas parceladas e pagamentos', caminho: '/contas-a-pagar', icone: Receipt, modulo: 'contas_a_pagar', recurso: 'contas_a_pagar' },
      { nome: 'Contas a Receber', descricao: 'Contas parceladas e recebimentos', caminho: '/contas-a-receber', icone: HandCoins, modulo: 'contas_a_receber', recurso: 'contas_a_receber' },
      { nome: 'Plano de Contas', descricao: 'Hierarquia de contas contábeis', caminho: '/plano-contas', icone: BookOpen },
    ],
  },
  {
    titulo: 'Cadastros',
    itens: [
      { nome: 'Clientes', descricao: 'Cadastro de clientes', caminho: '/clientes', icone: Users },
      { nome: 'Fornecedores', descricao: 'Cadastro de fornecedores', caminho: '/fornecedores', icone: Truck },
      { nome: 'Históricos', descricao: 'Descrições sugeridas pros lançamentos', caminho: '/historicos', icone: ListChecks },
    ],
  },
  {
    titulo: 'Atendimento',
    itens: [
      { nome: 'Protocolos', descricao: 'Rastreamento de entrega de documentos ao cliente', caminho: '/protocolos', icone: FileStack, modulo: 'protocolos' },
      { nome: 'Suporte', descricao: 'Tickets entre empresa, contador e Jota', caminho: '/suporte', icone: LifeBuoy },
    ],
  },
  {
    titulo: 'Contratos & Societário',
    itens: [
      { nome: 'Contratos', descricao: 'Geração e assinatura eletrônica de contratos', caminho: '/contratos', icone: FileSignature, modulo: 'contratos' },
      { nome: 'Documentos Societários', descricao: 'Atas, procurações e documentos societários', caminho: '/documentos-societarios', icone: Building2, modulo: 'documentos_societarios' },
    ],
  },
];

export default function Painel() {
  const { empresaAtiva, empresaId } = useEmpresaAtiva();
  const { podeVer } = usePermissaoRecurso();
  // "Financeiro" = contas a pagar OU contas a receber OU bancos, qualquer um dos três
  // módulo+permissão -- bate com o seed real ("Operador Financeiro" só tem pagar+receber,
  // sem bancos, e ainda assim deveria ver). Nunca mostrar o dashboard pra quem não tem
  // NENHUM dos três (ex: operador só fiscal, com das/notas_fiscais), mesmo com empresa
  // ativa (bug real 2026-12-24: aparecia pra qualquer um).
  const podeVerFinanceiro =
    podeVer('contas_a_pagar', 'contas_a_pagar') || podeVer('contas_a_receber', 'contas_a_receber') || podeVer('bancos', 'bancos');

  return (
    <LayoutPrincipal>
      <div className="mb-6">
        <h1 className="text-2xl font-bold md:text-3xl">Painel</h1>
        {empresaAtiva && (
          <p className="text-sm text-muted-foreground">
            {empresaAtiva.razaoSocial} {empresaAtiva.cnpj && <span className="font-mono">— {empresaAtiva.cnpj}</span>}
          </p>
        )}
      </div>

      {empresaId && podeVerFinanceiro && <DashboardFinanceiro empresaId={empresaId} />}

      {SECOES.map((secao) => {
        const itensVisiveis = secao.itens.filter((item) => podeVer(item.modulo, item.recurso));
        if (itensVisiveis.length === 0) return null;
        return (
          <div key={secao.titulo} className="mb-8">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{secao.titulo}</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {itensVisiveis.map((item) => {
                const Icone = item.icone;
                return (
                  <Link key={item.caminho} to={item.caminho}>
                    <Card className="h-full transition hover:border-primary/50 hover:shadow-md">
                      <CardContent className="flex items-start gap-3 p-4">
                        <div className="rounded-md bg-primary/10 p-2">
                          <Icone className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{item.nome}</p>
                          <p className="text-xs text-muted-foreground">{item.descricao}</p>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </LayoutPrincipal>
  );
}
