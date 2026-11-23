import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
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
  updateForm: (patch: Partial<LeadFormState>) => void;
  /** Fields locked for this user (see utils/leadEditPermissions). */
  locks?: Record<string, boolean>;
}

export default function DocumentDetailsTab({
  form,
  dropdowns,
  updateDocuments,
  updateForm,
  locks = {},
}: Props) {
  const [modal, setModal] = useState<string | null>(null);

  /* =========================================================
     DROPDOWN OPTIONS
  ========================================================= */

  const getOptions = (providerKey: string): SelectionOption[] => {
    const provider = dropdowns?.[providerKey];
    const rawData = provider?.data ?? normalizeDropdown(provider);
    return (rawData as any[]).map((item) => ({
      id: item.id,
      label: item.name,
    }));
  };

  const documentOptions = getOptions('DocumentSubmitted');
  const admissionCategoryOptions = getOptions('AdmissionCategory');
  const admissionTypeOptions = getOptions('AdmissionType');
  const uniqueSourceOptions = getOptions('UniqueSource');

  /* =========================================================
     CURRENT VALUES
  ========================================================= */

  const selectedDocumentIds = form.submittedDocumentTypeIds ?? [];
  const preference = form.preferences?.[0] ?? ({} as LeadFormState['preferences'][0]);
  const selectedAdmissionCategoryIds = preference.admissionCategoryIds?.length
    ? preference.admissionCategoryIds
    : preference.admissionCategoryId
      ? [preference.admissionCategoryId]
      : [];
  const selectedAdmissionTypeId = form.preferences?.[0]?.admissionTypeId || 0;
  const selectedUniqueSourceId = form.leadJourney?.uniqueSourceId || 0;

  const getSelectedLabel = (options: SelectionOption[], selectedId: number) => {
    return options.find((option) => String(option.id) === String(selectedId))?.label || '';
  };

  const getSelectedDocumentsLabel = () => {
    const selected = documentOptions.filter(option =>
      selectedDocumentIds.some(id => String(id) === String(option.id)),
    );
    if (selected.length === 1) return selected[0].label;
    if (selected.length > 1) return `${selected.length} selected`;
    return '';
  };

  const getSelectedAdmissionCategoriesLabel = () => {
    const selected = admissionCategoryOptions.filter(option =>
      selectedAdmissionCategoryIds.some(id => String(id) === String(option.id)),
    );
    if (selected.length === 1) return selected[0].label;
    if (selected.length > 1) return `${selected.length} selected`;
    return '';
  };

  /* =========================================================
     MODAL OPENER
  ========================================================= */
  const openModal = (key: string, options: SelectionOption[]) => {
    if (options.length === 0) return; // Don't open empty modals
    setModal(key);
  };

  return (
    <View style={styles.container}>
      
      {/* HEADER SECTION */}
      <View style={styles.headerContainer}>
        <View style={styles.headerIcon}>
          <Text style={{ fontSize: 20 }}>📄</Text>
        </View>
        <View>
          <Text style={styles.headerTitle}>Document Details</Text>
          <Text style={styles.headerSubtitle}>
            Admission categories, documents submitted and unique source tracking
          </Text>
        </View>
      </View>

      {/* SINGLE COLUMN LAYOUT (One below another) */}
      <View style={styles.gridContainer}>
        
        {/* 1. Category of Admission */}
        {admissionCategoryOptions.length > 0 && (
          <LeadDropdown
            label="Category of Admission"
            value={getSelectedAdmissionCategoriesLabel()}
            onPress={() => openModal('admissionCategory', admissionCategoryOptions)}
          />
        )}

        {/* 2. Type of Admission */}
        {admissionTypeOptions.length > 0 && (
          <LeadDropdown
            label="Type of Admission"
            disabled={!!locks.admissionTypeId}
            value={getSelectedLabel(admissionTypeOptions, selectedAdmissionTypeId)}
            onPress={() => openModal('admissionType', admissionTypeOptions)}
          />
        )}

        {/* 3. Documents Submitted */}
        <LeadDropdown
          label="Documents Submitted"
          value={getSelectedDocumentsLabel()}
          onPress={() => openModal('document', documentOptions)}
        />

        {/* 4. Unique Source */}
        {uniqueSourceOptions.length > 0 && (
          <LeadDropdown
            label="Unique Source"
            disabled={!!locks.uniqueSourceId}
            value={getSelectedLabel(uniqueSourceOptions, selectedUniqueSourceId)}
            onPress={() => openModal('uniqueSource', uniqueSourceOptions)}
          />
        )}
      </View>

      {/* REMARKS */}
      <View style={styles.fieldContainer}>
        <Text style={styles.label}>Remarks</Text>
        <TextInput
          value={form.remarks}
          onChangeText={(v) => updateForm({ remarks: v })}
          placeholder="Remarks"
          placeholderTextColor="#A0A9AE"
          multiline
          style={styles.input}
        />
      </View>

      {/* =========================================================
          MODALS
      ========================================================= */}
      
      <SelectionModal
        visible={modal === 'admissionCategory'}
        title="Select Category of Admission"
        options={admissionCategoryOptions}
        selectionMode="multiple"
        selectedIds={selectedAdmissionCategoryIds}
        showSelectAll
        searchable
        onClose={() => setModal(null)}
        onSelect={() => {}}
        onSelectMultiple={(options) => {
          const ids = options.map(option => Number(option.id)).filter(Number.isFinite);
          updateForm({
            preferences: [{
              ...preference,
              admissionCategoryIds: ids,
              admissionCategoryId: ids[0] ?? 0,
            }],
          });
        }}
      />

      <SelectionModal
        visible={modal === 'admissionType'}
        title="Select Type of Admission"
        options={admissionTypeOptions}
        selectedId={selectedAdmissionTypeId}
        onClose={() => setModal(null)}
        onSelect={(option) => {
          updateForm({
            preferences: [{ ...form.preferences[0], admissionTypeId: Number(option.id) }],
          });
          setModal(null);
        }}
      />

      <SelectionModal
        visible={modal === 'document'}
        title="Select Document Submitted"
        options={documentOptions}
        selectionMode="multiple"
        selectedIds={selectedDocumentIds}
        showSelectAll
        searchable
        onClose={() => setModal(null)}
        onSelect={() => {}}
        onSelectMultiple={(options) => {
          updateDocuments(options.map(option => Number(option.id)).filter(Number.isFinite));
        }}
      />

      <SelectionModal
        visible={modal === 'uniqueSource'}
        title="Select Unique Source"
        options={uniqueSourceOptions}
        selectedId={selectedUniqueSourceId}
        onClose={() => setModal(null)}
        onSelect={(option) => {
          updateForm({
            leadJourney: { ...form.leadJourney, uniqueSourceId: Number(option.id) },
          });
          setModal(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 35,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#E6F8EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#172126',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  gridContainer: {
    marginBottom: 8,
    gap: 12, // Adds spacing between the vertically stacked dropdowns
  },
  fieldContainer: {
    marginTop: 10,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F5A60',
    marginBottom: 6,
  },
  input: {
    minHeight: 80,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E3E8EA',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
    color: '#172126',
    fontSize: 13,
    textAlignVertical: 'top',
  },
});
