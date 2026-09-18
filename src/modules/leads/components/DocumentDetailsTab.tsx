import React, { useState } from 'react';

import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import LeadDropdown from './LeadDropdown';

import SelectionModal, {
  SelectionOption,
} from './SelectionModal';

import {
  DropdownResponse,
  normalizeDropdown,
} from '../../../api/leadApi';

import { LeadFormState } from '../types/leadForm';

interface Props {
  form: LeadFormState;
  dropdowns: DropdownResponse;
  updateDocuments: (ids: number[]) => void;
}

export default function DocumentDetailsTab({
  form,
  dropdowns,
  updateDocuments,
}: Props) {
  const [modal, setModal] =
    useState<string | null>(null);

  const provider =
    dropdowns?.['DocumentSubmitted'];

  const rawData =
    provider?.data ??
    normalizeDropdown(provider);

  const options: SelectionOption[] =
    (rawData as any[]).map(
      (item) => ({
        id: item.id,
        label: item.name,
      }),
    );

  const selectedId =
    form.submittedDocumentTypeIds?.[0] || 0;

  const selectedLabel =
    options.find(
      (o) =>
        String(o.id) ===
        String(selectedId),
    )?.label || '';

  return (
    <View style={styles.container}>

      <Text style={styles.sectionTitle}>
        Submitted Document
      </Text>

      <LeadDropdown
        label="Document Submitted"
        value={selectedLabel}
        onPress={() =>
          setModal('document')
        }
      />

      <SelectionModal
        visible={
          modal === 'document'
        }
        title="Select Document Submitted"
        options={options}
        selectedId={selectedId}
        onClose={() =>
          setModal(null)
        }
        onSelect={(option) => {
          updateDocuments([
            Number(option.id),
          ]);

          setModal(null);
        }}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 35,
  },

  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#172126',
    marginTop: 14,
    marginBottom: 15,
    paddingLeft: 11,
    borderLeftWidth: 3,
    borderLeftColor: '#128C7E',
  },
});