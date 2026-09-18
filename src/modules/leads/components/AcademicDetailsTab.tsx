import React, { useState } from 'react';

import {
  View,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';

import LeadDropdown from './LeadDropdown';

import SelectionModal, {
  SelectionOption,
} from './SelectionModal';

import { DropdownResponse } from '../../../api/leadApi';

import { LeadFormState } from '../types/leadForm';

interface Props {
  form: LeadFormState;
  dropdowns: DropdownResponse;

  updateAcademic: (
    patch: Partial<LeadFormState['academic']>,
  ) => void;
}

const getOptions = (
  dropdowns: DropdownResponse,
  key: string,
): SelectionOption[] => {
  const provider = dropdowns?.[key];

  if (!provider?.success || !provider.data) {
    return [];
  }

  return provider.data.map((item) => ({
    id: item.id,
    label: item.name,
  }));
};

export default function AcademicDetailsTab({
  form,
  dropdowns,
  updateAcademic,
}: Props) {
  const [modal, setModal] =
    useState<string | null>(null);

  const diplomaOptions = getOptions(
    dropdowns,
    'DiplomaStream',
  );

  const entranceOptions = getOptions(
    dropdowns,
    'EntranceExam',
  );

  const selectedName = (
    options: SelectionOption[],
    id?: number | null,
  ): string => {
    if (!id) {
      return '';
    }

    return (
      options.find(
        (item: SelectionOption) =>
          Number(item.id) === Number(id),
      )?.label || ''
    );
  };

  const renderModal = (
    modalKey: string,
    title: string,
    options: SelectionOption[],
    selectedId: number | null,
  ) => (
    <SelectionModal
      visible={modal === modalKey}
      title={title}
      options={options}
      selectedId={selectedId}
      onClose={() => setModal(null)}
      onSelect={(option: SelectionOption) => {
        if (modalKey === 'diploma') {
          updateAcademic({
            diplomaStreamId:
              Number(option.id),
          });
        }

        if (modalKey === 'entrance') {
          updateAcademic({
            entranceExamId:
              Number(option.id),
          });
        }

        setModal(null);
      }}
    />
  );

  return (
    <View style={styles.container}>

      {/* =========================
          ACADEMIC PERFORMANCE
      ========================= */}

      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Text style={styles.sectionIconText}>
            %
          </Text>
        </View>

        <View style={styles.sectionHeaderText}>
          <Text style={styles.sectionTitle}>
            Academic Performance
          </Text>

          <Text style={styles.sectionSubtitle}>
            Enter the student's academic scores
          </Text>
        </View>
      </View>

      <View style={styles.sectionCard}>

        <NumberField
          label="10th Percentage"
          value={
            form.academic.tenthPercentage
          }
          onChange={(value: number) =>
            updateAcademic({
              tenthPercentage: value,
            })
          }
        />

        <NumberField
          label="HSC Percentage"
          value={
            form.academic.twelthPercentage
          }
          onChange={(value: number) =>
            updateAcademic({
              twelthPercentage: value,
            })
          }
        />

        <NumberField
          label="Diploma Percentage"
          value={
            form.academic.diplomaPercentage
          }
          onChange={(value: number) =>
            updateAcademic({
              diplomaPercentage: value,
            })
          }
        />

        <NumberField
          label="Graduation Percentage"
          value={
            form.academic.graduationPercentage
          }
          onChange={(value: number) =>
            updateAcademic({
              graduationPercentage: value,
            })
          }
        />

        <NumberField
          label="HSC PCM Total"
          value={
            form.academic.hscPcmTotal
          }
          onChange={(value: number) =>
            updateAcademic({
              hscPcmTotal: value,
            })
          }
        />

        <NumberField
          label="HSC PMS Total"
          value={
            form.academic.hscPmsTotal
          }
          onChange={(value: number) =>
            updateAcademic({
              hscPmsTotal: value,
            })
          }
        />

        <NumberField
          label="JEE Score"
          value={
            form.academic.jeeScore
          }
          onChange={(value: number) =>
            updateAcademic({
              jeeScore: value,
            })
          }
        />

        <NumberField
          label="CET PCM Score"
          value={
            form.academic.cetPcmScore
          }
          onChange={(value: number) =>
            updateAcademic({
              cetPcmScore: value,
            })
          }
        />

      </View>

      {/* =========================
          DIPLOMA & ENTRANCE
      ========================= */}

      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Text style={styles.sectionIconText}>
            ↑
          </Text>
        </View>

        <View style={styles.sectionHeaderText}>
          <Text style={styles.sectionTitle}>
            Entrance Details
          </Text>

          <Text style={styles.sectionSubtitle}>
            Diploma and entrance examination information
          </Text>
        </View>
      </View>

      <View style={styles.sectionCard}>

        {/* DIPLOMA STREAM */}

        <LeadDropdown
          label="Diploma Stream"
          value={selectedName(
            diplomaOptions,
            form.academic.diplomaStreamId,
          )}
          onPress={() =>
            setModal('diploma')
          }
        />

        {/* ENTRANCE EXAM */}

        <LeadDropdown
          label="Entrance Exam"
          value={selectedName(
            entranceOptions,
            form.academic.entranceExamId,
          )}
          onPress={() =>
            setModal('entrance')
          }
        />

        <NumberField
          label="Entrance Exam Percentile"
          value={
            form.academic
              .entranceExamPercentile
          }
          onChange={(value: number) =>
            updateAcademic({
              entranceExamPercentile: value,
            })
          }
        />

      </View>

      {/* =========================
          PREVIOUS EDUCATION
      ========================= */}

      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <Text style={styles.sectionIconText}>
            i
          </Text>
        </View>

        <View style={styles.sectionHeaderText}>
          <Text style={styles.sectionTitle}>
            Previous Education
          </Text>

          <Text style={styles.sectionSubtitle}>
            Previous institute and additional comments
          </Text>
        </View>
      </View>

      <View style={styles.sectionCard}>

        {/* LAST INSTITUTE */}

        <TextField
          label="Last School/College Attended"
          value={
            form.academic.lastInstitute
          }
          onChange={(value: string) =>
            updateAcademic({
              lastInstitute: value,
            })
          }
        />

        {/* COMMENT */}

        <TextField
          label="Comment"
          value={
            form.academic.comment
          }
          onChange={(value: string) =>
            updateAcademic({
              comment: value,
            })
          }
          multiline
        />

      </View>

      {/* =========================
          MODALS
      ========================= */}

      {renderModal(
        'diploma',
        'Select Diploma Stream',
        diplomaOptions,
        form.academic.diplomaStreamId,
      )}

      {renderModal(
        'entrance',
        'Select Entrance Exam',
        entranceOptions,
        form.academic.entranceExamId,
      )}

    </View>
  );
}

/* =========================================================
   NUMBER FIELD
========================================================= */

interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number) => void;
}

function NumberField({
  label,
  value,
  onChange,
}: NumberFieldProps) {
  return (
    <TextField
      label={label}
      value={
        value === 0 || value === null
          ? ''
          : String(value)
      }
      onChange={(text: string) => {

        if (text.trim() === '') {
          onChange(0);
          return;
        }

        const parsed = Number(text);

        onChange(
          Number.isFinite(parsed)
            ? parsed
            : 0,
        );
      }}
      keyboardType="decimal-pad"
    />
  );
}

/* =========================================================
   TEXT FIELD
========================================================= */

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  keyboardType?:
    | 'default'
    | 'decimal-pad'
    | 'numeric'
    | 'email-address'
    | 'phone-pad';
}

function TextField({
  label,
  value,
  onChange,
  multiline = false,
  keyboardType = 'default',
}: TextFieldProps) {
  return (
    <View style={styles.field}>

      <Text style={styles.label}>
        {label}
      </Text>

      <View
        style={[
          styles.inputWrapper,
          multiline &&
            styles.multilineWrapper,
        ]}
      >

        <TextInput
          value={value}
          onChangeText={(text: string) =>
            onChange(text)
          }
          placeholder={`Enter ${label.toLowerCase()}`}
          placeholderTextColor="#A5AAB7"
          keyboardType={keyboardType}
          multiline={multiline}
          style={[
            styles.input,
            multiline &&
              styles.multiline,
          ]}
        />

        {!multiline && (
          <View style={styles.inputAccent}>
            <View style={styles.inputAccentDot} />
          </View>
        )}

      </View>

    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({

  container: {
    paddingHorizontal: 2,
    paddingTop: 4,
    paddingBottom: 35,
  },

  /* =========================
     SECTION HEADER
  ========================= */

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 10,
    paddingHorizontal: 2,
  },

  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  sectionIconText: {
    color: '#596AF0',
    fontSize: 16,
    fontWeight: '800',
  },

  sectionHeaderText: {
    flex: 1,
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#252A3A',
  },

  sectionSubtitle: {
    marginTop: 2,
    fontSize: 9.5,
    color: '#858A98',
  },

  /* =========================
     SECTION CARD
  ========================= */

  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    paddingHorizontal: 14,
    paddingTop: 15,
    paddingBottom: 2,
    marginBottom: 7,
    borderWidth: 1,
    borderColor: '#E8EAF0',
    shadowColor: '#252A3A',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.035,
    shadowRadius: 9,
    elevation: 1,
  },

  /* =========================
     FIELD
  ========================= */

  field: {
    marginBottom: 14,
  },

  label: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#4F5668',
    marginBottom: 7,
    marginLeft: 2,
  },

  /* =========================
     INPUT
  ========================= */

  inputWrapper: {
    minHeight: 48,
    position: 'relative',
    justifyContent: 'center',
    backgroundColor: '#F8F9FC',
    borderWidth: 1,
    borderColor: '#E4E6ED',
    borderRadius: 13,
    overflow: 'hidden',
  },

  multilineWrapper: {
    minHeight: 105,
  },

  input: {
    minHeight: 47,
    paddingHorizontal: 13,
    paddingRight: 30,
    color: '#252A3A',
    fontSize: 12.5,
    fontWeight: '500',
  },

  multiline: {
    minHeight: 103,
    paddingTop: 12,
    paddingBottom: 12,
    paddingRight: 13,
    textAlignVertical: 'top',
    lineHeight: 18,
  },

  inputAccent: {
    position: 'absolute',
    right: 10,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },

  inputAccentDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#596AF0',
  },
});