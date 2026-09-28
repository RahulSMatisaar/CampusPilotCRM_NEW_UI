
import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';

import CallHeader from './CallHeader';
import CallerInfo from './CallerInfo';
import QuickLeadForm from './QuickLeadForm';
import CallActionButtons from './CallActionButtons';

import {
  CallLead,
  CallInfo,
} from '../types/calling.types';

interface Props {
  call: CallInfo;
  lead: CallLead;

  onClose: () => void;

  onLeadChange: (lead: CallLead) => void;

  onQuickSave: () => void;

  onCompleteDetails: () => void;
}

export default function CallDialog({
  call,
  lead,
  onClose,
  onLeadChange,
  onQuickSave,
  onCompleteDetails,
}: Props) {
  return (
    <View style={styles.container}>

      <CallHeader
        phone={call.phone}
        name={lead.name}
        onClose={onClose}
      />

      <CallerInfo
        phone={call.phone}
        callType={call.callType}
      />

      <QuickLeadForm
        lead={lead}
        onChange={onLeadChange}
      />

      <CallActionButtons
        onCancel={onClose}
        onQuickSave={onQuickSave}
        onCompleteDetails={onCompleteDetails}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
  },
});

