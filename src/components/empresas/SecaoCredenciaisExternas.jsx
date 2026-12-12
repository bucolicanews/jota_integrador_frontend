import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import PasswordToggleButton from '../../componentes/ui/PasswordToggleButton';
import { obterCredenciaisEmpresa, atualizarCredenciaisEmpresa } from '../../servicos/empresas';

// Rótulo + nome do campo no DTO (mesma ordem pedida pelo usuário). Todas cifradas em
// repouso no backend (AES-256-GCM) -- aqui só exibe/edita o texto claro já decifrado.
const CAMPOS = [
  { nome: 'senhaCertificado', rotulo: 'Senha do Certificado' },
  { nome: 'senhaGov', rotulo: 'Senha Gov.br' },
  { nome: 'senhaPrefeituraAnanindeua', rotulo: 'Senha Prefeitura Ananindeua' },
  { nome: 'senhaPrefeituraBelem', rotulo: 'Senha Prefeitura Belém' },
  { nome: 'senhaSerpro', rotulo: 'Senha SERPRO' },
  { nome: 'senhaSimples', rotulo: 'Senha do Simples Nacional' },
  { nome: 'senhaSisgatBombeiro', rotulo: 'Senha Sisgat (Bombeiro)' },
];

export default function SecaoCredenciaisExternas({ empresaId }) {
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);
  const [mensagemSalvo, setMensagemSalvo] = useState(null);
  const [visiveis, setVisiveis] = useState({});

  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty, dirtyFields },
  } = useForm({ defaultValues: Object.fromEntries(CAMPOS.map((c) => [c.nome, ''])) });

  useEffect(() => {
    setCarregando(true);
    obterCredenciaisEmpresa(empresaId)
      .then((dados) => reset(Object.fromEntries(CAMPOS.map((c) => [c.nome, dados[c.nome] ?? '']))))
      .catch((erroRequisicao) => setErro(erroRequisicao.message))
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaId]);

  function alternarVisivel(nome) {
    setVisiveis((atual) => ({ ...atual, [nome]: !atual[nome] }));
  }

  async function aoSalvar(dados) {
    setSalvando(true);
    setErro(null);
    setMensagemSalvo(null);
    try {
      // Só envia o que o usuário de fato tocou -- campo intocado (undefined no DTO) nunca
      // sobrescreve a senha já salva com string vazia por engano.
      const alterados = Object.fromEntries(
        Object.keys(dirtyFields).map((nome) => [nome, dados[nome] || null]),
      );
      await atualizarCredenciaisEmpresa(empresaId, alterados);
      reset(dados);
      setMensagemSalvo('Credenciais salvas.');
    } catch (erroRequisicao) {
      setErro(erroRequisicao.message ?? 'Não foi possível salvar as credenciais');
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return <p className="text-sm text-gray-500">Carregando...</p>;
  }

  return (
    <form onSubmit={handleSubmit(aoSalvar)} className="space-y-3">
      <p className="text-xs text-gray-500">
        Senhas dos portais externos usados fora da plataforma -- ficam cifradas no banco, só decifradas aqui pra você consultar quando precisar.
      </p>

      {CAMPOS.map((campo) => (
        <div key={campo.nome}>
          <label className="mb-1 block text-sm font-medium text-gray-700">{campo.rotulo}</label>
          <div className="relative">
            <input
              type={visiveis[campo.nome] ? 'text' : 'password'}
              autoComplete="off"
              {...register(campo.nome)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 pr-10 text-sm"
            />
            <PasswordToggleButton visible={Boolean(visiveis[campo.nome])} onToggle={() => alternarVisivel(campo.nome)} />
          </div>
        </div>
      ))}

      {erro && <p className="text-sm text-red-600">{erro}</p>}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={salvando || !isDirty}
          className="w-full rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 sm:w-auto"
        >
          {salvando ? 'Salvando...' : 'Salvar credenciais'}
        </button>
        {mensagemSalvo && <span className="text-sm text-green-700">{mensagemSalvo}</span>}
      </div>
    </form>
  );
}
