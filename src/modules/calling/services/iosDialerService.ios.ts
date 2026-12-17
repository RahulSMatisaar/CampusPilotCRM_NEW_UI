import { Alert, Linking } from 'react-native';
import type { Lead } from '../../leads/types/lead.types';
import { trackAction } from '../../../monitoring/pulse';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import { isValidDialablePhone, sanitizePhoneForTel } from '../utils/iosPhoneUtils';
import { iosCallSession, type IosCallSource } from './iosCallSession.ios';

/** The lead fields an outgoing iOS tel: call needs (a full Lead also fits). */
export type CallableLead =
  Pick<Lead, 'id' | 'studentMobile'> &
  Partial<Pick<Lead, 'studentName' | 'email' | 'status'>>;

/**
 * Places outgoing lead calls on iOS using `tel:` URLs so Apple's native
 * call confirmation sheet prompts the user without VoIP or private APIs.
 */
class IosDialerService {
  private inFlight = false;

  async startLeadCall(
    lead: CallableLead | null | undefined,
    source: IosCallSource = 'lead_action',
  ): Promise<boolean> {
    if (this.inFlight) {
      return false;
    }

    if (!lead) {
      Alert.alert(
        'Invalid Phone Number',
        'Lead phone number is missing.',
        [{ text: 'OK' }],
      );
      return false;
    }

    const cleaned = sanitizePhoneForTel(lead.studentMobile);
    if (!isValidDialablePhone(cleaned)) {
      Alert.alert(
        'Invalid Phone Number',
        'This lead does not have a valid dialable phone number.',
        [{ text: 'OK' }],
      );
      return false;
    }

    this.inFlight = true;
    try {
      const telUrl = `tel:${cleaned}`;

      let canOpen = false;
      try {
        canOpen = await Linking.canOpenURL(telUrl);
      } catch (error) {
        console.warn('[IosDialerService] Linking.canOpenURL failed:', error);
        canOpen = false;
      }

      if (!canOpen) {
        Alert.alert(
          'Calling Unavailable',
          'This device cannot place phone calls. Please use an iPhone with cellular service or FaceTime continuity enabled.',
          [{ text: 'OK' }],
        );
        return false;
      }

      try {
        await Linking.openURL(telUrl);
      } catch (error) {
        console.warn('[IosDialerService] Linking.openURL failed:', error);
        Alert.alert(
          'Call Failed',
          'Could not open the Phone dialer. Please try again.',
          [{ text: 'OK' }],
        );
        return false;
      }

      iosCallSession.startPendingCall({
        leadId: lead.id ?? '',
        leadName: lead.studentName,
        phoneNumber: cleaned,
        source,
      });

      trackAction('call.dial');
      void trackGoogleAnalyticsEvent('call_initiated', { channel: 'ios_tel' });

      return true;
    } finally {
      this.inFlight = false;
    }
  }
}

export const iosDialerService = new IosDialerService();
