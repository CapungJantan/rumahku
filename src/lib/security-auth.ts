// src/lib/security-auth.ts
import { supabase } from "@/integrations/supabase/client";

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

/**
 * Simpan hash PIN dari akun ke perangkat ini bila perangkat belum memilikinya.
 * Mengembalikan true bila akun memang memiliki PIN.
 */
export function cachePinHash(userId: string, cloudHash: unknown, storage: Storage = localStorage): boolean {
  if (!userId || typeof cloudHash !== "string" || !cloudHash) return false;
  const key = `${PIN_STORAGE_KEY}${userId}`;
  if (!storage.getItem(key)) storage.setItem(key, cloudHash);
  return true;
}

/** Baca PIN dari akun cloud dan salin ke perangkat ini. True bila akun memiliki PIN. */
export async function syncPinFromCloud(userId: string): Promise<boolean> {
  if (typeof window === "undefined" || !userId) return false;
  try {
    const { data } = await supabase.auth.getUser();
    if (data.user?.id !== userId) return false;
    return cachePinHash(userId, data.user.user_metadata?.["pin_hash"]);
  } catch (err) {
    console.warn("Gagal menyinkronkan PIN dari akun cloud:", err);
    return false;
  }
}

export async function savePin(pin: string, userId: string): Promise<void> {
  if (!pin) return;
  const cleanPin = pin.trim();
  const hashed = await hashPin(cleanPin, userId);

  // 1. Simpan di perangkat lokal
  localStorage.setItem(`${PIN_STORAGE_KEY}${userId}`, hashed);

  // 2. Simpan ke akun pengguna (agar terbawa saat ganti HP/laptop)
  try {
    await supabase.auth.updateUser({
      data: { pin_hash: hashed },
    });
  } catch (err) {
    console.warn("Gagal menyinkronkan PIN ke akun cloud:", err);
  }
}


export async function verifyPin(pin: string, userId: string): Promise<boolean> {
  if (!pin || pin.length !== 6) return false;
  const cleanPin = pin.trim();

  // 1. Coba verifikasi dengan userId aktif
  let stored = userId ? localStorage.getItem(`${PIN_STORAGE_KEY}${userId}`) : null;
  if (stored && userId) {
    const hashed = await hashPin(cleanPin, userId);
    if (stored === hashed) return true;
  }

  // 2. Coba sinkronisasi dari metadata akun cloud
  try {
    const { data } = await supabase.auth.getUser();
    const cloudHash = data.user?.user_metadata?.["pin_hash"];
    if (cloudHash) {
      // Cek apakah cocok dengan akun login
      if (data.user?.id) {
        const hashedCloud = await hashPin(cleanPin, data.user.id);
        if (cloudHash === hashedCloud) {
          cachePinHash(data.user.id, cloudHash);
          return true;
        }
      }
    }
  } catch {}

  // 3. Fallback: Pindai semua kunci PIN lokal (mengatasi perbedaan ID anggota vs ID akun)
  if (typeof window !== "undefined") {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(PIN_STORAGE_KEY)) {
        const storedHash = localStorage.getItem(key);
        const storedId = key.replace(PIN_STORAGE_KEY, "");
        if (storedHash && storedId) {
          const testHash = await hashPin(cleanPin, storedId);
          if (testHash === storedHash) {
            return true;
          }
        }
      }
    }
  }

  return false;
}


/** Hapus semua PIN dan biometrik yang tersimpan di perangkat ini. */
export function clearDeviceLocks(storage: Storage = localStorage): void {
  Object.keys(storage)
    .filter((key) => key.startsWith(PIN_STORAGE_KEY) || key.startsWith(BIO_STORAGE_KEY))
    .forEach((key) => storage.removeItem(key));
}

export function hasPinRegistered(userId: string, cloudHash?: string | null): boolean {
  if (cloudHash) return true;
  if (typeof window === "undefined") return false;
  if (userId && localStorage.getItem(`${PIN_STORAGE_KEY}${userId}`)) return true;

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

/** Hapus PIN dari akun lalu dari perangkat. False bila akun gagal diperbarui. */
export async function removePin(userId: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  // Akun dulu: bila gagal, PIN di perangkat tetap ada agar keduanya tidak berbeda.
  try {
    const { error } = await supabase.auth.updateUser({ data: { pin_hash: null } });
    if (error) return false;
  } catch (err) {
    console.warn("Gagal menghapus PIN dari akun cloud:", err);
    return false;
  }
  if (userId) localStorage.removeItem(`${PIN_STORAGE_KEY}${userId}`);
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(PIN_STORAGE_KEY)) keysToRemove.push(key);
  }
  keysToRemove.forEach((k) => localStorage.removeItem(k));
  return true;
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
        rp: { name: "Ruma PWA" },
        user: {
          id: new TextEncoder().encode(userId || "user"),
          name: email || "user@rumahku",
          displayName: (email || "Pengguna").split("@")[0] ?? "Pengguna",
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
