import crypto from "node:crypto";

const REGION = process.env.AWS_REGION || "us-east-1";
const USER_POOL_ID = process.env.COGNITO_USER_POOL_ID || "";
const CLIENT_ID = process.env.COGNITO_CLIENT_ID || "";
const ISSUER = `https://cognito-idp.${REGION}.amazonaws.com/${USER_POOL_ID}`;
const JWKS_URL = `${ISSUER}/.well-known/jwks.json`;

let cachedKeys = null;
let cachedAt = 0;
const JWKS_TTL_MS = 60 * 60 * 1000; // 1 hora

function base64UrlToBuffer(b64url) {
  const padded = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64");
}

async function getJwksKeys() {
  const now = Date.now();
  if (cachedKeys && now - cachedAt < JWKS_TTL_MS) {
    return cachedKeys;
  }
  const res = await fetch(JWKS_URL);
  if (!res.ok) {
    throw new Error(`Falha ao buscar JWKS do Cognito (${res.status})`);
  }
  const data = await res.json();
  cachedKeys = data.keys || [];
  cachedAt = now;
  return cachedKeys;
}

async function verifyCognitoJwt(token) {
  if (!token || typeof token !== "string") {
    throw new Error("Token ausente.");
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Formato JWT inválido.");
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString("utf8"));
  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString("utf8"));

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Algoritmo ou kid inválido.");
  }

  const keys = await getJwksKeys();
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    // Força refresh caso as chaves tenham rotacionado
    cachedKeys = null;
    const refreshed = await getJwksKeys();
    jwk = refreshed.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    throw new Error("Chave pública (kid) não encontrada no JWKS do Cognito.");
  }

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, "utf8");
  const signature = base64UrlToBuffer(signatureB64);

  const validSignature = crypto.verify(
    "RSA-SHA256",
    signingInput,
    publicKey,
    signature
  );
  if (!validSignature) {
    throw new Error("Assinatura JWT inválida.");
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    throw new Error("Token JWT expirado.");
  }

  if (payload.iss !== ISSUER) {
    throw new Error("Emissor (iss) inválido: não pertence ao User Pool Cognito.");
  }

  const validClient =
    (payload.token_use === "access" && payload.client_id === CLIENT_ID) ||
    (payload.token_use === "id" && payload.aud === CLIENT_ID);

  if (!validClient) {
    throw new Error("Token não pertence ao App Client configurado no Cognito.");
  }

  if (!payload.sub) {
    throw new Error("Claim sub ausente no token.");
  }

  return payload;
}

export const handler = async (event) => {
  try {
    const token = event?.queryStringParameters?.token;
    const claims = await verifyCognitoJwt(token);

    return {
      principalId: claims.sub,
      policyDocument: {
        Version: "2012-10-17",
        Statement: [
          {
            Action: "execute-api:Invoke",
            Effect: "Allow",
            Resource: event.methodArn,
          },
        ],
      },
      context: {
        sub: String(claims.sub),
        email: String(claims.email || ""),
        username: String(claims["cognito:username"] || claims.username || ""),
      },
    };
  } catch (err) {
    console.warn("[AUTH] Conexão WebSocket negada:", err.message);
    // Retornar erro "Unauthorized" instrui o API Gateway WebSocket a responder 401
    throw new Error("Unauthorized");
  }
};
