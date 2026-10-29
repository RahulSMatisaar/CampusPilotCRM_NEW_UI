export type NotificationKind =
  | 'followUp'
  | 'whatsapp'
  | 'lead';

export type NotificationItemData = {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  timeLabel: string;
  isRead: boolean;
};