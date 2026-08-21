import type { CallActionDefinition } from '../types/calling.types';

export const IN_CALL_ACTIONS: CallActionDefinition[] = [
  {
    key: 'mute',
    label: 'Mute',
    icon: 'mic-off',
    isToggle: true,
  },
  {
    key: 'hold',
    label: 'Hold',
    icon: 'pause',
    isToggle: true,
  },
  {
    key: 'speaker',
    label: 'Speaker',
    icon: 'volume-up',
    isToggle: true,
  },
  {
    key: 'keypad',
    label: 'Keypad',
    icon: 'dialpad',
  },
];

export const HANGUP_ACTION: CallActionDefinition = {
  key: 'hangup',
  label: 'Hang Up',
  icon: 'call-end',
};

export const ANSWER_ACTION: CallActionDefinition = {
  key: 'answer',
  label: 'Answer',
  icon: 'call',
};