import { useEffect, useRef, useState, type FormEvent } from 'react';
import { InputField } from '../../components/ui/InputField';
import { Dropdown } from '../../components/ui/Dropdown';
import { Button } from '../../components/ui/Button';
import {
  ALLOWED_COVER_TYPES,
  GroupServiceError,
  getActiveGroupId,
  parseDescriptionAndModalidades,
  updateGroup,
  validateGroupCover,
  type GroupModalidade,
} from '../../services/groups';
import type { GroupData } from './GroupDetailPage';
import type { Route } from '../../App';

type Modalidade = GroupModalidade;

interface EditGroupPageProps {
  navigate: (route: Route, state?: unknown) => void;
  groupData?: GroupData;
}

type FormErrors = Partial<Record<'nome' | 'modalidades', string>>;

const MODALIDADES: { label: string; value: Modalidade }[] = [
  { label: 'Futsal', value: 'futsal' },
  { label: 'Society', value: 'society' },
];

const DIAS_SEMANA = [
  { label: 'Sem dia fixo', value: 'Sem dia fixo' },
  { label: 'Segunda-feira', value: 'Segunda-feira' },
  { label: 'Terça-feira', value: 'Terça-feira' },
  { label: 'Quarta-feira', value: 'Quarta-feira' },
  { label: 'Quinta-feira', value: 'Quinta-feira' },
  { label: 'Sexta-feira', value: 'Sexta-feira' },
  { label: 'Sábado', value: 'Sábado' },
  { label: 'Domingo', value: 'Domingo' },
];

/**
 * Tela de Configurações do Grupo — RachaoApp (exclusiva para ADMIN).
 * Permite alterar apenas: nome, capa, dia fixo e modalidade.
 * O código de convite não pode ser modificado manualmente.
 */
export function EditGroupPage({ navigate, groupData }: EditGroupPageProps) {
  const groupId = groupData?.groupId ?? getActiveGroupId() ?? '';
  const { modalidades: initialModalidades, cleanDescription } =
    parseDescriptionAndModalidades(
      groupData?.description,
      groupData?.modalidades ?? [],
    );

  const initialDay =
    DIAS_SEMANA.find((d) => d.value === groupData?.dayOfWeek?.trim())?.value ??
    'Sem dia fixo';

  const [nome, setNome] = useState(groupData?.nome ?? '');
  const [dayOfWeek, setDayOfWeek] = useState(initialDay);
  const [modalidades, setModalidades] = useState<Modalidade[]>(initialModalidades);
  const [fotoCapa, setFotoCapa] = useState<string | null>(groupData?.fotoCapa ?? null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverError, setCoverError] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (fotoCapa?.startsWith('blob:')) {
        URL.revokeObjectURL(fotoCapa);
      }
    };
  }, [fotoCapa]);

  const handleBack = () => {
    navigate('detalhe-grupo', groupData ?? { groupId, nome: nome || 'Meu Grupo' });
  };

  const handleCoverClick = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateGroupCover(file);
    if (validationError) {
      setCoverError(validationError);
      e.target.value = '';
      return;
    }

    setCoverError('');
    setCoverFile(file);
    const previewUrl = URL.createObjectURL(file);
    setFotoCapa(previewUrl);
  };

  const toggleModalidade = (value: Modalidade) => {
    setModalidades((prev) =>
      prev.includes(value) ? prev.filter((m) => m !== value) : [...prev, value],
    );
    setErrors((prev) => ({ ...prev, modalidades: undefined }));
  };

  const validate = (): FormErrors => {
    const e: FormErrors = {};
    if (!nome.trim() || nome.trim().length < 3) {
      e.nome = 'Nome deve ter pelo menos 3 caracteres';
    } else if (nome.trim().length > 50) {
      e.nome = 'Nome deve ter no máximo 50 caracteres';
    }
    if (modalidades.length === 0) {
      e.modalidades = 'Selecione pelo menos uma modalidade';
    }
    return e;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setServerError('');

    if (!groupId) {
      setServerError('Grupo não identificado.');
      return;
    }

    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const tagsModalidade = modalidades
      .map((m) => (m === 'futsal' ? 'Futsal' : 'Society'))
      .join(', ');
    const fullDescription = cleanDescription.trim()
      ? `[${tagsModalidade}] ${cleanDescription.trim()}`
      : `[${tagsModalidade}]`;

    setSaving(true);
    try {
      const updated = await updateGroup(
        groupId,
        {
          name: nome.trim(),
          dayOfWeek: dayOfWeek || 'Sem dia fixo',
          description: fullDescription,
        },
        coverFile,
      );

      navigate('detalhe-grupo', {
        groupId: updated.groupId,
        nome: updated.name,
        location: updated.location ?? groupData?.location,
        dayOfWeek: updated.dayOfWeek,
        description: updated.description,
        inviteCode: updated.inviteCode ?? groupData?.inviteCode,
        role: groupData?.role ?? 'ADMIN',
        modalidades,
        fotoCapa: updated.coverUrl ?? (coverFile ? fotoCapa : groupData?.fotoCapa ?? null),
      });
    } catch (err) {
      setServerError(
        err instanceof GroupServiceError
          ? err.message
          : 'Não foi possível salvar as alterações do grupo.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col"
      style={{ backgroundColor: '#102A43' }}
    >
      {/* Header */}
      <header
        className="w-full flex items-center px-4"
        style={{ backgroundColor: '#000F1E', borderBottom: '1px solid #40493D', height: 56 }}
      >
        <button
          type="button"
          onClick={handleBack}
          disabled={saving}
          className="flex items-center gap-1.5 text-[#BFCABA] hover:text-white transition-colors text-[14px] font-medium disabled:opacity-50"
          aria-label="Voltar"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Voltar
        </button>
        <h1 className="flex-1 text-center text-white font-semibold text-[16px]" style={{ marginRight: 52 }}>
          Configurações do Grupo
        </h1>
      </header>

      {/* Formulário */}
      <main className="flex-1 flex flex-col items-center px-6 pt-6 pb-10 overflow-y-auto">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-5 w-full"
          style={{ maxWidth: 327 }}
          noValidate
        >
          {/* Foto de capa */}
          <div className="flex flex-col gap-[2px]">
            <span className="text-[#6C7278] font-medium text-[12px] leading-[1.6em] tracking-[-0.02em] font-['Plus_Jakarta_Sans']">
              Foto de capa
            </span>

            <button
              type="button"
              onClick={handleCoverClick}
              disabled={saving}
              className="relative w-full rounded-[12px] overflow-hidden flex items-center justify-center transition-opacity hover:opacity-90"
              style={{
                height: 140,
                backgroundColor: '#000F1E',
                border: fotoCapa ? 'none' : '1px dashed #40493D',
                backgroundImage: fotoCapa ? `url(${fotoCapa})` : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
              aria-label="Alterar foto de capa"
            >
              {fotoCapa ? (
                <div
                  className="absolute inset-0 flex items-end justify-center pb-3"
                  style={{ background: 'linear-gradient(to top, rgba(0,15,30,0.75) 0%, transparent 60%)' }}
                >
                  <span className="text-white text-[12px] font-medium">
                    Toque para alterar a capa
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#40493D]">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  <span className="text-[12px] font-medium">Adicionar foto de capa</span>
                </div>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept={ALLOWED_COVER_TYPES.join(',')}
              className="hidden"
              onChange={handleFileChange}
            />
            {coverError && (
              <span className="text-red-400 text-[12px] font-medium mt-1">{coverError}</span>
            )}
          </div>

          {/* Nome do grupo */}
          <InputField
            label="Nome do grupo"
            type="text"
            placeholder="Ex: Racha da Sexta"
            value={nome}
            onChange={(e) => {
              setNome(e.target.value);
              setErrors((prev) => ({ ...prev, nome: undefined }));
            }}
            error={errors.nome}
            maxLength={50}
          />

          {/* Dia fixo */}
          <Dropdown
            label="Dia fixo"
            options={DIAS_SEMANA}
            value={dayOfWeek}
            onChange={(val) => setDayOfWeek(val)}
          />

          {/* Modalidade */}
          <div className="flex flex-col gap-[2px]">
            <span className="text-[#6C7278] font-medium text-[12px] leading-[1.6em] tracking-[-0.02em] font-['Plus_Jakarta_Sans']">
              Modalidade
            </span>

            <div className="flex gap-3">
              {MODALIDADES.map((mod) => {
                const isActive = modalidades.includes(mod.value);
                return (
                  <button
                    key={mod.value}
                    type="button"
                    onClick={() => toggleModalidade(mod.value)}
                    className="flex-1 py-[13.5px] px-4 rounded-[10px] text-[14px] font-medium leading-[1.4em] transition-colors"
                    style={{
                      backgroundColor: isActive ? '#C6FF00' : '#FFFFFF',
                      color: isActive ? '#102A43' : '#1A1C1E',
                    }}
                  >
                    {mod.label}
                  </button>
                );
              })}
            </div>

            {errors.modalidades && (
              <span className="text-red-500 text-[12px] font-medium mt-1">{errors.modalidades}</span>
            )}
          </div>

          {serverError && (
            <p className="text-red-400 text-[13px] font-medium text-center">{serverError}</p>
          )}

          <div className="flex justify-center mt-2">
            <Button type="submit" disabled={saving} style={{ width: 200, borderRadius: 8 }}>
              {saving ? 'Salvando...' : 'Salvar alterações'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
