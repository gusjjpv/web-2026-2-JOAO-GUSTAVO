import { fetchAuthSession } from 'aws-amplify/auth';

export type GroupRole = 'ADMIN' | 'MEMBER';
export type GroupModalidade = 'futsal' | 'society';

/** Extrai modalidades salvas no prefixo "[Futsal, Society]" da descrição. */
export function parseDescriptionAndModalidades(
  description: string | undefined,
  fallbackModalidades: GroupModalidade[] = [],
): { modalidades: GroupModalidade[]; cleanDescription: string } {
  if (!description) return { modalidades: fallbackModalidades, cleanDescription: '' };
  const match = description.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (!match) return { modalidades: fallbackModalidades, cleanDescription: description };

  const tags = match[1].toLowerCase();
  const parsed: GroupModalidade[] = [];
  if (tags.includes('futsal')) parsed.push('futsal');
  if (tags.includes('society')) parsed.push('society');

  return {
    modalidades: parsed.length > 0 ? parsed : fallbackModalidades,
    cleanDescription: match[2] ?? '',
  };
}

export const ALLOWED_COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_COVER_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export function validateGroupCover(file: File): string | null {
  if (!ALLOWED_COVER_TYPES.includes(file.type as (typeof ALLOWED_COVER_TYPES)[number])) {
    return 'Formato não permitido. Use JPG, PNG ou WebP.';
  }
  if (file.size > MAX_COVER_SIZE_BYTES) {
    return 'A imagem de capa excede o limite de 2 MB.';
  }
  return null;
}

export interface GroupSummary {
  groupId: string;
  userId: string;
  userName: string;
  groupName: string;
  location: string;
  dayOfWeek: string;
  inviteCode: string;
  role: GroupRole;
  joinedAt: string;
  coverKey?: string | null;
  coverUrl?: string | null;
}

export interface GroupMetadata {
  groupId: string;
  name: string;
  location: string;
  dayOfWeek: string;
  description: string;
  inviteCode: string;
  ownerId: string;
  createdAt: string;
  coverKey?: string | null;
  coverUrl?: string | null;
}

export interface GroupMember {
  userId: string;
  userName: string;
  role: GroupRole;
  joinedAt: string;
  photoUrl?: string | null;
}

export interface GroupDetailsResponse {
  group: GroupMetadata;
  members: GroupMember[];
}

export interface CreateGroupInput {
  name: string;
  location?: string;
  dayOfWeek?: string;
  description?: string;
}

export interface CreateGroupResponse {
  groupId: string;
  name: string;
  location: string;
  dayOfWeek: string;
  description: string;
  inviteCode: string;
  role: GroupRole;
  createdAt: string;
  coverKey?: string | null;
  uploadUrl?: string | null;
}

export interface UpdateGroupInput {
  name: string;
  dayOfWeek: string;
  description: string;
}

export interface UpdateGroupResponse {
  groupId: string;
  name: string;
  location: string;
  dayOfWeek: string;
  description: string;
  inviteCode: string;
  updatedAt?: string;
  coverKey?: string | null;
  coverUrl?: string | null;
  uploadUrl?: string | null;
}

export interface JoinGroupResponse {
  message: string;
  groupId: string;
  groupName: string;
}

export class GroupServiceError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'GroupServiceError';
    this.status = status;
  }
}

/* ── Guarda o último groupId aberto para navegação de retorno ───────────── */

let _activeGroupId: string | null = null;

export function getActiveGroupId(): string | null {
  return _activeGroupId;
}

export function setActiveGroupId(groupId: string | null): void {
  _activeGroupId = groupId;
}

/* ── Helpers internos ───────────────────────────────────────────────────── */

function resolveApiBaseUrl(): string {
  const raw = (
    (import.meta.env.VITE_API_URL as string | undefined) ||
    (import.meta.env.VITE_PROFILE_API_URL as string | undefined)
  )?.trim();

  if (!raw) {
    throw new GroupServiceError(
      'API não configurada. Defina VITE_PROFILE_API_URL no arquivo .env.local.',
    );
  }

  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProtocol.replace(/\/+$/, '').replace(/\/profile$/i, '');
}

async function getBearerToken(): Promise<string> {
  const session = await fetchAuthSession();
  // Prioriza idToken pois contém claims.name e claims.email usados pela Lambda
  const token =
    session.tokens?.idToken?.toString() ?? session.tokens?.accessToken?.toString();

  if (!token) {
    throw new GroupServiceError('Sessão expirada. Faça login novamente.', 401);
  }
  return token;
}

/** Retorna o `sub` (userId no DynamoDB) do usuário autenticado no Cognito. */
export async function getCurrentUserId(): Promise<string | null> {
  try {
    const session = await fetchAuthSession();
    const idSub = session.tokens?.idToken?.payload?.sub;
    if (typeof idSub === 'string' && idSub) return idSub;
    const accessSub = session.tokens?.accessToken?.payload?.sub;
    if (typeof accessSub === 'string' && accessSub) return accessSub;
    return null;
  } catch {
    return null;
  }
}

async function safeParseJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/* ── Operações da API de Grupos ─────────────────────────────────────────── */

/**
 * POST /groups -> Cria novo grupo, adiciona o criador como ADMIN e,
 * se uma foto de capa for informada, faz upload direto para o S3 via uploadUrl.
 */
export async function createGroup(
  input: CreateGroupInput,
  coverFile?: File | null,
): Promise<CreateGroupResponse> {
  if (coverFile) {
    const err = validateGroupCover(coverFile);
    if (err) throw new GroupServiceError(err, 400);
  }

  const baseUrl = resolveApiBaseUrl();
  const token = await getBearerToken();

  const payload: Record<string, unknown> = {
    name: input.name.trim(),
    location: input.location?.trim() ?? '',
    dayOfWeek: input.dayOfWeek?.trim() ?? '',
    description: input.description?.trim() ?? '',
  };

  if (coverFile) {
    payload.fileSize = coverFile.size;
    payload.fileType = coverFile.type;
  }

  const res = await fetch(`${baseUrl}/groups`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await safeParseJson<CreateGroupResponse & { error?: string }>(res);

  if (!res.ok || !data?.groupId) {
    throw new GroupServiceError(
      data?.error || `Não foi possível criar o grupo (${res.status}).`,
      res.status,
    );
  }

  if (coverFile && data.uploadUrl) {
    const s3Res = await fetch(data.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': coverFile.type,
      },
      body: coverFile,
    });

    if (!s3Res.ok) {
      throw new GroupServiceError(
        `Grupo criado, mas houve falha ao enviar a foto de capa (${s3Res.status}).`,
        s3Res.status,
      );
    }
  }

  setActiveGroupId(data.groupId);
  return data;
}

/** GET /groups -> Lista todos os grupos de que o usuário autenticado participa. */
export async function listMyGroups(): Promise<GroupSummary[]> {
  const baseUrl = resolveApiBaseUrl();
  const token = await getBearerToken();

  const res = await fetch(`${baseUrl}/groups`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await safeParseJson<{ groups?: GroupSummary[]; error?: string }>(res);

  if (!res.ok) {
    throw new GroupServiceError(
      data?.error || `Erro ao listar grupos (${res.status}).`,
      res.status,
    );
  }

  return data?.groups ?? [];
}

/** GET /groups/{groupId} -> Retorna metadados do grupo + lista de membros. */
export async function getGroupDetails(groupId: string): Promise<GroupDetailsResponse> {
  const baseUrl = resolveApiBaseUrl();
  const token = await getBearerToken();

  const res = await fetch(`${baseUrl}/groups/${encodeURIComponent(groupId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await safeParseJson<GroupDetailsResponse & { error?: string }>(res);

  if (!res.ok || !data?.group) {
    throw new GroupServiceError(
      data?.error || `Erro ao carregar grupo (${res.status}).`,
      res.status,
    );
  }

  setActiveGroupId(data.group.groupId);
  return {
    group: data.group,
    members: data.members ?? [],
  };
}

/** POST /groups/join -> Entra em um grupo usando o inviteCode de 6 caracteres. */
export async function joinGroupByCode(inviteCode: string): Promise<JoinGroupResponse> {
  const baseUrl = resolveApiBaseUrl();
  const token = await getBearerToken();

  const res = await fetch(`${baseUrl}/groups/join`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      inviteCode: inviteCode.trim().toUpperCase(),
    }),
  });

  const data = await safeParseJson<JoinGroupResponse & { error?: string }>(res);

  if (!res.ok || !data?.groupId) {
    throw new GroupServiceError(
      data?.error || `Não foi possível entrar no grupo (${res.status}).`,
      res.status,
    );
  }

  setActiveGroupId(data.groupId);
  return data;
}

/**
 * PUT /groups/{groupId} -> Atualiza configurações do grupo (apenas ADMIN).
 * Não envia nem permite alterar o inviteCode.
 * Se uma nova capa for enviada, faz upload direto para o S3 via uploadUrl.
 */
export async function updateGroup(
  groupId: string,
  input: UpdateGroupInput,
  coverFile?: File | null,
): Promise<UpdateGroupResponse> {
  if (coverFile) {
    const err = validateGroupCover(coverFile);
    if (err) throw new GroupServiceError(err, 400);
  }

  const baseUrl = resolveApiBaseUrl();
  const token = await getBearerToken();

  const payload: Record<string, unknown> = {
    name: input.name.trim(),
    dayOfWeek: input.dayOfWeek.trim() || 'Sem dia fixo',
    description: input.description.trim(),
  };

  if (coverFile) {
    payload.fileSize = coverFile.size;
    payload.fileType = coverFile.type;
  }

  const res = await fetch(`${baseUrl}/groups/${encodeURIComponent(groupId)}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await safeParseJson<UpdateGroupResponse & { error?: string }>(res);

  if (!res.ok || !data?.groupId) {
    throw new GroupServiceError(
      data?.error ||
        (res.status === 403
          ? 'Apenas administradores podem editar as configurações do grupo.'
          : `Não foi possível atualizar o grupo (${res.status}).`),
      res.status,
    );
  }

  if (coverFile && data.uploadUrl) {
    const s3Res = await fetch(data.uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': coverFile.type,
      },
      body: coverFile,
    });

    if (!s3Res.ok) {
      throw new GroupServiceError(
        `Configurações salvas, mas houve falha ao enviar a nova foto de capa (${s3Res.status}).`,
        s3Res.status,
      );
    }
  }

  setActiveGroupId(data.groupId);
  return data;
}
