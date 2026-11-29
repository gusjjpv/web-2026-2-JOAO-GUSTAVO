import { useEffect, useRef, useState, type FormEvent } from 'react';
import { TopBar } from '../../components/layout/TopBar';
import { BottomNavBar } from '../../components/layout/BottomNavBar';
import { Button } from '../../components/ui/Button';
import { getCurrentProfile } from '../../mock/userData';
import {
  GroupServiceError,
  joinGroupByCode,
  listMyGroups,
  type GroupSummary,
} from '../../services/groups';
import type { Route } from '../../App';

type NavTab = 'home' | 'groups' | 'alerts' | 'profile';

interface GroupsPageProps {
  navigate: (route: Route, state?: unknown) => void;
  focusJoin?: boolean;
}

function getInitials(nome: string): string {
  return nome
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/**
 * Tela Meus Grupos — RachaoApp
 * Lista os grupos do usuário (GET /groups) e permite entrar por código (POST /groups/join).
 */
export function GroupsPage({ navigate, focusJoin = false }: GroupsPageProps) {
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const joinInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusJoin) {
      joinInputRef.current?.focus();
    }
  }, [focusJoin]);

  useEffect(() => {
    let active = true;

    listMyGroups()
      .then((items) => {
        if (!active) return;
        setGroups(items);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof GroupServiceError
            ? err.message
            : 'Não foi possível carregar seus grupos.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleNavChange = (tab: NavTab) => {
    if (tab === 'home') navigate('home');
    if (tab === 'profile') navigate('perfil');
  };

  const handleJoinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setJoinError('');

    const clean = inviteCode.trim().toUpperCase();
    if (!clean) {
      setJoinError('Digite o código de convite do grupo.');
      return;
    }

    setJoining(true);
    try {
      const joined = await joinGroupByCode(clean);
      navigate('detalhe-grupo', {
        groupId: joined.groupId,
        nome: joined.groupName,
        inviteCode: clean,
        role: 'MEMBER',
      });
    } catch (err) {
      setJoinError(
        err instanceof GroupServiceError
          ? err.message
          : 'Não foi possível entrar no grupo.',
      );
    } finally {
      setJoining(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col"
      style={{ backgroundColor: '#102A43' }}
    >
      <TopBar />

      <main className="flex-1 flex flex-col px-4 pt-5 pb-[75px] gap-5 overflow-y-auto">
        {/* ── Card: Entrar com Código de Convite ────────────────── */}
        <section
          className="w-full rounded-[10px] p-4 flex flex-col gap-3"
          style={{ backgroundColor: '#000F1E', border: '1px solid #40493D' }}
        >
          <div>
            <h2 className="text-white font-semibold text-[16px]">
              Entrar com código de convite
            </h2>
            <p className="text-[#9FB7D6] text-[12px] mt-0.5">
              Recebeu o código de um racha? Digite abaixo para entrar no grupo.
            </p>
          </div>

          <form onSubmit={handleJoinSubmit} className="flex items-center gap-2">
            <input
              ref={joinInputRef}
              type="text"
              value={inviteCode}
              onChange={(e) => {
                setInviteCode(e.target.value.toUpperCase());
                setJoinError('');
              }}
              placeholder="Ex: A3F9C1"
              maxLength={10}
              className="flex-1 px-3.5 py-2.5 rounded-[8px] font-mono font-bold text-[14px] tracking-widest uppercase outline-none"
              style={{
                backgroundColor: '#102A43',
                border: '1px solid #40493D',
                color: '#FFFFFF',
              }}
            />
            <Button
              type="submit"
              disabled={joining}
              style={{ borderRadius: 8, paddingLeft: 18, paddingRight: 18, height: 42 }}
            >
              {joining ? 'Entrando...' : 'Entrar'}
            </Button>
          </form>

          {joinError && (
            <p className="text-red-400 text-[12px] font-medium">{joinError}</p>
          )}
        </section>

        {/* ── Cabeçalho Meus Grupos + Criar Grupo ───────────────── */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h1 className="text-white font-bold text-[20px]">Meus grupos</h1>
            <button
              type="button"
              onClick={() => navigate('criar-grupo')}
              className="px-3 py-1.5 rounded-[8px] text-[12px] font-bold transition-opacity hover:opacity-90"
              style={{ backgroundColor: '#C6FF00', color: '#102A43' }}
            >
              + Criar Grupo
            </button>
          </div>

          {loadError && (
            <p className="text-red-400 text-[13px] font-medium">{loadError}</p>
          )}

          {loading ? (
            <div className="py-10 text-center text-[#9FB7D6] text-[13px]">
              Carregando seus grupos...
            </div>
          ) : groups.length === 0 ? (
            <div
              className="w-full flex flex-col items-center justify-center gap-3 rounded-[12px] py-10 px-5 text-center"
              style={{ backgroundColor: '#000F1E', border: '1px dashed #40493D' }}
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#40493D" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <p className="text-[#9FB7D6] text-[13px]">
                Você ainda não participa de nenhum grupo. Crie um novo ou entre usando um código de convite!
              </p>
              <Button
                style={{ borderRadius: 8, marginTop: 4 }}
                onClick={() => navigate('criar-grupo')}
              >
                + Criar meu primeiro grupo
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {groups.map((group) => {
                const isAdmin = group.role === 'ADMIN';
                const subtitle = [
                  group.dayOfWeek?.trim() || 'Sem dia fixo',
                  group.location,
                  group.inviteCode ? `Código: ${group.inviteCode}` : '',
                ]
                  .filter(Boolean)
                  .join(' • ');

                return (
                  <button
                    key={group.groupId}
                    type="button"
                    onClick={() =>
                      navigate('detalhe-grupo', {
                        groupId: group.groupId,
                        nome: group.groupName,
                        location: group.location,
                        dayOfWeek: group.dayOfWeek,
                        inviteCode: group.inviteCode,
                        role: group.role,
                        fotoCapa: group.coverUrl ?? null,
                      })
                    }
                    className="w-full flex items-center gap-3 py-3.5 px-4 rounded-[8px] text-left hover:opacity-90 transition-opacity"
                    style={{ backgroundColor: '#000F1E', border: '1px solid #40493D' }}
                  >
                    <div
                      className="flex-shrink-0 flex items-center justify-center rounded-[8px] overflow-hidden"
                      style={{
                        width: 48,
                        height: 48,
                        backgroundColor: isAdmin ? '#1A3A5C' : '#2D4A2D',
                      }}
                    >
                      {group.coverUrl ? (
                        <img
                          src={group.coverUrl}
                          alt={group.groupName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-bold text-[16px]" style={{ color: '#9FB7D6' }}>
                          {getInitials(group.groupName || 'GR')}
                        </span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[15px] text-[#CEE5FF] truncate">
                          {group.groupName}
                        </span>
                        {isAdmin && (
                          <span
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold flex-shrink-0"
                            style={{ backgroundColor: '#C6FF00', color: '#102A43' }}
                          >
                            Admin
                          </span>
                        )}
                      </div>
                      <span className="block text-[12px] text-[#6C7278] truncate mt-0.5">
                        {subtitle || 'Toque para abrir o grupo'}
                      </span>
                    </div>

                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6C7278" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <BottomNavBar
        active="groups"
        onTabChange={handleNavChange}
        userPhoto={getCurrentProfile().fotoPerfil}
      />
    </div>
  );
}
