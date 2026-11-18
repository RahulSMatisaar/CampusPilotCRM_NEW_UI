// src/services/storage/encryptedMMKV.ts

import { createMMKV, deleteMMKV, type MMKV } from 'react-native-mmkv';
import * as SecureStore from 'expo-secure-store';
import { getRandomBytes } from 'expo-crypto';

/*
 * MMKV stores holding tokens or lead personal data are encrypted at rest (AES-256).
 *
 * The key is random per install and kept in SecureStore (Android Keystore / iOS Keychain), so it
 * is never in the MMKV files themselves and is not included in device backups.
 *
 * Existing installs had these stores in plain text: on first open they are encrypted in place,
 * so users stay signed in and keep their cached data.
 *
 * If the key is ever lost (backup restored on a new phone, Keystore reset by the OEM) the old
 * encrypted data cannot be read; the store is wiped and starts empty (the user signs in again).
 */

const KEY_NAME = 'campuspilot.mmkv.encryptionKey';
const KEY_LENGTH = 32; // AES-256 requires a 32-byte key.
const KEY_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  // Background FCM handlers (remote call requests) must be able to open the stores while the phone is locked.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

/** Plain-text store recording which stores have been migrated. Holds no secrets. */
let metaStore: MMKV | null = null;
const getMetaStore = (): MMKV => {
  if (!metaStore) {
    metaStore = createMMKV({ id: 'campuspilot-storage-meta' });
  }
  return metaStore;
};

const encryptedFlag = (id: string) => `encrypted:${id}`;

let cachedKey: { value: string; isNew: boolean } | null | undefined;

function generateKey(): string {
  const bytes = getRandomBytes(KEY_LENGTH);
  let key = '';
  for (let i = 0; i < KEY_LENGTH; i++) {
    key += KEY_ALPHABET[bytes[i] & 63];
  }
  return key; // 32 chars x 6 bits = 192 bits of entropy
}

/** The install's MMKV key, created on first use. null when SecureStore is unavailable. */
function getEncryptionKey(): { value: string; isNew: boolean } | null {
  if (cachedKey !== undefined) return cachedKey;

  try {
    const existing = SecureStore.getItem(KEY_NAME, SECURE_STORE_OPTIONS);
    if (existing && existing.length === KEY_LENGTH) {
      cachedKey = { value: existing, isNew: false };
      return cachedKey;
    }
  } catch (error) {
    // Unreadable (e.g. Keystore entry invalidated): a new key is created below.
    console.warn('[EncryptedMMKV] Could not read the storage key; creating a new one:', error);
  }

  try {
    const value = generateKey();
    SecureStore.setItem(KEY_NAME, value, SECURE_STORE_OPTIONS);
    cachedKey = { value, isNew: true };
  } catch (error) {
    console.warn('[EncryptedMMKV] Secure storage unavailable; storage stays unencrypted:', error);
    cachedKey = null;
  }
  return cachedKey;
}

/**
 * Opens an MMKV store encrypted with the install's key, migrating a plain-text store in place.
 * Never throws because of encryption: if secure storage is unavailable it falls back to an
 * unencrypted store so the app keeps working.
 */
export function createEncryptedMMKV(id: string): MMKV {
  const key = getEncryptionKey();

  let meta: MMKV;
  try {
    meta = getMetaStore();
  } catch {
    return createMMKV({ id });
  }

  const flag = encryptedFlag(id);
  const wasEncrypted = meta.getBoolean(flag) === true;

  if (!key) {
    if (wasEncrypted) {
      // Encrypted with a key we can no longer get: the contents are unreadable.
      deleteMMKV(id);
      meta.remove(flag);
    }
    return createMMKV({ id });
  }

  try {
    if (wasEncrypted) {
      if (key.isNew) {
        // Encrypted with a previous key that is gone (e.g. restored from a backup on a new phone).
        deleteMMKV(id);
      }
      return createMMKV({ id, encryptionKey: key.value, encryptionType: 'AES-256' });
    }

    // First run with encryption: encrypt the existing plain-text data in place.
    // The flag is set first: if the app dies in this (synchronous, millisecond) window, the next start
    // opens the plain file with the key, values fail to parse and are treated as missing (one sign-out).
    // The other order would treat ciphertext as plain text and encrypt it a second time.
    meta.set(flag, true);
    const store = createMMKV({ id });
    store.encrypt(key.value, 'AES-256');
    console.log(`[EncryptedMMKV] Encrypted existing store "${id}".`);
    return store;
  } catch (error) {
    console.warn(`[EncryptedMMKV] Could not open "${id}" encrypted:`, error);
    // Last resort: start the store over, encrypted, rather than leaving data unreadable or plain.
    try {
      deleteMMKV(id);
      meta.set(flag, true);
      return createMMKV({ id, encryptionKey: key.value, encryptionType: 'AES-256' });
    } catch {
      meta.remove(flag);
      return createMMKV({ id });
    }
  }
}
