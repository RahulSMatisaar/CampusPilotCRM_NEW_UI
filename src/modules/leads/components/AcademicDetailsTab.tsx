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
  const [modal, setModal] = useState<string | null>(null);

  /*
   * Dropdown values coming from backend
   */
  const diplomaOptions = getOptions(
    dropdowns,
    'DiplomaStream',
  );

  const entranceOptions = getOptions(
    dropdowns,
    'EntranceExam',
  );

  /*
   * Convert selected ID into display name
   */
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

  /*
   * Render a selection modal.
   *
   * modalKey = internal state key
   * title = visible modal title
   */
  const renderModal = (
    modalKey: string,
    title: string,
    options: SelectionOption[],
    selectedId: number,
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
            diplomaStreamId: Number(option.id),
          });
        }

        if (modalKey === 'entrance') {
          updateAcademic({
            entranceExamId: Number(option.id),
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
      ========================== */}

      <Text style={styles.sectionTitle}>
        Academic Performance
      </Text>

      <NumberField
        label="10th Percentage"
        value={form.academic.tenthPercentage}
        onChange={(value: number) =>
          updateAcademic({
            tenthPercentage: value,
          })
        }
      />

      <NumberField
        label="HSC Percentage"
        value={form.academic.twelthPercentage}
        onChange={(value: number) =>
          updateAcademic({
            twelthPercentage: value,
          })
        }
      />

      <NumberField
        label="Diploma Percentage"
        value={form.academic.diplomaPercentage}
        onChange={(value: number) =>
          updateAcademic({
            diplomaPercentage: value,
          })
        }
      />

      <NumberField
        label="Graduation Percentage"
        value={form.academic.graduationPercentage}
        onChange={(value: number) =>
          updateAcademic({
            graduationPercentage: value,
          })
        }
      />

      <NumberField
        label="HSC PCM Total"
        value={form.academic.hscPcmTotal}
        onChange={(value: number) =>
          updateAcademic({
            hscPcmTotal: value,
          })
        }
      />

      <NumberField
        label="HSC PMS Total"
        value={form.academic.hscPmsTotal}
        onChange={(value: number) =>
          updateAcademic({
            hscPmsTotal: value,
          })
        }
      />

      <NumberField
        label="JEE Score"
        value={form.academic.jeeScore}
        onChange={(value: number) =>
          updateAcademic({
            jeeScore: value,
          })
        }
      />

      <NumberField
        label="CET PCM Score"
        value={form.academic.cetPcmScore}
        onChange={(value: number) =>
          updateAcademic({
            cetPcmScore: value,
          })
        }
      />

      {/* =========================
          DIPLOMA STREAM
      ========================== */}

      <LeadDropdown
        label="Diploma Stream"
        value={selectedName(
          diplomaOptions,
          form.academic.diplomaStreamId,
        )}
        onPress={() => setModal('diploma')}
      />

      {/* =========================
          ENTRANCE EXAM
      ========================== */}

      <LeadDropdown
        label="Entrance Exam"
        value={selectedName(
          entranceOptions,
          form.academic.entranceExamId,
        )}
        onPress={() => setModal('entrance')}
      />

      <NumberField
        label="Entrance Exam Percentile"
        value={form.academic.entranceExamPercentile}
        onChange={(value: number) =>
          updateAcademic({
            entranceExamPercentile: value,
          })
        }
      />

      {/* =========================
          LAST INSTITUTE
      ========================== */}

      <TextField
        label="Last School/College Attended"
        value={form.academic.lastInstitute}
        onChange={(value: string) =>
          updateAcademic({
            lastInstitute: value,
          })
        }
      />

      {/* =========================
          COMMENT
      ========================== */}

      <TextField
        label="Comment"
        value={form.academic.comment}
        onChange={(value: string) =>
          updateAcademic({
            comment: value,
          })
        }
        multiline
      />

      {/* =========================
          MODALS
      ========================== */}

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
  value: number;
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
      value={value === 0 ? '' : String(value)}
      onChange={(text: string) => {
        /*
         * Empty field should become 0
         */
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

      <TextInput
        value={value}
        onChangeText={(text: string) =>
          onChange(text)
        }
        placeholder={`Enter ${label.toLowerCase()}`}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
        multiline={multiline}
        style={[
          styles.input,
          multiline && styles.multiline,
        ]}
      />
    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  container: {
    padding: 12,
    paddingBottom: 30,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginTop: 8,
    marginBottom: 14,
  },

  field: {
    marginBottom: 16,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 6,
  },

  input: {
    height: 50,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    color: '#111827',
    fontSize: 14,
  },

  multiline: {
    height: 110,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
});