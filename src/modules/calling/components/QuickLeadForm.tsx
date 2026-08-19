import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';

import LeadTextField from '../../leads/components/LeadTextField';

import {
  CallLead,
  QuickLeadFormProps,
} from '../types/calling.types';

export default function QuickLeadForm({
  lead,
  onChange,
}: QuickLeadFormProps) {
  const updateField = (
    key: keyof CallLead,
    value: string,
  ) => {
    onChange({
      ...lead,
      [key]: value,
    });
  };

  return (
    <View style={styles.container}>


      <LeadTextField
        label="Lead Name"
        value={lead.name}
        placeholder="Enter lead name"
        onChangeText={(text) =>
          updateField('name', text)
        }
      />

      <LeadTextField
        label="Email"
        value={lead.email}
        placeholder="Enter email"
        onChangeText={(text) =>
          updateField('email', text)
        }
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingVertical: 12,
     paddingBottom: 0,
  },
});