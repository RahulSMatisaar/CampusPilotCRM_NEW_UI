import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import { IN_CALL_ACTIONS, HANGUP_ACTION, ANSWER_ACTION } from '../constants/callActions';
import { CallInfo } from '../types/calling.types';

interface Props {
  call: CallInfo;

  onMute: () => void;
  onHold: () => void;
  onSpeaker: () => void;
  onKeypad: () => void;
  onHangup: () => void;
  onAnswer: () => void;
}

export default function InCallControls({
  call,
  onMute,
  onHold,
  onSpeaker,
  onKeypad,
  onHangup,
  onAnswer,
}: Props) {
  const isToggleActive = (key: string) => {
    if (key === 'mute') return !!call.isMuted;
    if (key === 'hold') return !!call.isOnHold;
    if (key === 'speaker') return !!call.isSpeakerOn;
    return false;
  };

  const handlePress = (key: string) => {
    if (key === 'mute') return onMute();
    if (key === 'hold') return onHold();
    if (key === 'speaker') return onSpeaker();
    if (key === 'keypad') return onKeypad();
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {IN_CALL_ACTIONS.map((action) => {
          const active = action.isToggle && isToggleActive(action.key);
          return (
            <TouchableOpacity
              key={action.key}
              style={[styles.circleButton, active && styles.circleButtonActive]}
              onPress={() => handlePress(action.key)}
            >
              <MaterialIcons
                name={action.icon}
                size={22}
                color={active ? '#FFFFFF' : '#334155'}
              />
              <Text style={[styles.circleLabel, active && styles.circleLabelActive]}>
                {action.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.primaryRow}>
        {call.callStatus === 'ringing' && call.callType === 'incoming' && (
          <TouchableOpacity style={styles.answerButton} onPress={onAnswer}>
            <MaterialIcons name={ANSWER_ACTION.icon} size={26} color="#FFFFFF" />
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.hangupButton} onPress={onHangup}>
          <MaterialIcons name={HANGUP_ACTION.icon} size={26} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
  },

  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },

  circleButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },

  circleButtonActive: {
    backgroundColor: '#2563EB',
  },

  circleLabel: {
    marginTop: 4,
    fontSize: 10,
    color: '#334155',
    fontWeight: '600',
  },

  circleLabelActive: {
    color: '#FFFFFF',
  },

  primaryRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
  },

  answerButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#22C55E',
    justifyContent: 'center',
    alignItems: 'center',
  },

  hangupButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
