import { SignJWT, jwtVerify } from "jose";

export interface AuthPayload {
  sub: string; // user id
  role: string;
  email: string;
}

export async function signAuthToken(
  payload: AuthPayload,
  secret: string,
  expiresInSeconds = 60 * 60 * 24 * 7, // 7 days
): Promise<string> {
  const key = new TextEncoder().encode(secret);
  return await new SignJWT({ role: payload.role, email: payload.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresInSeconds)
    .sign(key);
}

export async function verifyAuthToken(
  token: string,
  secret: string,
): Promise<AuthPayload> {
  const key = new TextEncoder().encode(secret);
  const { payload } = await jwtVerify(token, key);
  return {
    sub: payload.sub as string,
    role: payload.role as string,
    email: payload.email as string,
  };
}
