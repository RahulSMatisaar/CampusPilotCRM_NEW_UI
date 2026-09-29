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

  updateForm: (patch: Partial<LeadFormState>) => void;
}

export default function DocumentDetailsTab({
  form,
  dropdowns,
  updateDocuments,
  updateForm,
}: Props) {
  const [modal, setModal] =
    useState<string | null>(null);

  /* =========================================================
     DROPDOWN OPTIONS
  ========================================================= */

  const getOptions = (
    providerKey: string,
  ): SelectionOption[] => {
    const provider =
      dropdowns?.[providerKey];

    const rawData =
      provider?.data ??
      normalizeDropdown(provider);

    return (rawData as any[]).map(
      (item) => ({
        id: item.id,
        label: item.name,
      }),
    );
  };

  const documentOptions =
    getOptions('DocumentSubmitted');

  const admissionCategoryOptions =
    getOptions('AdmissionCategory');

  const admissionTypeOptions =
    getOptions('AdmissionType');

  const uniqueSourceOptions =
    getOptions('UniqueSource');

  /* =========================================================
     CURRENT VALUES
  ========================================================= */

  const selectedDocumentId =
    form.submittedDocumentTypeIds?.[0] || 0;

  const selectedAdmissionCategoryId =
    form.preferences?.[0]?.admissionCategoryId || 0;

  const selectedAdmissionTypeId =
    form.preferences?.[0]?.admissionTypeId || 0;

  const selectedUniqueSourceId =
    form.leadJourney?.uniqueSourceId || 0;

  /* =========================================================
     LABEL HELPER
  ========================================================= */

  const getSelectedLabel = (
    options: SelectionOption[],
    selectedId: number,
  ) => {
    return (
      options.find(
        (option) =>
          String(option.id) ===
          String(selectedId),
      )?.label || ''
    );
  };

  const selectedDocumentLabel =
    getSelectedLabel(
      documentOptions,
      selectedDocumentId,
    );

  const selectedAdmissionCategoryLabel =
    getSelectedLabel(
      admissionCategoryOptions,
      selectedAdmissionCategoryId,
    );

  const selectedAdmissionTypeLabel =
    getSelectedLabel(
      admissionTypeOptions,
      selectedAdmissionTypeId,
    );

  const selectedUniqueSourceLabel =
    getSelectedLabel(
      uniqueSourceOptions,
      selectedUniqueSourceId,
    );

  /* =========================================================
     RENDER
  ========================================================= */

  return (
    <View style={styles.container}>

      <Text style={styles.sectionTitle}>
        Document Details
      </Text>

      {/* =====================================================
          ADMISSION CATEGORY
      ===================================================== */}

      <LeadDropdown
        label="Category of Admission"
        value={
          selectedAdmissionCategoryLabel
        }
        onPress={() =>
          setModal('admissionCategory')
        }
      />

      {/* =====================================================
          ADMISSION TYPE
      ===================================================== */}

      <LeadDropdown
        label="Type of Admission"
        value={
          selectedAdmissionTypeLabel
        }
        onPress={() =>
          setModal('admissionType')
        }
      />

      {/* =====================================================
          DOCUMENT SUBMITTED
      ===================================================== */}

      <LeadDropdown
        label="Document Submitted"
        value={
          selectedDocumentLabel
        }
        onPress={() =>
          setModal('document')
        }
      />

      {/* =====================================================
          UNIQUE SOURCE
      ===================================================== */}

      <LeadDropdown
        label="Unique Source"
        value={
          selectedUniqueSourceLabel
        }
        onPress={() =>
          setModal('uniqueSource')
        }
      />

      {/* =====================================================
          ADMISSION CATEGORY MODAL
      ===================================================== */}

      <SelectionModal
        visible={
          modal === 'admissionCategory'
        }
        title="Select Category of Admission"
        options={
          admissionCategoryOptions
        }
        selectedId={
          selectedAdmissionCategoryId
        }
        onClose={() =>
          setModal(null)
        }
        onSelect={(option) => {
          updateForm({
            preferences: [
              {
                ...form.preferences[0],
                admissionCategoryId:
                  Number(option.id),
              },
            ],
          });

          setModal(null);
        }}
      />

      {/* =====================================================
          ADMISSION TYPE MODAL
      ===================================================== */}

      <SelectionModal
        visible={
          modal === 'admissionType'
        }
        title="Select Type of Admission"
        options={
          admissionTypeOptions
        }
        selectedId={
          selectedAdmissionTypeId
        }
        onClose={() =>
          setModal(null)
        }
        onSelect={(option) => {
          updateForm({
            preferences: [
              {
                ...form.preferences[0],
                admissionTypeId:
                  Number(option.id),
              },
            ],
          });

          setModal(null);
        }}
      />

      {/* =====================================================
          DOCUMENT MODAL
      ===================================================== */}

      <SelectionModal
        visible={
          modal === 'document'
        }
        title="Select Document Submitted"
        options={
          documentOptions
        }
        selectedId={
          selectedDocumentId
        }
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

      {/* =====================================================
          UNIQUE SOURCE MODAL
      ===================================================== */}

      <SelectionModal
        visible={
          modal === 'uniqueSource'
        }
        title="Select Unique Source"
        options={
          uniqueSourceOptions
        }
        selectedId={
          selectedUniqueSourceId
        }
        onClose={() =>
          setModal(null)
        }
        onSelect={(option) => {
          updateForm({
            leadJourney: {
              ...form.leadJourney,
              uniqueSourceId:
                Number(option.id),
            },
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
    borderLeftColor: '#596AF0',
  },
});