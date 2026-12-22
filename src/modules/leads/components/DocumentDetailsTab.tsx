import React, { useRef, useState } from 'react';
import {
  Platform,
  View,
  Text,
  StyleSheet,
  TextInput,
} from 'react-native';

import LeadDropdown from './LeadDropdown';
import SelectionModal, { SelectionOption } from './SelectionModal';
import { DropdownResponse, normalizeDropdown } from '../../../api/leadApi';
import { LeadFormState } from '../types/leadForm';
import { meaningfulTextError } from '../utils/leadValidation';
import { showToast } from '../../../components/Toast';

interface Props {
  form: LeadFormState;
  dropdowns: DropdownResponse;
  updateDocuments: (ids: number[]) => void;
  updateForm: (patch: Partial<LeadFormState>) => void;
  showValidationErrors?: boolean;
  onInputFocus?: (target: TextInput | null, extraBottom?: number) => void;
}

export default function DocumentDetailsTab({
  form,
  dropdowns,
  updateDocuments,
  updateForm,
  showValidationErrors = false,
  onInputFocus,
}: Props) {
  const [modal, setModal] = useState<string | null>(null);
  const [remarksTouched, setRemarksTouched] = useState(false);
  const remarkInputRef = useRef<TextInput | null>(null);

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

  const selectedDocumentIds = form.submittedDocumentTypeIds ?? [];
  const preference = form.preferences?.[0] ?? ({} as LeadFormState['preferences'][0]);
  const selectedAdmissionCategoryIds = preference.admissionCategoryIds?.length
    ? preference.admissionCategoryIds
    : preference.admissionCategoryId
      ? [preference.admissionCategoryId]
      : [];
  const selectedAdmissionTypeId = form.preferences?.[0]?.admissionTypeId || 0;
  const selectedUniqueSourceId = form.leadJourney?.uniqueSourceId || 0;

  const getSelectedLabel = (options: SelectionOption[], selectedId: number) =>
    options.find((option) => String(option.id) === String(selectedId))?.label || '';

  const getSelectedDocumentsLabel = () => {
    const selected = documentOptions.filter((option) =>
      selectedDocumentIds.some((id) => String(id) === String(option.id)),
    );
    return selected.map((option) => option.label).join(', ');
  };

  const getSelectedAdmissionCategoriesLabel = () => {
    const selected = admissionCategoryOptions.filter((option) =>
      selectedAdmissionCategoryIds.some((id) => String(id) === String(option.id)),
    );
    return selected.map((option) => option.label).join(', ');
  };

  const openModal = (key: string, options: SelectionOption[]) => {
    if (options.length === 0) {
      showToast('No options available for this field.');
      return;
    }
    setModal(key);
  };

  const remarkErr = meaningfulTextError('Remark', form.remarks);
  const showRemarkErr = (remarksTouched || showValidationErrors) ? remarkErr : null;

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <View style={styles.headerIcon}>
          <Text style={{ fontSize: 20 }}>📄</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={styles.headerTitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Document Details
          </Text>
          <Text
            style={styles.headerSubtitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Admission categories, documents submitted and unique source tracking
          </Text>
        </View>
      </View>

      <View style={styles.gridContainer}>
        <LeadDropdown
          label="Category of Admission"
          placeholder="Select Category of Admission"
          value={getSelectedAdmissionCategoriesLabel()}
          onPress={() => openModal('admissionCategory', admissionCategoryOptions)}
        />

        <LeadDropdown
          label="Type of Admission"
          placeholder="Select Type of Admission"
          value={getSelectedLabel(admissionTypeOptions, selectedAdmissionTypeId)}
          onPress={() => openModal('admissionType', admissionTypeOptions)}
        />

        <LeadDropdown
          label="Documents Submitted"
          placeholder="Select Documents Submitted"
          value={getSelectedDocumentsLabel()}
          onPress={() => openModal('document', documentOptions)}
        />

        <LeadDropdown
          label="Unique Source"
          placeholder="Select Unique Source"
          value={getSelectedLabel(uniqueSourceOptions, selectedUniqueSourceId)}
          onPress={() => openModal('uniqueSource', uniqueSourceOptions)}
        />
      </View>

      <View style={styles.fieldContainer}>
        <Text
          style={styles.label}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Remark
        </Text>
        <TextInput
          ref={Platform.OS === 'ios' ? remarkInputRef : undefined}
          value={form.remarks}
          onChangeText={(v) => updateForm({ remarks: v })}
          onFocus={
            Platform.OS === 'ios'
              ? () => onInputFocus?.(remarkInputRef.current, 24)
              : undefined
          }
          onBlur={() => setRemarksTouched(true)}
          placeholder="Enter remark"
          placeholderTextColor="#A0A9AE"
          maxLength={500}
          multiline
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          style={[styles.input, showRemarkErr && styles.inputError]}
        />
        {Boolean(showRemarkErr) && (
          <Text
            style={styles.errorText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {showRemarkErr}
          </Text>
        )}
      </View>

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
          const ids = options.map((option) => Number(option.id)).filter(Number.isFinite);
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
        allowClear
        onClear={() =>
          updateForm({
            preferences: [{ ...form.preferences[0], admissionTypeId: 0 }],
          })
        }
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
        title="Select Documents Submitted"
        options={documentOptions}
        selectionMode="multiple"
        selectedIds={selectedDocumentIds}
        showSelectAll
        searchable
        onClose={() => setModal(null)}
        onSelect={() => {}}
        onSelectMultiple={(options) => {
          updateDocuments(options.map((option) => Number(option.id)).filter(Number.isFinite));
        }}
      />

      <SelectionModal
        visible={modal === 'uniqueSource'}
        title="Select Unique Source"
        options={uniqueSourceOptions}
        selectedId={selectedUniqueSourceId}
        allowClear
        onClear={() =>
          updateForm({
            leadJourney: { ...form.leadJourney, uniqueSourceId: 0 },
          })
        }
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
  },
  fieldContainer: {
    marginTop: 4,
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
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
    color: '#172126',
    fontSize: 13,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: '#E05252',
    backgroundColor: '#FFF7F7',
  },
  errorText: {
    marginTop: 5,
    fontSize: 10.5,
    color: '#E05252',
    fontWeight: '600',
  },
});
