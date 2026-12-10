import { useForm } from 'react-hook-form';
import { useSelector } from 'react-redux';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { criarFuncionario, atualizarFuncionario } from '../../servicos/folhaPagamento';
import { listarPapeis } from '../../servicos/papeis';
import { showSuccess } from '../../utils/toast';
import CartaoLinkAcesso from '../auth/CartaoLinkAcesso';
import SecaoRubricasFixasFuncionario from './SecaoRubricasFixasFuncionario';
import SecaoDocumentosFuncionario from './SecaoDocumentosFuncionario';

// Mesmo filtro de GerenciarUsuarios.tsx (opcoesPapelPara) -- espelha resolverVinculoPermitido()
// do backend, só conveniência de UI, o backend revalida tudo. Funcionário só existe em
// escopo empresa, por isso sempre exclui EMPRESARIO_DONO (nunca faz sentido um funcionário
// virar "dono" via esse cadastro). Papel de SISTEMA (OPERADOR_EMPRESA/OPERADOR_CONTADOR)
// também fica fora daqui, por pedido explícito -- só customizado (criado em /admin/papeis)
// aparece pra escolher o acesso do funcionário, nunca o papel de sistema pronto de fábrica.
function opcoesPapelParaFuncionario(papelCriador, todosOsPapeis) {
  if (papelCriador === 'SUPER_ADMIN' || papelCriador === 'CONTADOR_DONO' || papelCriador === 'EMPRESARIO_DONO') {
    return todosOsPapeis.filter((p) => p.escopo === 'empresa' && p.nome !== 'EMPRESARIO_DONO' && !p.sistema);
  }
  return [];
}

const CATEGORIAS_ESOCIAL = [
  { valor: '', rotulo: 'Não informado' },
  { valor: 'empregado', rotulo: 'Empregado (CLT)' },
  { valor: 'domestico', rotulo: 'Doméstico' },
  { valor: 'avulso', rotulo: 'Trabalhador avulso' },
  { valor: 'contribuinte_individual', rotulo: 'Contribuinte individual' },
  { valor: 'trabalhador_rural', rotulo: 'Trabalhador rural' },
];

const ESCALAS = [
  { valor: '', rotulo: 'Não informado' },
  { valor: '6x1', rotulo: '6x1' },
  { valor: '5x2', rotulo: '5x2' },
  { valor: '12x36', rotulo: '12x36' },
  { valor: 'outra', rotulo: 'Outra' },
];

const DIAS_SEMANA = [
  { valor: 'domingo', rotulo: 'Dom' },
  { valor: 'segunda', rotulo: 'Seg' },
  { valor: 'terca', rotulo: 'Ter' },
  { valor: 'quarta', rotulo: 'Qua' },
  { valor: 'quinta', rotulo: 'Qui' },
  { valor: 'sexta', rotulo: 'Sex' },
  { valor: 'sabado', rotulo: 'Sáb' },
];

export default function FormFuncionario({ empresaId, funcionarioInicial, onSaveComplete }) {
  const isEditing = !!funcionarioInicial;
  const [erroGeral, setErroGeral] = useState(null);
  const [diasFolgaFixos, setDiasFolgaFixos] = useState(funcionarioInicial?.diasFolgaFixos ?? []);
  const [temAcesso, setTemAcesso] = useState(false);
  const [papeis, setPapeis] = useState([]);
  const [linkAcessoGerado, setLinkAcessoGerado] = useState(null);
  const papelAtor = useSelector((state) => state.autenticacao.usuario?.papel);
  const opcoesPapel = opcoesPapelParaFuncionario(papelAtor, papeis);

  useEffect(() => {
    if (isEditing) return;
    // Sempre passa empresaId explícito -- sem isso, CONTADOR_DONO/SUPER_ADMIN agindo em
    // nome de uma empresa-cliente recebiam o filtro do PRÓPRIO escopo (contador/global),
    // nunca o da empresa-cliente -- só os papéis de sistema (sempre globais, aparecem em
    // qualquer filtro) apareciam, papel customizado daquela empresa nunca vinha.
    listarPapeis(empresaId).then(setPapeis).catch(() => setPapeis([]));
  }, [isEditing, empresaId]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: {
      nome: funcionarioInicial?.nome ?? '',
      cpf: funcionarioInicial?.cpf ?? '',
      pis: funcionarioInicial?.pis ?? '',
      cargo: funcionarioInicial?.cargo ?? '',
      categoriaEsocial: funcionarioInicial?.categoriaEsocial ?? '',
      salarioBase: funcionarioInicial?.salarioBase ?? '',
      qtdeDependentes: funcionarioInicial?.qtdeDependentes ?? 0,
      dataAdmissao: funcionarioInicial?.dataAdmissao?.slice(0, 10) ?? '',
      dataDemissao: funcionarioInicial?.dataDemissao?.slice(0, 10) ?? '',
      cargaHorariaSemanal: funcionarioInicial?.cargaHorariaSemanal ?? '',
      tipoEscala: funcionarioInicial?.tipoEscala ?? '',
      cbo: funcionarioInicial?.cbo ?? '',
      grauInstrucao: funcionarioInicial?.grauInstrucao ?? '',
      nacionalidade: funcionarioInicial?.nacionalidade ?? '',
      racaCor: funcionarioInicial?.racaCor ?? '',
      ctpsNumero: funcionarioInicial?.ctpsNumero ?? '',
      ctpsSerie: funcionarioInicial?.ctpsSerie ?? '',
      ctpsUf: funcionarioInicial?.ctpsUf ?? '',
      tipoAdmissao: funcionarioInicial?.tipoAdmissao ?? '',
      enderecoCep: funcionarioInicial?.enderecoCep ?? '',
      enderecoLogradouro: funcionarioInicial?.enderecoLogradouro ?? '',
      enderecoNumero: funcionarioInicial?.enderecoNumero ?? '',
      enderecoComplemento: funcionarioInicial?.enderecoComplemento ?? '',
      enderecoBairro: funcionarioInicial?.enderecoBairro ?? '',
      enderecoMunicipioCodigoIbge: funcionarioInicial?.enderecoMunicipioCodigoIbge ?? '',
      enderecoUf: funcionarioInicial?.enderecoUf ?? '',
      acessoEmail: '',
      acessoPapel: '',
    },
  });

  function alternarDiaFolga(dia) {
    setDiasFolgaFixos((atual) => (atual.includes(dia) ? atual.filter((d) => d !== dia) : [...atual, dia]));
  }

  async function aoSubmeter(dados) {
    setErroGeral(null);
    const camposFicha = {
      cargaHorariaSemanal: dados.cargaHorariaSemanal ? Number(dados.cargaHorariaSemanal) : null,
      tipoEscala: dados.tipoEscala || null,
      diasFolgaFixos,
      cbo: dados.cbo || null,
      grauInstrucao: dados.grauInstrucao || null,
      nacionalidade: dados.nacionalidade || null,
      racaCor: dados.racaCor || null,
      ctpsNumero: dados.ctpsNumero || null,
      ctpsSerie: dados.ctpsSerie || null,
      ctpsUf: dados.ctpsUf || null,
      tipoAdmissao: dados.tipoAdmissao || null,
      enderecoCep: dados.enderecoCep || null,
      enderecoLogradouro: dados.enderecoLogradouro || null,
      enderecoNumero: dados.enderecoNumero || null,
      enderecoComplemento: dados.enderecoComplemento || null,
      enderecoBairro: dados.enderecoBairro || null,
      enderecoMunicipioCodigoIbge: dados.enderecoMunicipioCodigoIbge || null,
      enderecoUf: dados.enderecoUf || null,
    };
    try {
      if (isEditing) {
        await atualizarFuncionario(empresaId, funcionarioInicial.id, {
          nome: dados.nome,
          cargo: dados.cargo || null,
          categoriaEsocial: dados.categoriaEsocial || null,
          salarioBase: Number(dados.salarioBase),
          qtdeDependentes: Number(dados.qtdeDependentes) || 0,
          dataDemissao: dados.dataDemissao || null,
          ...camposFicha,
        });
      } else {
        if (temAcesso && (!dados.acessoEmail || !dados.acessoPapel)) {
          setErroGeral('Informe e-mail e permissão de acesso, ou desmarque "tem acesso ao sistema".');
          return;
        }
        const resultado = await criarFuncionario(empresaId, {
          nome: dados.nome,
          cpf: dados.cpf,
          pis: dados.pis || null,
          cargo: dados.cargo || null,
          categoriaEsocial: dados.categoriaEsocial || null,
          salarioBase: Number(dados.salarioBase),
          qtdeDependentes: Number(dados.qtdeDependentes) || 0,
          dataAdmissao: dados.dataAdmissao,
          ...camposFicha,
          acessoEmail: temAcesso ? dados.acessoEmail : null,
          acessoPapel: temAcesso ? dados.acessoPapel : null,
        });
        if (resultado.usuario?.linkAcesso) {
          showSuccess('Funcionário cadastrado com sucesso.');
          setLinkAcessoGerado(resultado.usuario.linkAcesso);
          return;
        }
      }
      showSuccess(`Funcionário ${isEditing ? 'atualizado' : 'cadastrado'} com sucesso.`);
      onSaveComplete();
    } catch (erro) {
      setErroGeral(erro.message ?? 'Não foi possível salvar o funcionário');
    }
  }

  if (linkAcessoGerado) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Acesso ao sistema criado pro funcionário.</p>
        <CartaoLinkAcesso link={linkAcessoGerado} />
        <Button type="button" className="w-full" onClick={onSaveComplete}>
          Concluir
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(aoSubmeter)} className="space-y-3">
      <Tabs defaultValue="dados">
        <TabsList className="mb-3 flex h-auto w-full flex-col items-center gap-1.5 sm:flex-row sm:flex-wrap sm:justify-start">
          <TabsTrigger value="dados" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Dados
          </TabsTrigger>
          <TabsTrigger value="escala" className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Escala e eSocial
          </TabsTrigger>
          <TabsTrigger value="comissoes" disabled={!isEditing} className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Comissões
          </TabsTrigger>
          <TabsTrigger value="documentos" disabled={!isEditing} className="w-[95%] text-foreground/75 data-[state=active]:text-foreground sm:w-auto">
            Documentos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dados" className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input {...register('nome', { required: true, minLength: 1 })} />
              {errors.nome && <p className="text-xs text-destructive">Obrigatório</p>}
            </div>
            <div className="space-y-1.5">
              <Label>CPF *</Label>
              <Input {...register('cpf', { required: true })} disabled={isEditing} />
              {errors.cpf && <p className="text-xs text-destructive">Obrigatório</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label>PIS</Label>
              <Input {...register('pis')} disabled={isEditing} />
            </div>
            <div className="space-y-1.5">
              <Label>Cargo</Label>
              <Input {...register('cargo')} />
            </div>
            <div className="space-y-1.5">
              <Label>Categoria eSocial</Label>
              <select {...register('categoriaEsocial')} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {CATEGORIAS_ESOCIAL.map((c) => (
                  <option key={c.valor} value={c.valor}>
                    {c.rotulo}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Salário base *</Label>
              <Input type="number" step="0.01" min="0.01" {...register('salarioBase', { required: true, min: 0.01 })} />
              {errors.salarioBase && <p className="text-xs text-destructive">Obrigatório, maior que zero</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Data admissão *</Label>
              <Input type="date" {...register('dataAdmissao', { required: !isEditing })} disabled={isEditing} />
              {errors.dataAdmissao && <p className="text-xs text-destructive">Obrigatório</p>}
            </div>
            {isEditing && (
              <div className="space-y-1.5">
                <Label>Data demissão</Label>
                <Input type="date" {...register('dataDemissao')} />
              </div>
            )}
          </div>

          {!isEditing && (
            <div className="space-y-3 rounded-md border border-input p-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <Checkbox checked={temAcesso} onCheckedChange={(v) => setTemAcesso(Boolean(v))} />
                Funcionário tem acesso ao sistema
              </label>
              {temAcesso && (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>E-mail de acesso *</Label>
                    <Input type="email" {...register('acessoEmail', { required: temAcesso })} />
                    {errors.acessoEmail && <p className="text-xs text-destructive">Obrigatório</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label>Permissão de acesso *</Label>
                    <select {...register('acessoPapel', { required: temAcesso })} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                      <option value="">Selecione</option>
                      {opcoesPapel.map((p) => (
                        <option key={p.id} value={p.nome}>
                          {p.nome}
                        </option>
                      ))}
                    </select>
                    {errors.acessoPapel && <p className="text-xs text-destructive">Obrigatório</p>}
                  </div>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="escala" className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Carga horária semanal (h)</Label>
              <Input type="number" step="0.5" min="0" {...register('cargaHorariaSemanal')} />
            </div>
            <div className="space-y-1.5">
              <Label>Escala</Label>
              <select {...register('tipoEscala')} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                {ESCALAS.map((e) => (
                  <option key={e.valor} value={e.valor}>
                    {e.rotulo}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Dias de folga fixos</Label>
            <div className="flex flex-wrap gap-3">
              {DIAS_SEMANA.map((dia) => (
                <label key={dia.valor} className="flex items-center gap-1.5 text-sm">
                  <Checkbox checked={diasFolgaFixos.includes(dia.valor)} onCheckedChange={() => alternarDiaFolga(dia.valor)} />
                  {dia.rotulo}
                </label>
              ))}
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Campos eSocial abaixo: cadastro apenas, nenhum código validado contra o catálogo oficial ainda.
          </p>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label>CBO</Label>
              <Input {...register('cbo')} />
            </div>
            <div className="space-y-1.5">
              <Label>Grau de instrução</Label>
              <Input {...register('grauInstrucao')} />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo de admissão</Label>
              <Input {...register('tipoAdmissao')} />
            </div>
            <div className="space-y-1.5">
              <Label>Nacionalidade</Label>
              <Input {...register('nacionalidade')} />
            </div>
            <div className="space-y-1.5">
              <Label>Raça/cor</Label>
              <Input {...register('racaCor')} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label>CTPS número</Label>
              <Input {...register('ctpsNumero')} />
            </div>
            <div className="space-y-1.5">
              <Label>CTPS série</Label>
              <Input {...register('ctpsSerie')} />
            </div>
            <div className="space-y-1.5">
              <Label>CTPS UF</Label>
              <Input {...register('ctpsUf')} maxLength={2} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Endereço</Label>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label>CEP</Label>
              <Input {...register('enderecoCep')} />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label>Logradouro</Label>
              <Input {...register('enderecoLogradouro')} />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Número</Label>
              <Input {...register('enderecoNumero')} />
            </div>
            <div className="space-y-1.5">
              <Label>Complemento</Label>
              <Input {...register('enderecoComplemento')} />
            </div>
            <div className="space-y-1.5">
              <Label>Bairro</Label>
              <Input {...register('enderecoBairro')} />
            </div>
            <div className="space-y-1.5">
              <Label>UF</Label>
              <Input {...register('enderecoUf')} maxLength={2} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Município (código IBGE)</Label>
            <Input {...register('enderecoMunicipioCodigoIbge')} />
          </div>
        </TabsContent>

        <TabsContent value="comissoes">
          {isEditing ? (
            <SecaoRubricasFixasFuncionario empresaId={empresaId} funcionarioId={funcionarioInicial.id} />
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Cadastre o funcionário primeiro pra configurar comissões/gratificações.</p>
          )}
        </TabsContent>

        <TabsContent value="documentos">
          {isEditing ? (
            <SecaoDocumentosFuncionario empresaId={empresaId} funcionarioId={funcionarioInicial.id} />
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">Cadastre o funcionário primeiro pra anexar documentos.</p>
          )}
        </TabsContent>
      </Tabs>

      {erroGeral && <p className="text-sm text-destructive">{erroGeral}</p>}

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isEditing ? 'Salvar alterações' : 'Cadastrar funcionário'}
      </Button>
    </form>
  );
}
