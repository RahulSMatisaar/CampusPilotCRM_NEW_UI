import { OnboardingItem } from '../../../types/onboarding';

export const onboardingData: OnboardingItem[] = [
  {
    id: '1',
    title: 'Manage',
    description:
      'Keep track and manage all your activities for a day with my follow-ups',
    animation: require('../../../assets/animations/manage.json'),
  },

  {
    id: '2',
    title: 'Communicate',
    description:
      'Easily follow up with leads through automated enrollment workflow across all channels',
    animation: require('../../../assets/animations/communicate.json'),
  },

  {
    id: '3',
    title: 'Analyze',
    description:
      'A single-view dashboard for analysis of prospect leads through integrated sources and online activities',
    animation: require('../../../assets/animations/analyze.json'),
  },
];