import { createEncryptedMMKV } from '../../../services/storage/encryptedMMKV';
import { store } from '../../../store';
import {
  formatDisplayMobile,
  getRegisteredUserPhoneNumber,
  getRegisteredUserRawPhone,
  isPhoneMatch,
  normalizePhoneDigits,
} from '../utils/registeredNumberUtils';
import { dialerService, type SimCardInfo } from './dialerService';

const storage = createEncryptedMMKV('campuspilot-sim-bindings');

export interface StoredSimBinding {
  userId: string | number;
  registeredMobile: string;
  subscriptionId: number;
  simSlotIndex: number;
  carrierName: string;
  iccId?: string;
  confirmedAt: number;
}

export type SimEvaluationResult =
  | {
      status: 'MATCHED';
      simSlotIndex: number;
      subscriptionId: number;
      carrierName: string;
      phoneNumber?: string;
      source: 'EXACT_PHONE_MATCH' | 'VERIFIED_MAPPING';
    }
  | {
      status: 'NO_REGISTERED_NUMBER';
      message: string;
    }
  | {
      status: 'NO_ACTIVE_SIM';
      message: string;
    }
  | {
      status: 'MISMATCH';
      registeredMobile: string;
      displayRegisteredNumber: string;
      activeSims: SimCardInfo[];
      message: string;
    }
  | {
      status: 'CONFIRMATION_REQUIRED';
      type: 'SINGLE_SIM' | 'DUAL_SIM';
      registeredMobile: string;
      displayRegisteredNumber: string;
      activeSims: SimCardInfo[];
    };

class RegisteredSimService {
  private getStorageKey(userId?: string | number): string {
    const id = userId ?? store.getState()?.auth?.user?.loginId ?? 'anonymous';
    return `sim_binding_user_${id}`;
  }

  /**
   * Retrieves any previously confirmed SIM binding from encrypted storage.
   */
  getStoredBinding(userId?: string | number): StoredSimBinding | null {
    try {
      const raw = storage.getString(this.getStorageKey(userId));
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  /**
   * Saves a user-confirmed SIM binding.
   */
  saveVerifiedSimMapping(
    sim: SimCardInfo,
    registeredMobile: string,
    userId?: string | number,
  ): void {
    try {
      const binding: StoredSimBinding = {
        userId: userId ?? store.getState()?.auth?.user?.loginId ?? 'anonymous',
        registeredMobile: normalizePhoneDigits(registeredMobile),
        subscriptionId: sim.subscriptionId,
        simSlotIndex: sim.simSlotIndex,
        carrierName: sim.carrierName,
        iccId: sim.iccId,
        confirmedAt: Date.now(),
      };
      storage.set(this.getStorageKey(userId), JSON.stringify(binding));
    } catch (e) {
      console.warn('[RegisteredSimService] Failed to save SIM binding:', e);
    }
  }

  /**
   * Clears the stored SIM binding for a user (e.g. on logout or re-verification).
   */
  clearVerifiedSimMapping(userId?: string | number): void {
    try {
      storage.remove(this.getStorageKey(userId));
    } catch {}
  }

  /**
   * Evaluates active SIMs against the logged-in user's registered mobile number.
   * Handles:
   *  - Case A: Matching SIM found (direct outgoing call)
   *  - Case B: No matching SIM found (error alert, no accidental call)
   *  - Case C: SIM number unavailable (safe fallback/confirmation)
   *  - Case D: Single active SIM (identity verification policy)
   *  - Case E: Dual SIM device (independent slot matching)
   *  - Case F: SIM changed or removed (revalidation before calling)
   */
  async evaluateSimForCall(): Promise<SimEvaluationResult> {
    const rawRegistered = getRegisteredUserRawPhone();
    const cleanRegistered = getRegisteredUserPhoneNumber();

    if (!cleanRegistered) {
      return {
        status: 'NO_REGISTERED_NUMBER',
        message:
          'Your profile does not contain a registered mobile number. Please update your profile in Settings > Account before placing calls.',
      };
    }

    const displayRegistered =
      formatDisplayMobile(rawRegistered) || `+91 ${cleanRegistered}`;

    // 1. Fetch fresh active SIMs (Revalidates on every call - Case F)
    const sims = await dialerService.getSimCards();
    if (!sims || sims.length === 0) {
      this.clearVerifiedSimMapping();
      return {
        status: 'NO_ACTIVE_SIM',
        message:
          'Your registered mobile number does not match any active SIM card in this phone. Please insert your registered SIM card to make calls through LeadNest.',
      };
    }

    // 2. Query native Android matching
    try {
      const nativeMatch = await dialerService.findMatchingSim(cleanRegistered);
      if (
        nativeMatch.status === 'MATCHED' &&
        typeof nativeMatch.simSlotIndex === 'number' &&
        typeof nativeMatch.subscriptionId === 'number'
      ) {
        // Auto-save/update verified binding
        this.saveVerifiedSimMapping(
          {
            simSlotIndex: nativeMatch.simSlotIndex,
            subscriptionId: nativeMatch.subscriptionId,
            carrierName: nativeMatch.carrierName || '',
            displayName: `SIM ${nativeMatch.simSlotIndex + 1}`,
          },
          cleanRegistered,
        );

        return {
          status: 'MATCHED',
          simSlotIndex: nativeMatch.simSlotIndex,
          subscriptionId: nativeMatch.subscriptionId,
          carrierName: nativeMatch.carrierName || `SIM ${nativeMatch.simSlotIndex + 1}`,
          phoneNumber: nativeMatch.phoneNumber,
          source: 'EXACT_PHONE_MATCH',
        };
      }

      if (nativeMatch.status === 'MISMATCH') {
        // Carrier exposes phone numbers, but NONE match the registered mobile
        this.clearVerifiedSimMapping();
        return {
          status: 'MISMATCH',
          registeredMobile: cleanRegistered,
          displayRegisteredNumber: displayRegistered,
          activeSims: sims,
          message:
            'Your registered mobile number does not match any active SIM card in this phone. Please insert your registered SIM card to make calls through LeadNest.',
        };
      }
    } catch {
      // Fall through to JS-based evaluation below
    }

    // 3. Fallback JS-based phone number comparison
    const simsWithNumber = sims.filter(
      s => s.phoneNumber && normalizePhoneDigits(s.phoneNumber).length >= 5,
    );

    if (simsWithNumber.length > 0) {
      for (const sim of simsWithNumber) {
        if (isPhoneMatch(sim.phoneNumber, cleanRegistered)) {
          this.saveVerifiedSimMapping(sim, cleanRegistered);
          return {
            status: 'MATCHED',
            simSlotIndex: sim.simSlotIndex,
            subscriptionId: sim.subscriptionId,
            carrierName: sim.carrierName,
            phoneNumber: sim.phoneNumber,
            source: 'EXACT_PHONE_MATCH',
          };
        }
      }

      // If all SIMs have visible numbers and none matched
      if (simsWithNumber.length === sims.length) {
        this.clearVerifiedSimMapping();
        return {
          status: 'MISMATCH',
          registeredMobile: cleanRegistered,
          displayRegisteredNumber: displayRegistered,
          activeSims: sims,
          message:
            'Your registered mobile number does not match any active SIM card in this phone. Please insert your registered SIM card to make calls through LeadNest.',
        };
      }
    }

    // 4. Phone numbers are restricted by the carrier (Scenario 4 & Scenario 5)
    // Check if user previously verified this SIM on this device (Scenario 4 revalidation)
    const stored = this.getStoredBinding();
    if (stored) {
      // Validate: is the stored subscriptionId or ICCID still present among active SIMs?
      const activeMatch = sims.find(
        s =>
          (stored.iccId && s.iccId && stored.iccId === s.iccId) ||
          s.subscriptionId === stored.subscriptionId,
      );

      // Validate: does the registered number match?
      const numberMatches = isPhoneMatch(stored.registeredMobile, cleanRegistered);

      if (activeMatch && numberMatches) {
        // If SIM was moved between slots, update the stored slot index
        if (activeMatch.simSlotIndex !== stored.simSlotIndex) {
          this.saveVerifiedSimMapping(activeMatch, cleanRegistered);
        }
        return {
          status: 'MATCHED',
          simSlotIndex: activeMatch.simSlotIndex,
          subscriptionId: activeMatch.subscriptionId,
          carrierName: activeMatch.carrierName,
          source: 'VERIFIED_MAPPING',
        };
      } else {
        // Scenario 4: Previously verified SIM was removed or replaced!
        // Invalidate the saved SIM binding.
        // Do not automatically bind the remaining SIM.
        // Block the call until the registered SIM is available and correctly verified.
        console.log('[RegisteredSimService] Previously verified SIM was removed. Invalidating binding.');
        this.clearVerifiedSimMapping();
        return {
          status: 'MISMATCH',
          registeredMobile: cleanRegistered,
          displayRegisteredNumber: displayRegistered,
          activeSims: sims,
          message:
            'Your registered mobile number does not match any active SIM card in this phone. Please insert your registered SIM card to make calls through LeadNest.',
        };
      }
    }

    // 5. Unconfirmed SIMs where numbers cannot be retrieved automatically (Scenario 5)
    // No binding exists yet. Require explicit user confirmation before initiating any call.
    if (sims.length === 1) {
      return {
        status: 'CONFIRMATION_REQUIRED',
        type: 'SINGLE_SIM',
        registeredMobile: cleanRegistered,
        displayRegisteredNumber: displayRegistered,
        activeSims: sims,
      };
    }

    return {
      status: 'CONFIRMATION_REQUIRED',
      type: 'DUAL_SIM',
      registeredMobile: cleanRegistered,
      displayRegisteredNumber: displayRegistered,
      activeSims: sims,
    };
  }
}

export const registeredSimService = new RegisteredSimService();
