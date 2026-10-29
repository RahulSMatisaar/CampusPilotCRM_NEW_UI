import { navigate } from '../../../navigation/navigationService';

type NotificationTarget = {
  entityType?: string | null;
  leadId?: number | string | null;
};

/**
 * Opens what a notification is about: its lead (lead and follow-up notifications), otherwise the Alerts tab.
 * Used for taps in the Alerts list and on push notifications ({ type: 'notification', entityType, leadId }).
 */
export const openNotificationTarget = ({ entityType, leadId }: NotificationTarget) => {
  const lead = leadId ? String(leadId) : '';
  if (lead && (entityType === 'lead' || entityType === 'followUp')) {
    navigate('LeadDetails', { leadId: lead });
    return;
  }
  navigate('Main', { screen: 'Home', params: { screen: 'Alerts' } });
};
