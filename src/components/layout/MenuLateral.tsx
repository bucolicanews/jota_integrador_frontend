import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { BarChart3, Banknote, Bot, BookOpen, BrainCircuit, Building2, ClipboardList, Clock, CloudDownload, Coins, Copy, CreditCard, DollarSign, FileArchive, FileCheck2, FileSearch, FileSignature, FileStack, FileText, FileTextIcon, HandCoins, Home, Inbox, KeyRound, Landmark, Layers, LayoutDashboard, LifeBuoy, Link2, ListChecks, ListPlus, ListTree, PiggyBank, Receipt, ReceiptText, Rss, Scale, Search, Settings, Settings2, ShieldCheck, TrendingUp, Truck, Upload, UserCog, Users, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { usePermissaoRecurso } from '../../hooks/usePermissaoRecurso';
import { useRegimeTributarioAtivo } from '../../hooks/useRegimeTributarioAtivo';

// Sem acento, sem caixa -- mesmo princípio da busca rápida de produtos do DeliveryHub
// e da busca de notas fiscais (src/pages/NotasFiscais.tsx).
const normalizarBusca = (texto: string) => texto.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();

interface ItemMenu {
  nome: string;
  caminho: string;
  icone: React.ElementType;
  // Ausente = núcleo, sempre visível. Presente = só aparece se a empresa ativa tiver o
  // módulo liberado (useModulosLicenciados) -- ver docs do backend em @common/modulos.
  modulo?: string;
  // Ausente = qualquer papel autenticado. Presente = só aparece pros papéis listados
  // (mesmo catálogo de src/auth/dominio/papel.ts do backend, que sempre revalida de novo).
  // Só pra ação exclusiva de papel de SISTEMA (dono/plataforma literal) -- nunca usar pra
  // algo que um papel CUSTOMIZADO devesse poder acessar (nome customizado nunca bate aqui).
  papeis?: string[];
  // Mesma ideia de `papeis`, mas por ESCOPO (plataforma/contador/empresa) em vez de nome --
  // usar quando o backend já resolve por escopo/vínculo (não por nome de papel), pra não
  // esconder o item de um papel CUSTOMIZADO que tem o escopo certo (ex: "Operador
  // Financeiro" de escopo contador vendo "Carteira de Empresas"/"Auditoria").
  escopos?: string[];
  // Ausente = não é restringível por permissão individual (dono sempre vê, operador também
  // sempre vê). Presente = pra OPERADOR_CONTADOR/OPERADOR_EMPRESA, só aparece se esse
  // usuário específico tiver "recurso:visualizar" concedido (usuario_permissoes, mesmo
  // catálogo que o PermissoesGuard do backend já reforça em cada endpoint -- isso aqui é
  // só UX, não é a camada de segurança real).
  recurso?: string;
  // Item sem tela própria ainda (ex: SPED Fiscal, sem backend) -- aparece no menu pra dar
  // visão do conjunto, mas não navega (sem Link, sem rota quebrada).
  emBreve?: boolean;
}

interface SecaoMenu {
  titulo: string;
  itens: ItemMenu[];
  // Ausente = qualquer regime (ou empresa sem regime definido ainda). Presente = seção
  // inteira só aparece se o regimeTributario da empresa ativa bater com um da lista
  // (useRegimeTributarioAtivo). MEI e Simples Nacional são regimes distintos -- MEI nunca
  // deveria ver PGDAS-D/DEFIS, nem Simples Nacional "regular" ver CCMEI/PGMEI/DASN-SIMEI.
  regimes?: string[];
}

// Escopos que navegam a carteira (contador de verdade + plataforma, que usa o workspace fixo
// da própria Jota) -- mesmo grupo que antes só existia espalhado no CabecalhoContabil (shell
// legado dos /contabil/* substituído por este MenuLateral). Por escopo, não por nome de papel
// -- os endpoints por trás (GET /empresas, /logs-auditoria) já resolvem por escopo/vínculo.
const ESCOPOS_CARTEIRA = ['plataforma', 'contador'];
const PAPEIS_PLATAFORMA = ['SUPER_ADMIN', 'ADMIN_FINANCEIRO', 'ADMIN_SUPORTE'];
// Autoatendimento do PRÓPRIO escritório do contador -- não faz sentido pra admin (não é
// um contador, não tem assinatura/honorários/créditos próprios pra gerenciar aqui; a
// visão dele sobre o que cada contador comprou/deve já existe via o botão "Créditos" na
// tela "Contadores", não precisa deste link de autoatendimento no menu).
const PAPEIS_ESCRITORIO_CONTADOR = ['CONTADOR_DONO', 'OPERADOR_CONTADOR'];

// Cresce módulo a módulo conforme cada tela do jotaCaixa é portada -- não lista links
// pra telas que ainda não existem (evita link morto).
const SECOES_MENU: SecaoMenu[] = [
  {
    titulo: 'Geral',
    itens: [
      { nome: 'Painel', caminho: '/painel', icone: Home },
      // Backend exige "das" OU "notas_fiscais" (PainelFiscalController.exigirPermissaoFiscal,
      // PermissoesGuard não cobre OR de 2 chaves) -- aqui só dá pra filtrar por 1 recurso,
      // "das" cobre o caso real (operador fiscal), pedido explícito 2026-12-24: quem só tem
      // financeiro (contas a pagar/receber/bancos) nunca deveria ver isso no menu.
      { nome: 'Painel Fiscal', caminho: '/painel-fiscal', icone: ReceiptText, recurso: 'das' },
      { nome: 'Carteira de Empresas', caminho: '/contabil/empresas', icone: LayoutDashboard, escopos: ESCOPOS_CARTEIRA, recurso: 'carteira_empresas' },
      { nome: 'Minha Empresa', caminho: '/fiscal', icone: Building2, papeis: ['EMPRESARIO_DONO'] },
      { nome: 'Créditos', caminho: '/creditos', icone: Coins, papeis: ['EMPRESARIO_DONO'] },
      { nome: 'Minha Assinatura', caminho: '/minha-assinatura', icone: CreditCard, papeis: ['EMPRESARIO_DONO'] },
    ],
  },
  // Tarefas saiu de "Geral" pra seção própria (ajuste fino de menu, 2026-12-01). Pipeline
  // (2026-12-24) é painel da MESMA tela (/tarefas, aba), aberto via `?view=pipeline`.
  // Quadros/Colunas também têm página própria (lista/card/filtro, ver
  // [[feedback_admin_catalogo_lista_pagina_propria]]) além dos dialogs que já existiam
  // dentro de Tarefas.tsx (pedido explícito do usuário pra não mexer no que funcionava --
  // as duas formas convivem, com os mesmos endpoints por baixo). Modelos só existe como
  // página própria (nunca teve dialog em Tarefas.tsx).
  {
    titulo: 'Tarefas',
    itens: [
      { nome: 'Tarefas', caminho: '/tarefas', icone: ClipboardList, modulo: 'tarefas', recurso: 'tarefas' },
      { nome: 'Quadros', caminho: '/quadros-tarefas', icone: Layers, modulo: 'tarefas', recurso: 'tarefas' },
      { nome: 'Colunas', caminho: '/colunas-tarefas', icone: Settings, modulo: 'tarefas', recurso: 'tarefas' },
      { nome: 'Modelos', caminho: '/modelos-quadro-tarefas', icone: ListChecks, modulo: 'tarefas', papeis: ['SUPER_ADMIN'] },
      { nome: 'Pipeline', caminho: '/tarefas?view=pipeline', icone: Rss, modulo: 'tarefas', recurso: 'tarefas' },
    ],
  },
  // Ativas/Atrasadas/Em Andamento/Concluídas (2026-12-24) são páginas próprias
  // (/licencas/ativas etc, componente único LicencasPorStatus.tsx com lista/card) --
  // status é por LICENÇA (ciclo mais recente dela), não agregado por ano como o dashboard
  // de /licencas (que continua sendo a tela principal de cadastro).
  {
    titulo: 'Licenças',
    itens: [
      { nome: 'Painel de Licenças', caminho: '/painel-licencas', icone: LayoutDashboard, modulo: 'licencas', recurso: 'licencas' },
      { nome: 'Licenças', caminho: '/licencas', icone: ShieldCheck, modulo: 'licencas', recurso: 'licencas' },
      { nome: 'Ativas', caminho: '/licencas/ativas', icone: ShieldCheck, modulo: 'licencas', recurso: 'licencas' },
      { nome: 'Atrasadas', caminho: '/licencas/atrasadas', icone: Clock, modulo: 'licencas', recurso: 'licencas' },
      { nome: 'Em Andamento', caminho: '/licencas/em-andamento', icone: ListChecks, modulo: 'licencas', recurso: 'licencas' },
      { nome: 'Concluídas', caminho: '/licencas/concluidas', icone: FileCheck2, modulo: 'licencas', recurso: 'licencas' },
    ],
  },
  // Simples Nacional reúne as obrigações específicas desse regime -- DAS/CCMEI saíram da
  // antiga seção "Fiscal" (ajuste fino de menu, 2026-12-01). CCMEI saiu de aqui pra "MEI"
  // (módulo próprio, 2026-12-03) -- é exclusivo de MEI, não de Simples Nacional em geral.
  // PGDAS-D (apuração/transmissão da declaração) veio de "Fiscal" pra cá, mesmo motivo
  // (2026-12-05). Seção inteira só aparece pra empresa com regime 'simples_nacional' --
  // MEI é regime próprio, não vê isso (2026-12-18).
  {
    titulo: 'Simples Nacional',
    regimes: ['simples_nacional'],
    itens: [
      // Módulo próprio (2026-12-18) -- plano "Simples básico" libera só isso + Caixa
      // Postal, sem precisar do pacote completo (DAS/Consultas/DEFIS).
      { nome: 'PGDAS-D', caminho: '/apuracao-tributaria', icone: Scale, modulo: 'fiscal_pgdas', recurso: 'notas_fiscais' },
      { nome: 'DAS', caminho: '/das', icone: ReceiptText, modulo: 'fiscal_completo', recurso: 'das' },
      // CONSULTIMADECREC14/COMPARRECADACAO72/CONTACONSDOCARRPG73 -- os únicos 3 que
      // sobraram aqui não são exclusivos de MEI (os exclusivos foram pra "MEI").
      { nome: 'Consultas Avançadas', caminho: '/das/consultas-avancadas', icone: FileSearch, modulo: 'fiscal_completo', recurso: 'das' },
      // DEFIS (declaração sócio-econômica e fiscal) -- Simples Nacional ME/EPP, nunca MEI
      // (MEI usa DASN-SIMEI, em "MEI"). 2026-12-05.
      { nome: 'Declaração Anual (DEFIS)', caminho: '/simples-nacional/defis', icone: FileSignature, modulo: 'fiscal_completo', recurso: 'das' },
    ],
  },
  // MEI (Microempreendedor Individual) -- módulo próprio em destaque, 2026-12-03: reúne
  // TODA ferramenta exclusiva de MEI (CCMEI + PGMEI + DASN-SIMEI + parcelamento),
  // antes espalhada entre "Simples Nacional" e "Consultas Avançadas". Seção inteira só
  // aparece pra empresa com regime 'mei' (2026-12-18).
  {
    titulo: 'MEI',
    regimes: ['mei'],
    itens: [
      // Módulos quebrados (2026-12-18) -- plano "MEI básico" libera CCMEI + PGMEI + Caixa
      // Postal; Declaração Anual (DASN-SIMEI) e Parcelamento só entram com fiscal_completo.
      { nome: 'CCMEI', caminho: '/ccmei', icone: FileCheck2, modulo: 'fiscal_basico', recurso: 'ccmei' },
      // Mesma tela /das do Simples Nacional (2026-12-21) -- lista mês a mês, sincroniza,
      // PDF, 2ª via e status pago/vencido já funcionam pros dois regimes (ver Das.tsx).
      { nome: 'DAS', caminho: '/das', icone: ReceiptText, modulo: 'fiscal_pgmei', recurso: 'das' },
      // Benefício (ATUBENEFICIO23) e Dívida Ativa (DIVIDAATIVA24) -- ferramentas por
      // ano/período, não cabem na tabela mês a mês de /das (MeiDas.tsx).
      { nome: 'Benefício e Dívida Ativa', caminho: '/mei/das', icone: HandCoins, modulo: 'fiscal_pgmei', recurso: 'das' },
      { nome: 'Declaração Anual', caminho: '/mei/declaracao-anual', icone: FileSignature, modulo: 'fiscal_completo', recurso: 'das' },
      { nome: 'Parcelamento', caminho: '/mei/parcelamento', icone: HandCoins, modulo: 'fiscal_completo', recurso: 'das' },
    ],
  },
  // NF-e/NFC-e (mercadoria) -- "Notas Fiscais" renomeado "NFe/NFC-e" pra distinguir de NFS-e
  // (serviço), que tem seção própria ao lado.
  {
    titulo: 'Notas Fiscais',
    itens: [
      { nome: 'NFe/NFC-e', caminho: '/notas-fiscais', icone: FileStack, recurso: 'notas_fiscais' },
      // Busca automática direto na SEFAZ (NFeDistribuicaoDFe) -- segunda via de captura em
      // paralelo ao agente local, mesmo recurso de permissão (2026-12-08).
      { nome: 'Importação Automática', caminho: '/notas-fiscais/importacao-automatica', icone: CloudDownload, recurso: 'notas_fiscais' },
    ],
  },
  // NFS-e (serviço) -- "Notas de Serviço" (recebidas/tomadas) e "Emissão de NFS-e" (emitidas
  // pela própria empresa) juntas, separado de NF-e/NFC-e (mercadoria).
  {
    titulo: 'NFS-e',
    itens: [
      { nome: 'Serviços Tomados', caminho: '/notas-servico', icone: FileStack, recurso: 'notas_servico' },
      // Só aparece com fiscal_completo (2026-12-18) -- emissão própria de NFS-e é parte do
      // pacote fiscal completo (Lucro Presumido), não entra no MEI/Simples básico.
      { nome: 'Emitir NFS-e', caminho: '/nfse-emitidas', icone: FileStack, modulo: 'fiscal_completo', recurso: 'nfse_emissao' },
    ],
  },
  // Fiscal agora só configuração -- PGDAS-D foi pra "Simples Nacional" (ajuste fino de
  // menu, 2026-12-05), DAS/CCMEI já tinham ido antes, Caixa Postal foi pra "Receita
  // Federal" (2026-12-01). DCTFWEB entrou aqui (2026-12-08), não em "Simples Nacional" --
  // diferente de DEFIS/DASN-SIMEI/PGDAS-D, não é exclusivo desse regime.
  {
    titulo: 'Fiscal',
    itens: [
      { nome: 'DCTFWeb', caminho: '/fiscal/dctfweb', icone: FileSignature, modulo: 'fiscal_completo', recurso: 'das' },
      { nome: 'Configuração', caminho: '/contabil/configuracoes-fiscais', icone: Settings, escopos: ESCOPOS_CARTEIRA, recurso: 'configuracoes_fiscais' },
    ],
  },
  // Tudo que é correspondência/consulta direto com a Receita Federal -- Caixa Postal saiu
  // de "Fiscal", Consulta CNPJ saiu de "Cadastro" (ajuste fino de menu, 2026-12-01).
  {
    titulo: 'Receita Federal',
    itens: [
      { nome: 'Caixa Postal', caminho: '/caixa-postal', icone: Inbox, modulo: 'fiscal_caixa_postal', recurso: 'caixa_postal' },
      { nome: 'Consulta CNPJ', caminho: '/contabil/consulta-cnpj', icone: Search, papeis: ['SUPER_ADMIN', 'ADMIN_FINANCEIRO', 'ADMIN_SUPORTE', 'CONTADOR_DONO', 'OPERADOR_CONTADOR'] },
    ],
  },
  // eSocial saiu de "Contabilidade" pra seção própria (ajuste fino de menu, 2026-12-01).
  {
    titulo: 'Folha de Pagamento',
    itens: [
      // Backend exige "folha_pagamento" OU "esocial" (PainelFolhaController.exigirPermissaoFolha,
      // mesmo motivo de PainelFiscalController) -- aqui só dá pra filtrar por 1 recurso,
      // "folha_pagamento" cobre o caso real.
      { nome: 'Painel de Folha', caminho: '/painel-folha', icone: LayoutDashboard, modulo: 'lancamentos', recurso: 'folha_pagamento' },
      { nome: 'Folha de Pagamento', caminho: '/folha-pagamento', icone: Users, modulo: 'lancamentos', recurso: 'folha_pagamento' },
      { nome: 'eSocial', caminho: '/esocial', icone: Upload, modulo: 'lancamentos', recurso: 'esocial' },
    ],
  },
  // Contabilidade reúne lançamento + todo relatório contábil (balancete/DRE/balanço/
  // razão vieram da antiga seção "Relatórios", removida -- não sobrava nada nela depois
  // de Fluxo de Caixa ir pra "Caixa"). Históricos veio de "Cadastros" (é histórico de
  // lançamento, não cadastro).
  {
    titulo: 'Contabilidade',
    itens: [
      { nome: 'Lançamentos', caminho: '/lancamentos', icone: DollarSign, modulo: 'lancamentos', recurso: 'lancamentos' },
      { nome: 'Configuração de Lançamentos', caminho: '/configuracao-lancamentos', icone: Settings, modulo: 'lancamentos', recurso: 'lancamentos' },
      { nome: 'Balancete', caminho: '/relatorios/balancete', icone: FileTextIcon, modulo: 'relatorios', recurso: 'relatorios' },
      { nome: 'DRE', caminho: '/relatorios/dre', icone: BarChart3, modulo: 'relatorios', recurso: 'relatorios' },
      { nome: 'Balanço Patrimonial', caminho: '/relatorios/balanco', icone: Scale, modulo: 'relatorios', recurso: 'relatorios' },
      { nome: 'Plano de Contas', caminho: '/plano-contas', icone: BookOpen, modulo: 'plano_contas', recurso: 'plano_contas' },
      { nome: 'Razão', caminho: '/relatorios/razao', icone: BookOpen, modulo: 'relatorios', recurso: 'relatorios' },
      { nome: 'Históricos', caminho: '/historicos', icone: ListChecks, modulo: 'historicos', recurso: 'historicos' },
    ],
  },
  // Seção própria pra reunir TODO item de agente de IA (antes espalhado entre
  // "Contabilidade" e "Administração") -- cadastro/config são SUPER_ADMIN, comprovantes e
  // BYOK seguem o módulo/recurso que já tinham.
  {
    titulo: 'Agentes',
    itens: [
      { nome: 'Agente de Comprovantes', caminho: '/agente-comprovantes', icone: Bot, modulo: 'agente_comprovantes', recurso: 'agente_comprovantes' },
      { nome: 'Comprovantes', caminho: '/comprovantes-pendentes', icone: Inbox, modulo: 'agente_comprovantes', recurso: 'agente_comprovantes' },
      { nome: 'Agentes de IA -- minha chave', caminho: '/agentes-ia/minha-chave-llm', icone: BrainCircuit, recurso: 'agentes_ia' },
      { nome: 'Agentes de IA', caminho: '/admin/agentes-ia', icone: BrainCircuit, papeis: ['SUPER_ADMIN'] },
      { nome: 'Agentes -- Configuração', caminho: '/admin/agentes-ia/configuracao', icone: Settings2, papeis: ['SUPER_ADMIN'] },
    ],
  },
  // As 3 obrigações SPED juntas numa aba só, pra visão de conjunto -- gated por um módulo
  // licenciável só ("sped", 2026-12-01), Fiscal/Contábil/Contribuições sempre liberados/
  // revogados em conjunto, nunca granular por obrigação.
  {
    titulo: 'SPED',
    itens: [
      { nome: 'SPED Fiscal', caminho: '/sped-fiscal', icone: FileArchive, modulo: 'sped', recurso: 'notas_fiscais' },
      { nome: 'SPED Contábil (ECD)', caminho: '/sped-contabil', icone: FileArchive, modulo: 'sped', recurso: 'sped_contabil' },
      { nome: 'SPED Contribuições', caminho: '/sped-contribuicoes', icone: FileArchive, modulo: 'sped', recurso: 'notas_fiscais' },
    ],
  },
  // Caixa separado de Contabilidade -- fluxo de caixa/contas a pagar/receber é operação
  // de caixa do dia a dia, não relatório/lançamento contábil.
  {
    titulo: 'Caixa',
    itens: [
      { nome: 'Caixa', caminho: '/caixa', icone: Wallet, modulo: 'bancos', recurso: 'bancos' },
      { nome: 'Fluxo de Caixa', caminho: '/relatorios/fluxo-caixa', icone: TrendingUp, modulo: 'relatorios', recurso: 'relatorios' },
      { nome: 'Contas a Pagar', caminho: '/contas-a-pagar', icone: Receipt, modulo: 'contas_a_pagar', recurso: 'contas_a_pagar' },
      { nome: 'Contas a Receber', caminho: '/contas-a-receber', icone: HandCoins, modulo: 'contas_a_receber', recurso: 'contas_a_receber' },
    ],
  },
  // Banco separado de Caixa -- é conciliação/mapeamento bancário, não a visão de caixa
  // (contas a pagar/receber) nem a contábil.
  {
    titulo: 'Banco',
    itens: [
      { nome: 'Contas e Saldos', caminho: '/contas-saldos', icone: PiggyBank, modulo: 'bancos', recurso: 'bancos' },
      { nome: 'Bancos', caminho: '/bancos', icone: Banknote, modulo: 'bancos', recurso: 'bancos' },
      { nome: 'Conciliação Bancária', caminho: '/conciliacao-bancaria', icone: Landmark, modulo: 'conciliacao_bancaria', recurso: 'conciliacao_bancaria' },
      { nome: 'Sugestões de Extrato', caminho: '/sugestoes-extrato', icone: ListPlus, modulo: 'conciliacao_bancaria', recurso: 'sugestoes_extrato' },
      { nome: 'Mapeamento', caminho: '/mapeamento', icone: Link2, modulo: 'conciliacao_bancaria', recurso: 'mapeamento' },
    ],
  },
  // Usuários veio de "Administração" pra cá -- é cadastro de gente, igual Cliente/
  // Fornecedor. "Usuários" aparece 2x: contador/plataforma gerencia o PRÓPRIO time (nunca
  // depende de módulo de empresa-cliente), empresa gerencia o time dela (trava por módulo
  // do plano assinado). Um usuário só bate com UM dos papeis do par, nunca os dois -- sem
  // colisão de key em runtime.
  {
    titulo: 'Cadastro',
    itens: [
      { nome: 'Clientes', caminho: '/clientes', icone: Users, modulo: 'clientes', recurso: 'clientes' },
      { nome: 'Fornecedores', caminho: '/fornecedores', icone: Truck, modulo: 'fornecedores', recurso: 'fornecedores' },
      { nome: 'Usuários', caminho: '/admin/usuarios', icone: UserCog, papeis: ['SUPER_ADMIN', 'CONTADOR_DONO'] },
      { nome: 'Usuários', caminho: '/admin/usuarios', icone: UserCog, papeis: ['EMPRESARIO_DONO'], modulo: 'usuarios' },
    ],
  },
  {
    titulo: 'Escritório',
    itens: [
      { nome: 'Assinatura', caminho: '/contabil/assinatura', icone: CreditCard, papeis: PAPEIS_ESCRITORIO_CONTADOR },
      { nome: 'Honorários', caminho: '/contabil/honorarios', icone: Coins, papeis: PAPEIS_ESCRITORIO_CONTADOR },
      { nome: 'Créditos', caminho: '/contabil/creditos', icone: Banknote, papeis: PAPEIS_ESCRITORIO_CONTADOR },
      { nome: 'Auditoria', caminho: '/contabil/auditoria', icone: ClipboardList, escopos: ESCOPOS_CARTEIRA, recurso: 'auditoria' },
    ],
  },
  {
    titulo: 'Atendimento',
    itens: [
      { nome: 'Protocolos', caminho: '/protocolos', icone: FileStack, modulo: 'protocolos', recurso: 'protocolos' },
      { nome: 'Suporte', caminho: '/suporte', icone: LifeBuoy, recurso: 'suporte' },
    ],
  },
  {
    titulo: 'Contratos',
    itens: [
      { nome: 'Contratos', caminho: '/contratos', icone: FileSignature, modulo: 'contratos', recurso: 'contratos' },
      { nome: 'Configuração', caminho: '/contratos/configuracao', icone: Settings2, modulo: 'contratos', recurso: 'contratos' },
      { nome: 'Modelos', caminho: '/contratos/modelos', icone: ListTree, modulo: 'contratos', recurso: 'contratos' },
      { nome: 'Blocos', caminho: '/contratos/blocos', icone: Layers, modulo: 'contratos', recurso: 'contratos' },
      { nome: 'Copiar tags', caminho: '/contratos?copiar-tags', icone: Copy, modulo: 'contratos', recurso: 'contratos' },
    ],
  },
  {
    titulo: 'Documentos Societários',
    itens: [
      { nome: 'Documentos Societários', caminho: '/documentos-societarios', icone: Building2, modulo: 'documentos_societarios', recurso: 'documentos_societarios' },
      { nome: 'Modelos', caminho: '/documentos-societarios/modelos', icone: FileText, modulo: 'documentos_societarios', recurso: 'documentos_societarios' },
      { nome: 'Blocos', caminho: '/documentos-societarios/blocos', icone: Layers, modulo: 'documentos_societarios', recurso: 'documentos_societarios' },
    ],
  },
  {
    titulo: 'Licenciamento',
    itens: [
      {
        nome: 'Minhas Licenças',
        caminho: '/minhas-licencas',
        icone: KeyRound,
        papeis: PAPEIS_ESCRITORIO_CONTADOR,
      },
    ],
  },
  {
    titulo: 'SERPRO',
    itens: [
      { nome: 'Consultas', caminho: '/admin/consultas-serpro', icone: FileSearch, papeis: ['SUPER_ADMIN', 'ADMIN_FINANCEIRO'], recurso: 'configuracoes' },
    ],
  },
  {
    titulo: 'Administração',
    itens: [
      { nome: 'Contadores', caminho: '/contabil/contadores', icone: Users, papeis: PAPEIS_PLATAFORMA, recurso: 'contadores' },
      { nome: 'Empresas (todas)', caminho: '/contabil/empresas-todas', icone: LayoutDashboard, papeis: PAPEIS_PLATAFORMA, recurso: 'empresas_todas' },
      { nome: 'Planos de Créditos', caminho: '/admin/planos', icone: CreditCard, papeis: PAPEIS_PLATAFORMA, recurso: 'planos_credito' },
      { nome: 'Pacotes de Crédito Avulso', caminho: '/admin/creditos-avulsos', icone: Coins, papeis: PAPEIS_PLATAFORMA, recurso: 'creditos_avulsos' },
      { nome: 'Papéis e Permissões', caminho: '/admin/papeis', icone: ShieldCheck, papeis: ['SUPER_ADMIN', 'CONTADOR_DONO', 'EMPRESARIO_DONO'] },
      { nome: 'Configurações', caminho: '/configuracoes', icone: Settings, papeis: ['SUPER_ADMIN', 'ADMIN_FINANCEIRO'], recurso: 'configuracoes' },
      { nome: 'Tabelas Tributárias', caminho: '/configuracoes-plataforma/tabelas-tributarias', icone: Landmark, papeis: ['SUPER_ADMIN', 'ADMIN_FINANCEIRO'], recurso: 'configuracoes' },
    ],
  },
  // Empregados reúne Bater Ponto + Folha de Ponto (vieram de "Administração") -- é RH do
  // time próprio (contador/plataforma) ou do time da empresa-cliente, não administração
  // de plataforma. Mesmo raciocínio de "aparece 2x" do Cadastro acima.
  {
    titulo: 'Empregados',
    itens: [
      { nome: 'Bater Ponto', caminho: '/ponto-eletronico', icone: Clock, papeis: ['OPERADOR_CONTADOR'], recurso: 'ponto_eletronico' },
      { nome: 'Bater Ponto', caminho: '/ponto-eletronico', icone: Clock, papeis: ['OPERADOR_EMPRESA'], modulo: 'ponto_eletronico', recurso: 'ponto_eletronico' },
      {
        nome: 'Minha Folha de Ponto',
        caminho: '/folha-ponto?mode=self',
        icone: Clock,
        papeis: ['OPERADOR_CONTADOR'],
        recurso: 'ponto_eletronico',
      },
      {
        nome: 'Minha Folha de Ponto',
        caminho: '/folha-ponto?mode=self',
        icone: Clock,
        papeis: ['OPERADOR_EMPRESA'],
        modulo: 'ponto_eletronico',
        recurso: 'ponto_eletronico',
      },
      {
        nome: 'Folha de Ponto',
        caminho: '/folha-ponto',
        icone: Clock,
        papeis: ['SUPER_ADMIN', 'ADMIN_FINANCEIRO', 'ADMIN_SUPORTE', 'CONTADOR_DONO'],
        recurso: 'folha_ponto',
      },
      {
        nome: 'Folha de Ponto',
        caminho: '/folha-ponto',
        icone: Clock,
        papeis: ['EMPRESARIO_DONO'],
        modulo: 'ponto_eletronico',
      },
    ],
  },
];

interface MenuLateralProps {
  onLinkClick?: () => void;
}

export default function MenuLateral({ onLinkClick }: MenuLateralProps) {
  const localizacao = useLocation();
  const { podeVer } = usePermissaoRecurso();
  const regimeAtivo = useRegimeTributarioAtivo();
  const { usuario } = useSelector((state: any) => state.autenticacao);
  const ehEmpresa = usuario?.escopo === 'empresa';
  const [busca, setBusca] = useState('');
  const buscaNormalizada = normalizarBusca(busca.trim());

  return (
    <nav className="flex h-full flex-col overflow-y-auto py-4">
      <div className="px-4 pb-4">
        <span className="text-lg font-bold text-primary">{ehEmpresa ? 'JOTA FISCAL' : 'JOTA CONTÁBIL'}</span>
      </div>
      <div className="px-4 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar no menu..."
            className="pl-9"
          />
        </div>
      </div>
      {SECOES_MENU.map((secao) => {
        if (secao.regimes && regimeAtivo && !secao.regimes.includes(regimeAtivo)) return null;
        const secaoBate = buscaNormalizada !== '' && normalizarBusca(secao.titulo).includes(buscaNormalizada);
        const itensVisiveis = secao.itens.filter(
          (item) =>
            podeVer(item.modulo, item.recurso) &&
            (!item.papeis || item.papeis.includes(usuario?.papel)) &&
            (!item.escopos || usuario?.papel === 'SUPER_ADMIN' || item.escopos.includes(usuario?.escopo)) &&
            // Título da seção bate (ex: "Simples Nacional") -- mostra todos os itens dela,
            // não só o que também bate no nome. Sem busca ou nome do item bate -- comportamento normal.
            (!buscaNormalizada || secaoBate || normalizarBusca(item.nome).includes(buscaNormalizada)),
        );
        if (itensVisiveis.length === 0) return null;
        return (
          <div key={secao.titulo} className="px-2 py-2">
            <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{secao.titulo}</p>
            {itensVisiveis.map((item) => {
              const Icone = item.icone;
              if (item.emBreve) {
                return (
                  <div
                    key={item.caminho}
                    className="flex items-center gap-2 rounded-md px-2 py-2 text-sm font-medium text-foreground/40"
                    title="Em breve"
                  >
                    <Icone className="h-4 w-4" />
                    {item.nome}
                    <span className="ml-auto text-[10px] font-normal uppercase tracking-wide">Em breve</span>
                  </div>
                );
              }
              const ativo = localizacao.pathname.startsWith(item.caminho);
              return (
                <Link
                  key={item.caminho}
                  to={item.caminho}
                  onClick={onLinkClick}
                  className={cn(
                    'flex items-center gap-2 rounded-md px-2 py-2 text-sm font-medium',
                    ativo ? 'bg-primary/10 text-primary' : 'text-foreground/80 hover:bg-accent',
                  )}
                >
                  <Icone className="h-4 w-4" />
                  {item.nome}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
