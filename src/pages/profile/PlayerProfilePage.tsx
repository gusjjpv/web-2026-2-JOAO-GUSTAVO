import { useEffect, useState } from 'react';
import { TopBar } from '../../components/layout/TopBar';
import { BottomNavBar } from '../../components/layout/BottomNavBar';
import { getCurrentProfile } from '../../mock/userData';
import {
  ProfileServiceError,
  fetchPublicPlayerProfile,
  type PublicPlayerProfile,
} from '../../services/profile';
import { getCurrentUserId } from '../../services/groups';
import type { GroupData } from '../group/GroupDetailPage';
import type { Route } from '../../App';

type NavTab = 'home' | 'groups' | 'alerts' | 'profile';

export interface PlayerProfileNavState {
  userId: string;
  fallbackName?: string;
  fallbackPhoto?: string | null;
  returnGroup?: GroupData;
}

interface PlayerProfilePageProps {
  navigate: (route: Route, state?: unknown) => void;
  state?: PlayerProfileNavState | null;
}

/**
 * Tela de Perfil Público do Jogador — RachaoApp
 * Exibe dados esportivos e estatísticas de um membro do grupo via GET /profile/{userId}.
 */
export function PlayerProfilePage({ navigate, state }: PlayerProfilePageProps) {
  const targetUserId = state?.userId ?? '';
  const [player, setPlayer] = useState<PublicPlayerProfile | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => Boolean(targetUserId));
  const [loadError, setLoadError] = useState('');
  const [imgError, setImgError] = useState(false);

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
    if (!targetUserId) return;
    let active = true;

    fetchPublicPlayerProfile(targetUserId)
      .then((res) => {
        if (!active) return;
        setLoadError('');
        setPlayer(res);
        setImgError(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof ProfileServiceError
            ? err.message
            : 'Não foi possível carregar o perfil do jogador.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [targetUserId]);

  const handleBack = () => {
    if (state?.returnGroup) {
      navigate('detalhe-grupo', state.returnGroup);
      return;
    }
    navigate('grupos');
  };

  const handleNavChange = (tab: NavTab) => {
    if (tab === 'home') navigate('home');
    if (tab === 'groups') navigate('grupos');
    if (tab === 'profile') navigate('perfil');
  };

  const isOwnProfile = Boolean(currentUserId && targetUserId === currentUserId);
  const displayName =
    player?.usuario || player?.nome || state?.fallbackName || 'Jogador';
  const subName =
    player?.usuario && player?.nome && player.usuario !== player.nome
      ? player.nome
      : '';
  const avatarUrl = player?.photoUrl ?? state?.fallbackPhoto ?? null;
  const posicaoLabel = player
    ? player.posicaoSecundaria
      ? `${player.posicaoPrincipal} / ${player.posicaoSecundaria}`
      : player.posicaoPrincipal
    : null;
  const peLabel = player?.peDominante ?? null;

  const rating = player?.rating ?? 1000;
  const partidas = player?.partidas ?? 0;
  const gols = player?.gols ?? 0;
  const assistencias = player?.assistencias ?? 0;
  const vitorias = player?.vitorias ?? 0;
  const derrotas = player?.derrotas ?? 0;
  const empates = player?.empates ?? 0;

  return (
    <div
      className="min-h-screen w-full flex flex-col"
      style={{ backgroundColor: '#102A43' }}
    >
      <TopBar onBack={handleBack} />

      <main className="flex-1 overflow-y-auto pb-[55px]">
        {/* ── 1. Área de identificação do jogador ──────────────── */}
        <div
          className="w-full px-5 py-5"
          style={{ backgroundColor: '#001D32' }}
        >
          <div className="flex items-center gap-4 relative">
            {isOwnProfile && (
              <button
                type="button"
                onClick={() => navigate('editar-perfil')}
                className="absolute top-0 right-0 flex items-center justify-center rounded-full hover:opacity-80 transition-opacity"
                style={{ width: 32, height: 32, backgroundColor: '#1A3A5C' }}
                aria-label="Editar meu perfil"
                title="Editar meu perfil"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#9FB7D6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              </button>
            )}

            <div
              className="flex-shrink-0 rounded-full overflow-hidden flex items-center justify-center"
              style={{ width: 88, height: 88, backgroundColor: '#1A3A5C' }}
            >
              {avatarUrl && !imgError ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-full h-full object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#9FB7D6" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              )}
            </div>

            <div className={`flex flex-col gap-1 min-w-0 ${isOwnProfile ? 'pr-9' : ''}`}>
              <h1 className="text-white font-semibold text-[20px] leading-tight truncate">
                {displayName}
              </h1>
              {subName && (
                <span className="text-[#6C7278] text-[12px] truncate">{subName}</span>
              )}
              {loading ? (
                <span className="text-[#9FB7D6] text-[13px]">Carregando dados...</span>
              ) : posicaoLabel || peLabel ? (
                <div className="flex items-center gap-5 flex-wrap">
                  {posicaoLabel && (
                    <span className="text-[#9FB7D6] text-[14px]">{posicaoLabel}</span>
                  )}
                  {peLabel && (
                    <span className="text-[#9FB7D6] text-[14px]">{peLabel}</span>
                  )}
                </div>
              ) : (
                <span className="text-[#6C7278] text-[13px]">
                  Perfil esportivo ainda não preenchido
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ── 2. Card "Status do jogador" ──────────────────────── */}
        <div className="px-4 pt-4 pb-6">
          {loadError && (
            <p className="text-red-400 text-[12px] font-medium mb-3">{loadError}</p>
          )}

          <div
            className="w-full rounded-[8px] p-4"
            style={{ backgroundColor: '#000F1E', border: '1px solid #40493D' }}
          >
            <h2
              className="font-semibold text-[21px] mb-4"
              style={{ color: '#9FB7D6' }}
            >
              Status do jogador
            </h2>

            {/* Caixa de Rating centralizada */}
            <div className="flex justify-center mb-5">
              <div className="relative">
                <div
                  className="flex items-center justify-center rounded-[8px]"
                  style={{
                    width: 189,
                    height: 95,
                    border: '4px solid #88D982',
                    backgroundColor: '#000F1E',
                  }}
                >
                  <span
                    className="font-bold leading-none"
                    style={{ fontSize: 34, color: '#88D982' }}
                  >
                    {rating.toLocaleString('pt-BR')}
                  </span>
                </div>

                <div
                  className="absolute flex items-center justify-center rounded-full"
                  style={{
                    width: 59,
                    height: 24,
                    backgroundColor: '#88D982',
                    bottom: -12,
                    left: '50%',
                    transform: 'translateX(-50%)',
                  }}
                >
                  <span
                    className="text-[12px] font-bold"
                    style={{ color: '#000F1E' }}
                  >
                    Rating
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6" />

            {/* Grade 3 × 2 de estatísticas */}
            <div className="grid grid-cols-3 gap-3">
              <StatCard label="Partidas" value={partidas} />
              <StatCard label="Gols" value={gols} />
              <StatCard label="Assistências" value={assistencias} />
              <StatCard label="Vitórias" value={vitorias} />
              <StatCard label="Derrotas" value={derrotas} />
              <StatCard label="Empates" value={empates} />
            </div>
          </div>
        </div>
      </main>

      <BottomNavBar
        active="groups"
        onTabChange={handleNavChange}
        userPhoto={getCurrentProfile().fotoPerfil}
      />
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-1 rounded-[6px] py-3 px-2"
      style={{ backgroundColor: '#102A43' }}
    >
      <span
        className="font-bold text-[25px] leading-none"
        style={{ color: '#9FB7D6' }}
      >
        {value}
      </span>
      <span className="text-[12px] text-center leading-tight" style={{ color: '#6C7278' }}>
        {label}
      </span>
    </div>
  );
}
