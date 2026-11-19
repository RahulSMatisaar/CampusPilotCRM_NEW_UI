import { NotificationItemData } from '../types/notification.types';

export const notificationsMockData: NotificationItemData[] = [
  {
    id: '1',
    kind: 'followUp',
    title: 'Follow-up at 11:30 AM',
    message: 'Call Aarav Patil — share MCA fee structure.',
    timeLabel: '8:05 AM',
    isRead: false,
  },
  {
    id: '2',
    kind: 'whatsapp',
    title: 'WhatsApp reply',
    message: 'Ananya Deshmukh: Can I visit on Sunday?',
    timeLabel: 'Yesterday',
    isRead: false,
  },
  {
    id: '3',
    kind: 'lead',
    title: 'New lead assigned',
    message: 'Rohit Choudhari assigned Meera Joshi to you.',
    timeLabel: 'Yesterday',
    isRead: true,
  },
];