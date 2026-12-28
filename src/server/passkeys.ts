import { apiRoute, type ApiContext, type ApiRoute } from "./api-route.ts";
import { Refusal } from "../app/incoming.ts";
import { fromBase64Url, isSame, randomBytes, sha256, toBase64Url, type Bytes } from "./bytes.ts";
import { createSessions, type SessionStore } from "./sessions.ts";

/** What to keep of a passkey. None of it is secret. */
export interface StoredPasskey {
  id: string;
  /** Who signs in with it. */
  userId: string;
  publicKey: string;
  /** -7 or -257, as in the COSE registry. */
  algorithm: number;
  /** Goes up with every use, on devices that count. */
  counter: number;
}
export interface PasskeyUser {
  /** Stays the same for good, and says nothing about the person: not an email address. */
  id: string;
  /** What they know themselves by, such as an email address. Shown when several passkeys are there. */
  name: string;
  displayName?: string;
}
export interface PasskeyOptions {
  /** The name of the site, which the device shows. */
  site: string;
  /** For the few minutes between asking and answering. The one of the sessions will do. */
  store: SessionStore;
  /** Default: the name of the host. "example.com" makes passkeys work on all of its subdomains, and cannot be changed later. */
  domain?: string;
  find(id: string): StoredPasskey | null | Promise<StoredPasskey | null>;
  /** Of one person, so that no device makes a second one. */
  list(userId: string): StoredPasskey[] | Promise<StoredPasskey[]>;
  save(passkey: StoredPasskey): void | Promise<void>;
  /** After every sign-in. */
  setCounter(id: string, counter: number): void | Promise<void>;
  /** Who is signed in, and so may add a passkey. */
  currentUser(context: ApiContext): PasskeyUser | null | Promise<PasskeyUser | null>;
  /** Somebody has proved who they are. Start a session here. */
  onSignIn(context: ApiContext, userId: string): void | Promise<void>;
}

const MINUTES = 5;
const ES256 = -7;
const RS256 = -257;
const ALGORITHMS = [ES256, RS256];
type Waiting = { challenge: string; for: "create" } & { userId: string } | { challenge: string; for: "get" };

const refuse = (): never => { throw new Refusal(403, "This passkey could not be checked."); };
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const bytesOf = (value: unknown): Bytes => fromBase64Url(value) ?? refuse();

/** Browsers sign in a format with lengths in it, and WebCrypto wants two numbers of 32 bytes. */
export const readEcSignature = (der: Bytes): Bytes | null => {
  const raw = new Uint8Array(64);
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null;
  let at = 2;
  for (const end of [32, 64]) {
    if (der[at] !== 0x02) return null;
    const length = der[at + 1];
    const number = der.subarray(at + 2, at + 2 + length);
    if (number.length !== length || length === 0) return null;
    const digits = number.subarray(number.findIndex((byte) => byte !== 0) === -1 ? length : number.findIndex((byte) => byte !== 0));
    if (digits.length > 32) return null;
    raw.set(digits, end - digits.length);
    at += 2 + length;
  }
  return at === der.length ? raw : null;
};

const importKey = (publicKey: Bytes, algorithm: number): Promise<CryptoKey> => crypto.subtle.importKey(
  "spki", publicKey, algorithm === ES256 ? { name: "ECDSA", namedCurve: "P-256" } : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"],
);
const isSigned = async ({ publicKey, algorithm }: StoredPasskey, signature: Bytes, message: Bytes): Promise<boolean> => {
  const key = await importKey(bytesOf(publicKey), algorithm);
  if (algorithm !== ES256) return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, signature, message);
  const raw = readEcSignature(signature);
  return raw !== null && crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, raw, message);
};

/** What the device says about itself: which site it was asked by, whether the person was there, and how often it was used. */
const readDevice = async (data: Bytes, domain: string): Promise<{ counter: number }> => {
  if (data.length < 37 || !isSame(data.subarray(0, 32), await sha256(new TextEncoder().encode(domain)))) refuse();
  const [WAS_THERE, WAS_RECOGNIZED] = [1, 4];
  // A fingerprint, a face, or the code of the device. Having the device alone is not enough.
  if (!(data[32] & WAS_THERE) || !(data[32] & WAS_RECOGNIZED)) refuse();
  return { counter: new DataView(data.buffer, data.byteOffset).getUint32(33) };
};
/** What the browser says: which page asked, and what for. */
const checkClient = (data: Bytes, kind: "create" | "get", challenge: string, origin: string): void => {
  let said: unknown;
  try {
    said = JSON.parse(new TextDecoder().decode(data));
  } catch {
    refuse();
  }
  if (!isRecord(said) || said.type !== `webauthn.${kind}` || said.challenge !== challenge || said.origin !== origin || said.crossOrigin === true) refuse();
};

/**
 * Signing in with a fingerprint, a face, or the code of the device, instead of a password. One file in src/api is all the server needs:
 *
 *   // src/api/passkeys.ts
 *   export default passkeyRoute({
 *     site: "Shop", store, find: passkeys.find, list: passkeys.ofUser, save: passkeys.add, setCounter: passkeys.setCounter,
 *     currentUser: ({ get }) => get(CurrentUser),
 *     onSignIn: (context, userId) => sessions.start(context, { userId }),
 *   });
 *
 * In the browser, addPasskey("/api/passkeys") and signInWithPasskey("/api/passkeys") from "compose-typescript/passkeys" talk to it. It works on
 * https and on localhost.
 */
// @__NO_SIDE_EFFECTS__
export const passkeyRoute = (options: PasskeyOptions): ApiRoute => {
  const waiting = createSessions<Waiting>({ store: options.store, maxAgeSeconds: MINUTES * 60, name: "passkey" });
  const domainOf = (request: Request) => options.domain ?? new URL(request.url).hostname;
  const newChallenge = () => toBase64Url(randomBytes(32));

  /** Every question can be answered once. */
  const takeWaiting = async <K extends Waiting["for"]>(context: ApiContext, kind: K): Promise<Extract<Waiting, { for: K }>> => {
    let found: Waiting | null = null;
    await waiting.middleware.run({ ...context, path: "", kind: "api", set: (_, value) => { found = value as Waiting | null; } }, async () => new Response());
    await waiting.end(context);
    const question = found as Waiting | null;
    if (question?.for !== kind) throw new Refusal(403, "This took too long. Please try again.");
    return question as Extract<Waiting, { for: K }>;
  };

  const steps: Record<string, (context: ApiContext, sent: Record<string, unknown>) => Promise<unknown>> = {
    async "add-options"(context) {
      const user = (await options.currentUser(context)) ?? refuse();
      const challenge = newChallenge();
      await waiting.start(context, { challenge, for: "create", userId: user.id });
      return {
        challenge, rp: { id: domainOf(context.request), name: options.site },
        user: { id: toBase64Url(new TextEncoder().encode(user.id)), name: user.name, displayName: user.displayName ?? user.name },
        pubKeyCredParams: ALGORITHMS.map((alg) => ({ type: "public-key", alg })), timeout: MINUTES * 60_000, attestation: "none",
        excludeCredentials: (await options.list(user.id)).map(({ id }) => ({ type: "public-key", id })),
        authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
      };
    },
    async add(context, sent) {
      const { challenge, userId } = await takeWaiting(context, "create");
      // Somebody else may have signed in here since.
      if ((await options.currentUser(context))?.id !== userId) refuse();
      const [id, device, publicKey] = [bytesOf(sent.id), bytesOf(sent.authenticatorData), bytesOf(sent.publicKey)];
      checkClient(bytesOf(sent.clientDataJSON), "create", challenge, new URL(context.request.url).origin);
      const { counter } = await readDevice(device, domainOf(context.request));
      // Behind the 37 bytes are 16 about the model, the length of the id, and the id.
      const idLength = device.length >= 55 ? (device[53] << 8) | device[54] : 0;
      const algorithm = sent.algorithm as number;
      if (!ALGORITHMS.includes(algorithm) || !idLength || !isSame(device.subarray(55, 55 + idLength), id)) refuse();
      await importKey(publicKey, algorithm).catch(refuse);
      const passkey: StoredPasskey = { id: toBase64Url(id), userId, publicKey: toBase64Url(publicKey), algorithm, counter };
      if (await options.find(passkey.id)) refuse();
      await options.save(passkey);
      return { id: passkey.id };
    },
    async "sign-in-options"(context) {
      const challenge = newChallenge();
      await waiting.start(context, { challenge, for: "get" });
      return { challenge, rpId: domainOf(context.request), userVerification: "required", timeout: MINUTES * 60_000 };
    },
    async "sign-in"(context, sent) {
      const { challenge } = await takeWaiting(context, "get");
      const [id, client, device, signature] = [bytesOf(sent.id), bytesOf(sent.clientDataJSON), bytesOf(sent.authenticatorData), bytesOf(sent.signature)];
      const passkey = (await options.find(toBase64Url(id))) ?? refuse();
      checkClient(client, "get", challenge, new URL(context.request.url).origin);
      const { counter } = await readDevice(device, domainOf(context.request));
      if (sent.userHandle && new TextDecoder().decode(bytesOf(sent.userHandle)) !== passkey.userId) refuse();
      const message = new Uint8Array(device.length + 32);
      message.set(device);
      message.set(await sha256(client), device.length);
      if (!(await isSigned(passkey, signature, message))) refuse();
      // Two devices with the same key would both count, and one of them is a copy. Most passkeys always say 0.
      if ((counter || passkey.counter) && counter <= passkey.counter) refuse();
      await options.setCounter(passkey.id, counter);
      await options.onSignIn(context, passkey.userId);
      return {};
    },
  };

  return apiRoute({
    post: async (context) => {
      const sent = await context.readBody((body) => (isRecord(body) && typeof body.step === "string" && Object.hasOwn(steps, body.step) ? body : undefined));
      context.response.headers.set("Cache-Control", "no-store");
      return steps[sent.step as string](context, sent);
    },
  }, { maxBytes: 20_000 });
};
