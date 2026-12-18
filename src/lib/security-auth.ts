// src/lib/security-auth.ts

/** Cek ketersediaan sensor biometrik (Face ID / Touch ID / Sidik Jari Android) */
export async function checkBiometricAvailability(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!window.PublicKeyCredential) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Hash PIN 6 digit dengan SHA-256 dan salt user id */
export async function hashPin(pin: string, userId: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`rumahku-pin-${userId}-${pin}`);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

const PIN_STORAGE_KEY = "rumahku_sec_pin_";
const BIO_STORAGE_KEY = "rumahku_sec_bio_";

export async function savePin(pin: string, userId: string): Promise<void> {
  const hashed = await hashPin(pin, userId);
  localStorage.setItem(`${PIN_STORAGE_KEY}${userId}`, hashed);
}

export async function verifyPin(pin: string, userId: string): Promise<boolean> {
  const stored = localStorage.getItem(`${PIN_STORAGE_KEY}${userId}`);
  if (!stored) return false;
  const hashed = await hashPin(pin, userId);
  return stored === hashed;
}

export function hasPinRegistered(userId: string): boolean {
  if (typeof window === "undefined" || !userId) return false;
  return Boolean(localStorage.getItem(`${PIN_STORAGE_KEY}${userId}`));
}

export function hasBiometricRegistered(userId: string): boolean {
  if (typeof window === "undefined" || !userId) return false;
  return Boolean(localStorage.getItem(`${BIO_STORAGE_KEY}${userId}`));
}

export function removePin(userId: string): void {
  localStorage.removeItem(`${PIN_STORAGE_KEY}${userId}`);
}

export function removeBiometric(userId: string): void {
  localStorage.removeItem(`${BIO_STORAGE_KEY}${userId}`);
}

// Konversi Buffer <-> Base64 untuk Credential ID WebAuthn
function bufferToBase64(buffer: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)));
}

function base64ToBuffer(base64: string): ArrayBuffer {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer as ArrayBuffer;
}

/** Daftarkan sensor biometrik lokal bawaan perangkat */
export async function registerBiometric(userId: string, email: string): Promise<boolean> {
  if (!window.PublicKeyCredential) return false;
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: "Rumahku PWA" },
        user: {
          id: new TextEncoder().encode(userId),
          name: email,
          displayName: email.split("@")[0] || "Pengguna",
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },  // ES256
          { type: "public-key", alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential;

    if (credential?.rawId) {
      const b64Id = bufferToBase64(credential.rawId);
      localStorage.setItem(`${BIO_STORAGE_KEY}${userId}`, b64Id);
      return true;
    }
    return false;
  } catch (err) {
    console.warn("Pendaftaran biometrik dibatalkan:", err);
    return false;
  }
}

/** Verifikasi buka kunci via biometrik */
export async function verifyBiometric(userId: string): Promise<boolean> {
  const b64Id = localStorage.getItem(`${BIO_STORAGE_KEY}${userId}`);
  if (!b64Id || !window.PublicKeyCredential) return false;
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        timeout: 60000,
        userVerification: "required",
        allowCredentials: [
          {
            id: base64ToBuffer(b64Id),
            type: "public-key",
          },
        ],
      },
    });

    return Boolean(assertion);
  } catch (err) {
    console.warn("Verifikasi biometrik dibatalkan/gagal:", err);
    return false;
  }
}
