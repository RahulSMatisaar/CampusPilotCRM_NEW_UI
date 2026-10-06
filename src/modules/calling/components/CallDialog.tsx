import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';

import CallHeader from './CallHeader';
import CallerInfo from './CallerInfo';
import QuickLeadForm from './QuickLeadForm';
import CallActionButtons from './CallActionButtons';
import ExistingLeadActions from './ExistingLeadActions';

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

  onEditLead: () => void;
  onViewLead: () => void;
  onActivity: () => void;
  onWhatsApp: () => void;
}

export default function CallDialog({
  call,
  lead,
  onClose,
  onLeadChange,
  onQuickSave,
  onCompleteDetails,
  onEditLead,
  onViewLead,
  onActivity,
  onWhatsApp,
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

      {lead.exists ? (
        <ExistingLeadActions
          lead={lead}
          onEdit={onEditLead}
          onDetails={onViewLead}
          onActivity={onActivity}
          onWhatsApp={onWhatsApp}
        />
      ) : (
        <>
          <QuickLeadForm
            lead={lead}
            onChange={onLeadChange}
          />

          <CallActionButtons
            onCancel={onClose}
            onQuickSave={onQuickSave}
            onCompleteDetails={onCompleteDetails}
          />
        </>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
  },
});