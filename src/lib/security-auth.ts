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
  if (!pin) return;
  const cleanPin = pin.trim();
  const hashed = await hashPin(cleanPin, userId);
  localStorage.setItem(`${PIN_STORAGE_KEY}${userId}`, hashed);
}

export async function verifyPin(pin: string, userId: string): Promise<boolean> {
  if (!pin || pin.length !== 6) return false;
  const cleanPin = pin.trim();

  // 1. Coba verifikasi langsung dengan userId aktif
  if (userId) {
    const stored = localStorage.getItem(`${PIN_STORAGE_KEY}${userId}`);
    if (stored) {
      const hashed = await hashPin(cleanPin, userId);
      if (stored === hashed) return true;
    }
  }

  // 2. Fallback cerdas: Pindai semua kunci PIN yang tersimpan di perangkat ini
  // (Mengatasi perbedaan jika PIN tersimpan dengan family_members.id)
  if (typeof window !== "undefined") {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(PIN_STORAGE_KEY)) {
        const storedHash = localStorage.getItem(key);
        const storedId = key.replace(PIN_STORAGE_KEY, "");
        if (storedHash && storedId) {
          const testHash = await hashPin(cleanPin, storedId);
          if (testHash === storedHash) {
            // Sinkronkan ke userId aktif agar verifikasi selanjutnya langsung instan
            if (userId && storedId !== userId) {
              localStorage.setItem(`${PIN_STORAGE_KEY}${userId}`, storedHash);
            }
            return true;
          }
        }
      }
    }
  }

  return false;
}

export function hasPinRegistered(userId: string): boolean {
  if (typeof window === "undefined") return false;
  if (userId && localStorage.getItem(`${PIN_STORAGE_KEY}${userId}`)) return true;

  // Cek apakah ada PIN yang tersimpan di perangkat
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PIN_STORAGE_KEY) && localStorage.getItem(key)) {
      return true;
    }
  }
  return false;
}

export function hasBiometricRegistered(userId: string): boolean {
  if (typeof window === "undefined") return false;
  if (userId && localStorage.getItem(`${BIO_STORAGE_KEY}${userId}`)) return true;

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(BIO_STORAGE_KEY) && localStorage.getItem(key)) {
      return true;
    }
  }
  return false;
}

export function removePin(userId: string): void {
  if (typeof window === "undefined") return;
  if (userId) localStorage.removeItem(`${PIN_STORAGE_KEY}${userId}`);
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PIN_STORAGE_KEY)) keysToRemove.push(key);
  }
  keysToRemove.forEach((k) => localStorage.removeItem(k));
}

export function removeBiometric(userId: string): void {
  if (typeof window === "undefined") return;
  if (userId) localStorage.removeItem(`${BIO_STORAGE_KEY}${userId}`);
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(BIO_STORAGE_KEY)) keysToRemove.push(key);
  }
  keysToRemove.forEach((k) => localStorage.removeItem(k));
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
          id: new TextEncoder().encode(userId || "user"),
          name: email || "user@rumahku",
          displayName: (email || "Pengguna").split("@")[0],
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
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

export async function verifyBiometric(userId: string): Promise<boolean> {
  if (!window.PublicKeyCredential) return false;

  let b64Id = userId ? localStorage.getItem(`${BIO_STORAGE_KEY}${userId}`) : null;
  if (!b64Id && typeof window !== "undefined") {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(BIO_STORAGE_KEY)) {
        b64Id = localStorage.getItem(key);
        if (b64Id) break;
      }
    }
  }

  if (!b64Id) return false;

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
