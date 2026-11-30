import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { TopBar } from '../../components/layout/TopBar';
import { BottomNavBar } from '../../components/layout/BottomNavBar';
import {
  formatarTempo,
  getHistoricoPartidas,
  getSessaoPartidaAtiva,
  mockJogadoresConfirmados,
} from '../../mock/matchData';
import { getCurrentProfile } from '../../mock/userData';
import {
  GroupServiceError,
  getActiveGroupId,
  getCurrentUserId,
  getGroupDetails,
  parseDescriptionAndModalidades,
  type GroupMember,
  type GroupMetadata,
  type GroupModalidade,
  type GroupRole,
} from '../../services/groups';
import type { Route } from '../../App';

type GroupTab = 'membros' | 'ranking' | 'historico';
type NavTab = 'home' | 'groups' | 'alerts' | 'profile';

export interface GroupData {
  groupId?: string;
  nome: string;
  location?: string;
  dayOfWeek?: string;
  description?: string;
  inviteCode?: string;
  role?: GroupRole;
  modalidades?: GroupModalidade[];
  fotoCapa?: string | null;
}

interface GroupDetailPageProps {
  navigate: (route: Route, state?: unknown) => void;
  groupData?: GroupData;
}

/**
 * Tela de Detalhe do Grupo — RachaoApp
 * Carrega metadados e membros reais via GET /groups/{groupId} e permite compartilhar o inviteCode.
 */
export function GroupDetailPage({ navigate, groupData }: GroupDetailPageProps) {
  const [activeTab, setActiveTab] = useState<GroupTab>('membros');
  const [metadata, setMetadata] = useState<GroupMetadata | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const sessaoAtiva = getSessaoPartidaAtiva();
  const resolvedGroupId = groupData?.groupId ?? getActiveGroupId();

  const [loading, setLoading] = useState(() => Boolean(resolvedGroupId));
  const [loadError, setLoadError] = useState('');
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrentUserId().then((uid) => {
      if (active) setCurrentUserId(uid);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!resolvedGroupId) return;
    let active = true;

    getGroupDetails(resolvedGroupId)
      .then((res) => {
        if (!active) return;
        setLoadError('');
        setMetadata(res.group);
        setMembers(res.members);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof GroupServiceError
            ? err.message
            : 'Não foi possível carregar os detalhes do grupo.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [resolvedGroupId]);

  const tabs: { id: GroupTab; label: string }[] = [
    { id: 'membros', label: 'Membros' },
    { id: 'ranking', label: 'Ranking' },
    { id: 'historico', label: 'Histórico' },
  ];

  const handleNavChange = (tab: NavTab) => {
    if (tab === 'home') navigate('home');
    if (tab === 'groups') navigate('grupos');
    if (tab === 'profile') navigate('perfil');
  };

  const modalidadeLabels: Record<GroupModalidade, string> = {
    futsal: 'Futsal',
    society: 'Society',
  };

  const displayName = metadata?.name ?? groupData?.nome ?? 'Meu Grupo';
  const displayLocation = (metadata?.location ?? groupData?.location ?? '').trim();
  const displayDay = (metadata?.dayOfWeek ?? groupData?.dayOfWeek ?? '').trim() || 'Sem dia fixo';
  const inviteCode = metadata?.inviteCode ?? groupData?.inviteCode ?? '';
  const coverImage = metadata?.coverUrl ?? groupData?.fotoCapa ?? null;
  const rawDescription = metadata?.description ?? groupData?.description;
  const { modalidades, cleanDescription } = parseDescriptionAndModalidades(
    rawDescription,
    groupData?.modalidades ?? [],
  );

  // Verifica se o usuário autenticado é ADMIN deste grupo
  const myMember = currentUserId
    ? members.find((m) => m.userId === currentUserId)
    : undefined;
  const isAdmin =
    myMember?.role === 'ADMIN' ||
    (Boolean(currentUserId) && metadata?.ownerId === currentUserId) ||
    (!myMember && groupData?.role === 'ADMIN');

  const handleCopyInvite = async () => {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback caso clipboard não esteja disponível
    }
  };

  const handleShareInvite = async () => {
    if (!inviteCode) return;
    const text = `Entre no grupo "${displayName}" no RachaoApp usando o código de convite: ${inviteCode}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Convite — ${displayName}`, text });
        return;
      } catch {
        // Usuário cancelou o share nativo
      }
    }
    await handleCopyInvite();
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col"
      style={{ backgroundColor: '#102A43' }}
    >
      <TopBar onBack={() => navigate('grupos')} />

      <main className="flex-1 flex flex-col pb-[55px] overflow-y-auto">
        {/* ── Capa ──────────────────────────────────────────────── */}
        <div className="relative">
          <div
            className="w-full"
            style={{
              height: 150,
              backgroundColor: '#000F1E',
              backgroundImage: coverImage ? `url(${coverImage})` : undefined,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div
              className="w-full h-full"
              style={{ background: 'linear-gradient(to bottom, transparent 30%, rgba(16,42,67,0.95) 100%)' }}
            />
          </div>

          {/* Ícone fallback quando sem capa */}
          {!coverImage && (
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full"
              style={{ width: 68, height: 68, backgroundColor: '#1A3A5C' }}
            >
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#9FB7D6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
          )}
        </div>

        {/* ── Info + Ações ──────────────────────────────────────── */}
        <div
          className="px-5 pt-4 pb-5 flex flex-col gap-3"
          style={{ backgroundColor: '#000F1E', borderBottom: '1px solid #40493D' }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-white font-bold text-[22px] leading-tight truncate">
                {displayName}
              </h1>
              <p className="text-[#9FB7D6] text-[12px] mt-1">
                {[displayDay, displayLocation].filter(Boolean).join(' • ')}
              </p>
              {cleanDescription && (
                <p className="text-[#6C7278] text-[12px] mt-0.5">{cleanDescription}</p>
              )}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() =>
                  navigate('editar-grupo', {
                    groupId: resolvedGroupId ?? undefined,
                    nome: displayName,
                    location: displayLocation,
                    dayOfWeek: displayDay,
                    description: rawDescription,
                    inviteCode,
                    role: 'ADMIN',
                    modalidades,
                    fotoCapa: coverImage,
                  })
                }
                className="flex-shrink-0 flex items-center justify-center rounded-full hover:opacity-80 transition-opacity"
                style={{ width: 32, height: 32, backgroundColor: '#1A3A5C' }}
                aria-label="Configurações do grupo"
                title="Configurações do grupo"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9FB7D6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              </button>
            )}
          </div>

          {/* Badges de modalidade */}
          {modalidades.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              {modalidades.map((mod) => (
                <span
                  key={mod}
                  className="text-[12px] font-semibold px-3 py-1 rounded-full"
                  style={{ backgroundColor: '#C6FF00', color: '#102A43' }}
                >
                  {modalidadeLabels[mod]}
                </span>
              ))}
            </div>
          )}

          {loadError && (
            <p className="text-red-400 text-[12px] font-medium">{loadError}</p>
          )}

          {/* Banner/CTA: Retomar Partida Pausada (se houver) */}
          {sessaoAtiva && (
            <button
              type="button"
              onClick={() => navigate('partida', { retomarSessao: true })}
              className="w-full p-3 rounded-[8px] bg-[#2E7D32] hover:brightness-110 text-left flex items-center justify-between gap-2 transition-all"
            >
              <div className="flex flex-col">
                <span className="text-[#CBFFC2] text-[13px] font-bold">
                  ▶ Retomar Partida {sessaoAtiva.numeroPartida} (Pausada)
                </span>
                <span className="text-white text-[12px]">
                  {sessaoAtiva.fila[0]?.nome} {sessaoAtiva.gols[0]} x {sessaoAtiva.gols[1]}{' '}
                  {sessaoAtiva.fila[1]?.nome}
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-[6px] bg-[#001D32] text-[#88D982] text-[12px] font-semibold">
                Continuar →
              </span>
            </button>
          )}

          {/* CTA: Criar Racha */}
          <Button
            fullWidth
            style={{ borderRadius: 8, marginTop: 4 }}
            onClick={() =>
              navigate('criar-racha', {
                groupId: resolvedGroupId ?? undefined,
                nome: displayName,
                modalidades,
                fotoCapa: groupData?.fotoCapa ?? null,
              })
            }
          >
            + Criar Racha
          </Button>

          {/* CTA: Sorteio de times → partida */}
          <Button
            fullWidth
            variant="outline"
            style={{ borderRadius: 8 }}
            onClick={() => navigate('sorteio')}
          >
            Sortear Times
          </Button>
        </div>

        {/* ── Abas ─────────────────────────────────────────────── */}
        <div
          className="flex border-b"
          style={{ borderColor: '#40493D', backgroundColor: '#000F1E' }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className="flex-1 py-3 text-[13px] font-semibold transition-colors"
              style={{
                color: activeTab === tab.id ? '#C6FF00' : '#6C7278',
                borderBottom: activeTab === tab.id ? '2px solid #C6FF00' : '2px solid transparent',
                backgroundColor: 'transparent',
              }}
            >
              {tab.label}
              {tab.id === 'membros' && members.length > 0 ? ` (${members.length})` : ''}
            </button>
          ))}
        </div>

        {/* ── Conteúdo da aba ──────────────────────────────────── */}
        <div className="flex-1 px-5 pt-5 pb-4">
          {activeTab === 'membros' && (
            <MembrosTab
              members={members}
              currentUserId={currentUserId}
              loading={loading}
              canInvite={Boolean(inviteCode)}
              onInviteClick={() => setInviteModalOpen(true)}
              onSelectMember={(member, avatarUrl) =>
                navigate('perfil-jogador', {
                  userId: member.userId,
                  fallbackName: member.userName,
                  fallbackPhoto: avatarUrl,
                  returnGroup: {
                    groupId: resolvedGroupId ?? undefined,
                    nome: displayName,
                    location: displayLocation,
                    dayOfWeek: displayDay,
                    description: rawDescription,
                    inviteCode,
                    role: isAdmin ? 'ADMIN' : 'MEMBER',
                    modalidades,
                    fotoCapa: coverImage,
                  },
                })
              }
            />
          )}
          {activeTab === 'ranking' && <RankingTab />}
          {activeTab === 'historico' && <HistoricoTab />}
        </div>
      </main>

      {/* Modal de Convite por Código */}
      {inviteModalOpen && inviteCode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-6"
          style={{ backgroundColor: 'rgba(0, 15, 30, 0.8)' }}
          onClick={() => setInviteModalOpen(false)}
        >
          <div
            className="w-full max-w-[340px] rounded-[12px] p-5 flex flex-col gap-4"
            style={{ backgroundColor: '#000F1E', border: '1px solid #40493D' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-white font-bold text-[16px]">Convidar para o grupo</h2>
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="text-[#9FB7D6] hover:text-white text-[20px] leading-none"
                aria-label="Fechar"
              >
                ×
              </button>
            </div>

            <p className="text-[#9FB7D6] text-[13px]">
              Compartilhe este código com os jogadores. Eles podem entrar clicando em{' '}
              <strong className="text-white">Entrar com código</strong> na aba Groups ou na tela inicial.
            </p>

            <div
              className="w-full py-3 px-4 rounded-[8px] flex items-center justify-between"
              style={{ backgroundColor: '#102A43', border: '1px dashed #88D982' }}
            >
              <span className="font-mono font-bold text-[22px] tracking-[0.25em] text-[#C6FF00]">
                {inviteCode}
              </span>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="px-3 py-1.5 rounded-[6px] text-[12px] font-semibold transition-colors"
                style={{
                  backgroundColor: copied ? '#2E7D32' : '#314863',
                  color: '#FFFFFF',
                }}
              >
                {copied ? 'Copiado!' : 'Copiar'}
              </button>
            </div>

            <Button fullWidth style={{ borderRadius: 8 }} onClick={handleShareInvite}>
              Compartilhar convite
            </Button>
          </div>
        </div>
      )}

      <BottomNavBar
        active="groups"
        onTabChange={handleNavChange}
        userPhoto={getCurrentProfile().fotoPerfil}
      />
    </div>
  );
}

/* ── Componentes internos das abas ───────────────────────────────────────── */

function EmptyState({ icon, message }: { icon: React.ReactNode; message: string }) {
  return (
    <div
      className="w-full flex flex-col items-center justify-center gap-3 rounded-[12px] py-10 px-4"
      style={{ backgroundColor: '#000F1E', border: '1px dashed #40493D' }}
    >
      <div style={{ color: '#40493D' }}>{icon}</div>
      <p className="text-[#6C7278] text-[13px] text-center">{message}</p>
    </div>
  );
}

function getInitials(nome: string): string {
  return nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

function MemberAvatar({
  photoUrl,
  name,
}: {
  photoUrl: string | null | undefined;
  name: string;
}) {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden font-bold text-[13px]"
      style={{ backgroundColor: '#1A3A5C', color: '#CEE5FF' }}
    >
      {photoUrl && !imgError ? (
        <img
          src={photoUrl}
          alt={name}
          className="w-full h-full object-cover"
          onError={() => setImgError(true)}
        />
      ) : (
        getInitials(name || 'JG')
      )}
    </div>
  );
}

function MembrosTab({
  members,
  currentUserId,
  loading,
  canInvite,
  onInviteClick,
  onSelectMember,
}: {
  members: GroupMember[];
  currentUserId: string | null;
  loading: boolean;
  canInvite: boolean;
  onInviteClick: () => void;
  onSelectMember: (member: GroupMember, avatarUrl: string | null) => void;
}) {
  const myLocalPhoto = getCurrentProfile().fotoPerfil;

  if (loading) {
    return (
      <div className="py-10 text-center text-[#9FB7D6] text-[13px]">
        Carregando membros...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-[#9FB7D6] text-[13px]">
          {members.length} {members.length === 1 ? 'membro' : 'membros'}
        </span>
        {canInvite && (
          <button
            type="button"
            onClick={onInviteClick}
            className="text-[#C6FF00] hover:opacity-80 text-[13px] font-semibold transition-opacity"
          >
            + Convidar
          </button>
        )}
      </div>

      {members.length === 0 ? (
        <EmptyState
          icon={
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="23" y1="11" x2="17" y2="11" />
              <line x1="20" y1="8" x2="20" y2="14" />
            </svg>
          }
          message="Nenhum membro encontrado. Convide jogadores compartilhando o código do grupo!"
        />
      ) : (
        <div className="flex flex-col gap-2.5">
          {members.map((member) => {
            const isAdmin = member.role === 'ADMIN';
            const avatarUrl =
              member.photoUrl ||
              (currentUserId && member.userId === currentUserId ? myLocalPhoto : null);

            return (
              <button
                key={member.userId}
                type="button"
                onClick={() => onSelectMember(member, avatarUrl)}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-[8px] text-left hover:opacity-90 transition-opacity"
                style={{ backgroundColor: '#000F1E', border: '1px solid #40493D' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <MemberAvatar
                    photoUrl={avatarUrl}
                    name={member.userName || 'Jogador'}
                  />
                  <div className="min-w-0">
                    <p className="text-[#CEE5FF] text-[14px] font-semibold truncate">
                      {member.userName || 'Jogador'}
                    </p>
                    {member.joinedAt && (
                      <p className="text-[#6C7278] text-[11px]">
                        Desde {new Date(member.joinedAt).toLocaleDateString('pt-BR')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                    style={{
                      backgroundColor: isAdmin ? '#C6FF00' : '#1A3A5C',
                      color: isAdmin ? '#102A43' : '#9FB7D6',
                    }}
                  >
                    {isAdmin ? 'Admin' : 'Membro'}
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6C7278" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function RankingTab() {
  const partidas = getHistoricoPartidas();
  const temEstatisticas =
    partidas.length > 0 ||
    mockJogadoresConfirmados.some((j) => (j.gols ?? 0) > 0 || (j.assistencias ?? 0) > 0);

  if (!temEstatisticas) {
    return (
      <EmptyState
        icon={
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
        }
        message="O ranking será gerado após o primeiro racha realizado."
      />
    );
  }

  const ordenados = [...mockJogadoresConfirmados].sort(
    (a, b) => b.rating - a.rating || (b.gols ?? 0) - (a.gols ?? 0),
  );

  return (
    <div className="flex flex-col gap-2">
      {ordenados.map((j, idx) => (
        <div
          key={j.id}
          className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-[8px] bg-[#000F1E] border border-[#40493D]"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-6 text-center text-[#88D982] text-[13px] font-bold">
              {idx + 1}º
            </span>
            <span className="text-[#CEE5FF] text-[14px] font-semibold truncate">
              {j.nome}
              {j.goleiro && ' (G)'}
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-[#9FB7D6] text-[12px]">
              {j.gols ?? 0}G · {j.assistencias ?? 0}A
            </span>
            <span className="px-2 py-0.5 rounded-[10px] bg-[#88D982] text-[#003909] text-[13px] font-bold">
              {j.rating.toFixed(1)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

function HistoricoTab() {
  const partidas = getHistoricoPartidas();

  if (partidas.length === 0) {
    return (
      <EmptyState
        icon={
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        }
        message="Nenhum racha realizado ainda. O histórico aparecerá aqui."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {partidas.map((p) => (
        <div
          key={p.id}
          className="rounded-[8px] bg-[#000F1E] border border-[#40493D] p-3 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between text-[12px] text-[#9FB7D6]">
            <span className="font-semibold text-[#88D982]">Partida {p.numero}</span>
            <span>Duração: {formatarTempo(p.duracaoSegundos)}</span>
          </div>
          <div className="flex items-center justify-between px-3 py-2 rounded-[6px] bg-[#001D32]">
            <span className="text-[#CEE5FF] text-[14px] font-semibold">{p.nomeTimeEsq}</span>
            <span className="text-white text-[16px] font-bold">
              {p.golsEsq} x {p.golsDir}
            </span>
            <span className="text-[#CEE5FF] text-[14px] font-semibold">{p.nomeTimeDir}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
