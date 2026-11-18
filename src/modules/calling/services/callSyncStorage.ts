import type {CallSyncRecord,} from '../types/callSync.types';
import { createEncryptedMMKV } from '../../../services/storage/encryptedMMKV';

const STORAGE_KEY =
  'campusPilot.callSync.records';

// Call history with lead phone numbers: encrypted at rest.
const storage =
  createEncryptedMMKV('campuspilot-call-sync');

class CallSyncStorage {
  load(): CallSyncRecord[] {
    try {
      const raw =
        storage.getString(
          STORAGE_KEY,
        );

      if (!raw) {
        return [];
      }

      const parsed =
        JSON.parse(raw);

      if (!Array.isArray(parsed)) {
        return [];
      }

      return parsed as CallSyncRecord[];

    } catch (error) {
      console.warn(
        '[CallSyncStorage] Failed to load records:',
        error,
      );

      return [];
    }
  }

  save(
    records: CallSyncRecord[],
  ): void {
    try {
      storage.set(
        STORAGE_KEY,
        JSON.stringify(records),
      );
    } catch (error) {
      console.warn(
        '[CallSyncStorage] Failed to save records:',
        error,
      );
    }
  }

  clear(): void {
    storage.remove(
      STORAGE_KEY,
    );
  }
}

export const callSyncStorage =
  new CallSyncStorage();