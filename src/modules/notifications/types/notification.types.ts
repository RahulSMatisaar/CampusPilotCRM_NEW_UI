export type NotificationKind =
  | 'followUp'
  | 'whatsapp'
  | 'lead'
  | 'other';

export type NotificationItemData = {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  timeLabel: string;
  isRead: boolean;
};

/** What a notification opens in the app (the API's entityType). */
export type NotificationEntityType =
  | 'lead'
  | 'followUp'
  | 'approval'
  | 'appointment'
  | 'campaign';

/** One notification from GET /notifications. */
export type NotificationInboxItem = {
  id: number;
  eventCode: string;
  module?: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  relatedEntityId?: number | null;
  entityType?: NotificationEntityType | null;
  leadId?: number | null;
};

export type NotificationInboxPage = {
  items: NotificationInboxItem[];
  total: number;
  unreadCount: number;
  page: number;
  pageSize: number;
};
