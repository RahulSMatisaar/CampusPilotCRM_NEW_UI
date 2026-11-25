import React, { useRef, useState } from 'react';
import { View, StyleSheet, Text, TextInput } from 'react-native';

import { DropdownResponse } from '../../../api/leadApi';
import { LeadFormState } from '../types/leadForm';
import LeadDropdown from './LeadDropdown';
import SelectionModal, { SelectionOption } from './SelectionModal';
import { getAcademicProgramName, isAcademicFieldVisible } from '../utils/academicProgramFields';

interface Props {
  form: LeadFormState;
  dropdowns: DropdownResponse;
  updateAcademic: (
    patch: Partial<LeadFormState['academic']>,
  ) => void;
  showValidationErrors?: boolean;
  onAcademicFieldLayout?: (field: string, y: number) => void;
}

const getPercentError = (
  v: number | null | undefined,
): string | null => {
  if (v === null || v === undefined) return null;
  if (!Number.isFinite(v)) return 'Enter a valid number.';
  if (v < 0) return 'Cannot be negative.';
  if (v > 100) return 'Must be between 0 and 100.';
  const str = String(v);
  if (str.includes('.') && str.split('.')[1].length > 2) {
    return 'At most 2 decimal places.';
  }
  return null;
};

const getScoreError = (
  v: number | null | undefined,
): string | null => {
  if (v === null || v === undefined) return null;
  if (!Number.isFinite(v)) return 'Enter a valid number.';
  if (v < 0) return 'Cannot be negative.';
  if (v > 999) return 'Must be 999 or less.';
  return null;
};

const toOptions = (list: any[]): SelectionOption[] =>
  (list || []).map((item) => ({ id: item.id, label: item.name }));

const selectedName = (list: SelectionOption[], id: number | null | undefined): string => {
  if (!id) return '';
  const found = list.find((o) => Number(o.id) === Number(id));
  return found ? found.label : '';
};

export default function AcademicDetailsTab({
  form,
  dropdowns,
  updateAcademic,
  showValidationErrors = false,
  onAcademicFieldLayout,
}: Props) {
  const [modal, setModal] = useState<'diplomaStream' | 'entranceExam' | null>(null);
  const programName = getAcademicProgramName(form, dropdowns);
  const visible = (field: Parameters<typeof isAcademicFieldVisible>[0]) =>
    isAcademicFieldVisible(field, programName);
  const diplomaStreamOptions = toOptions(dropdowns?.DiplomaStream?.data ?? []);
  const entranceExamOptions = toOptions(dropdowns?.EntranceExam?.data ?? []);

  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const sectionOffsets = useRef<Record<string, number>>({});
  const markTouched = (key: string) =>
    setTouched((prev) => ({ ...prev, [key]: true }));

  const tenthErr = getPercentError(form.academic.tenthPercentage);
  const twelthErr = getPercentError(form.academic.twelthPercentage);
  const diplomaErr = getPercentError(form.academic.diplomaPercentage);
  const gradErr = getPercentError(form.academic.graduationPercentage);
  const entrancePctErr = getPercentError(
    form.academic.entranceExamPercentile,
  );
  const hscPcmErr = getScoreError(form.academic.hscPcmTotal);
  const hscPmsErr = getScoreError(form.academic.hscPmsTotal);
  const jeeErr = getScoreError(form.academic.jeeScore);
  const cetErr = getScoreError(form.academic.cetPcmScore);

  const show = (key: string, err: string | null) =>
    touched[key] || showValidationErrors ? err : null;

  return (
    <View style={styles.container}>
      <View style={styles.sectionTitleBar}>
        <Text style={styles.sectionTitleText}>
          Academic Performance
        </Text>
      </View>

      <Text style={styles.sectionSubtitle}>
        Enter the student's academic scores
      </Text>

      <View
        style={styles.sectionCard}
        onLayout={(event) => {
          sectionOffsets.current.performance =
            event.nativeEvent.layout.y;
        }}
      >
        {visible('tenthPercentage') && (
        <NumberField
          label="10th Percentage"
          onLayoutY={(y) =>
            onAcademicFieldLayout?.(
              'tenthPercentage',
              (sectionOffsets.current.performance ?? 0) + y,
            )
          }
          value={form.academic.tenthPercentage}
          onChange={(v) => updateAcademic({ tenthPercentage: v })}
          onBlur={() => markTouched('tenthPercentage')}
          error={show('tenthPercentage', tenthErr)}
          mode="percent"
        />
        )}
        {visible('twelthPercentage') && (
        <NumberField
          label="HSC Percentage"
          onLayoutY={(y) =>
            onAcademicFieldLayout?.(
              'twelthPercentage',
              (sectionOffsets.current.performance ?? 0) + y,
            )
          }
          value={form.academic.twelthPercentage}
          onChange={(v) => updateAcademic({ twelthPercentage: v })}
          onBlur={() => markTouched('twelthPercentage')}
          error={show('twelthPercentage', twelthErr)}
          mode="percent"
        />
        )}
        {visible('diplomaPercentage') && (
        <NumberField
          label="Diploma Percentage"
          onLayoutY={(y) =>
            onAcademicFieldLayout?.(
              'diplomaPercentage',
              (sectionOffsets.current.performance ?? 0) + y,
            )
          }
          value={form.academic.diplomaPercentage}
          onChange={(v) => updateAcademic({ diplomaPercentage: v })}
          onBlur={() => markTouched('diplomaPercentage')}
          error={show('diplomaPercentage', diplomaErr)}
          mode="percent"
        />
        )}
        {visible('graduationPercentage') && (
        <NumberField
          label="Graduation Percentage"
          onLayoutY={(y) =>
            onAcademicFieldLayout?.(
              'graduationPercentage',
              (sectionOffsets.current.performance ?? 0) + y,
            )
          }
          value={form.academic.graduationPercentage}
          onChange={(v) => updateAcademic({ graduationPercentage: v })}
          onBlur={() => markTouched('graduationPercentage')}
          error={show('graduationPercentage', gradErr)}
          mode="percent"
        />
        )}
        {visible('hscPcmTotal') && (
        <NumberField
          label="HSC PCM Total"
          onLayoutY={(y) =>
            onAcademicFieldLayout?.(
              'hscPcmTotal',
              (sectionOffsets.current.performance ?? 0) + y,
            )
          }
          value={form.academic.hscPcmTotal}
          onChange={(v) => updateAcademic({ hscPcmTotal: v })}
          onBlur={() => markTouched('hscPcmTotal')}
          error={show('hscPcmTotal', hscPcmErr)}
          mode="score"
        />
        )}
        {visible('hscPmsTotal') && (
        <NumberField
          label="HSC PMS Total"
          onLayoutY={(y) =>
            onAcademicFieldLayout?.(
              'hscPmsTotal',
              (sectionOffsets.current.performance ?? 0) + y,
            )
          }
          value={form.academic.hscPmsTotal}
          onChange={(v) => updateAcademic({ hscPmsTotal: v })}
          onBlur={() => markTouched('hscPmsTotal')}
          error={show('hscPmsTotal', hscPmsErr)}
          mode="score"
        />
        )}
        {visible('jeeScore') && (
        <NumberField
          label="JEE Score"
          onLayoutY={(y) =>
            onAcademicFieldLayout?.(
              'jeeScore',
              (sectionOffsets.current.performance ?? 0) + y,
            )
          }
          value={form.academic.jeeScore}
          onChange={(v) => updateAcademic({ jeeScore: v })}
          onBlur={() => markTouched('jeeScore')}
          error={show('jeeScore', jeeErr)}
          mode="score"
        />
        )}
        {visible('cetPcmScore') && (
        <NumberField
          label="CET PCM Score"
          onLayoutY={(y) =>
            onAcademicFieldLayout?.(
              'cetPcmScore',
              (sectionOffsets.current.performance ?? 0) + y,
            )
          }
          value={form.academic.cetPcmScore}
          onChange={(v) => updateAcademic({ cetPcmScore: v })}
          onBlur={() => markTouched('cetPcmScore')}
          error={show('cetPcmScore', cetErr)}
          mode="score"
        />
        )}
      </View>

      <View style={styles.sectionTitleBar}>
        <Text style={styles.sectionTitleText}>
          Entrance Details
        </Text>
      </View>

      <Text style={styles.sectionSubtitle}>
        Entrance examination information
      </Text>

      <View
        style={styles.sectionCard}
        onLayout={(event) => {
          sectionOffsets.current.entrance = event.nativeEvent.layout.y;
        }}
      >
        {visible('entranceExamPercentile') && (
        <NumberField
          label="Entrance Exam Percentile"
          onLayoutY={(y) =>
            onAcademicFieldLayout?.(
              'entranceExamPercentile',
              (sectionOffsets.current.entrance ?? 0) + y,
            )
          }
          value={form.academic.entranceExamPercentile}
          onChange={(v) => updateAcademic({ entranceExamPercentile: v })}
          onBlur={() => markTouched('entranceExamPercentile')}
          error={show('entranceExamPercentile', entrancePctErr)}
          mode="percent"
        />
        )}
      </View>

      <View style={styles.sectionTitleBar}>
        <Text style={styles.sectionTitleText}>
          Previous Education
        </Text>
      </View>

      <Text style={styles.sectionSubtitle}>
        Previous institute and additional comments
      </Text>

      <View style={styles.sectionCard}>
        {visible('diplomaStreamId') && (
        <LeadDropdown
          label="Diploma Stream"
          value={selectedName(diplomaStreamOptions, form.academic.diplomaStreamId)}
          onPress={() => setModal('diplomaStream')}
        />
        )}
        {visible('entranceExamId') && (
        <LeadDropdown
          label="Entrance Exam"
          value={selectedName(entranceExamOptions, form.academic.entranceExamId)}
          onPress={() => setModal('entranceExam')}
        />
        )}
        {visible('lastInstitute') && (
        <TextField
          label="Last School/College Attended"
          value={form.academic.lastInstitute}
          onChange={(v) => updateAcademic({ lastInstitute: v })}
        />
        )}
      </View>

      <SelectionModal
        visible={modal === 'diplomaStream'}
        title="Select Diploma Stream"
        options={diplomaStreamOptions}
        selectedId={form.academic.diplomaStreamId || 0}
        onClose={() => setModal(null)}
        onSelect={(option) => {
          updateAcademic({ diplomaStreamId: Number(option.id) });
          setModal(null);
        }}
      />

      <SelectionModal
        visible={modal === 'entranceExam'}
        title="Select Entrance Exam"
        options={entranceExamOptions}
        selectedId={form.academic.entranceExamId || 0}
        onClose={() => setModal(null)}
        onSelect={(option) => {
          updateAcademic({ entranceExamId: Number(option.id) });
          setModal(null);
        }}
      />
    </View>
  );
}

interface NumberFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number) => void;
  onBlur?: () => void;
  error?: string | null;
  mode?: 'percent' | 'score';
  onLayoutY?: (y: number) => void;
}

function NumberField({
  label,
  value,
  onChange,
  onBlur,
  error,
  mode = 'score',
  onLayoutY,
}: NumberFieldProps) {
  const [localText, setLocalText] = React.useState<string>(
    value === 0 || value === null || value === undefined
      ? ''
      : String(value),
  );

  React.useEffect(() => {
    const parentStr =
      value === 0 || value === null || value === undefined
        ? ''
        : String(value);

    const localParsed = localText === '' ? 0 : Number(localText);

    if (
      (Number.isFinite(localParsed) ? localParsed : 0) !==
      (value ?? 0)
    ) {
      setLocalText(parentStr);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const sanitize = (raw: string): string => {
    let s = raw.replace(/[^0-9.]/g, '');

    if (mode === 'score') {
      return s.replace(/\./g, '').slice(0, 3);
    }

    const parts = s.split('.');
    if (parts.length > 2) {
      s = parts[0] + '.' + parts.slice(1).join('');
    }

    const [intPart, decPart] = s.split('.');
    const cappedInt = (intPart || '').slice(0, 3);
    const cappedDec =
      decPart !== undefined ? decPart.slice(0, 2) : undefined;

    return cappedDec !== undefined
      ? `${cappedInt}.${cappedDec}`
      : cappedInt;
  };

  const handleChange = (text: string) => {
    const cleaned = sanitize(text);
    setLocalText(cleaned);

    if (cleaned === '' || cleaned === '.') {
      onChange(0);
      return;
    }
    if (cleaned.endsWith('.')) return;

    const parsed = Number(cleaned);
    onChange(Number.isFinite(parsed) ? parsed : 0);
  };

  const handleBlur = () => {
    if (localText.endsWith('.')) {
      const trimmed = localText.slice(0, -1);
      setLocalText(trimmed);
      const parsed = trimmed === '' ? 0 : Number(trimmed);
      onChange(Number.isFinite(parsed) ? parsed : 0);
    }
    if (onBlur) onBlur();
  };

  return (
    <TextField
      label={label}
      value={localText}
      onChange={handleChange}
      onBlur={handleBlur}
      error={error}
      onLayoutY={onLayoutY}
      keyboardType="decimal-pad"
    />
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  multiline?: boolean;
  keyboardType?:
    | 'default'
    | 'decimal-pad'
    | 'numeric'
    | 'email-address'
    | 'phone-pad';
  error?: string | null;
  onLayoutY?: (y: number) => void;
}

function TextField({
  label,
  value,
  onChange,
  onBlur,
  multiline = false,
  keyboardType = 'default',
  error,
  onLayoutY,
}: TextFieldProps) {
  const hasError = Boolean(error);

  return (
    <View
      style={styles.field}
      onLayout={(event) => onLayoutY?.(event.nativeEvent.layout.y)}
    >
      <Text style={styles.label}>{label}</Text>

      <View
        style={[
          styles.inputWrapper,
          multiline && styles.multilineWrapper,
          hasError && styles.inputWrapperError,
        ]}
      >
        <TextInput
          value={value}
          onChangeText={onChange}
          onBlur={onBlur}
          placeholder={`Enter ${label.toLowerCase()}`}
          placeholderTextColor="#A5AAB7"
          keyboardType={keyboardType}
          multiline={multiline}
          style={[styles.input, multiline && styles.multiline]}
        />

        {!multiline && !hasError && (
          <View style={styles.inputAccent}>
            <View style={styles.inputAccentDot} />
          </View>
        )}
      </View>

      {hasError && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 35,
  },
  sectionTitleBar: {
    marginTop: 14,
    paddingLeft: 11,
    borderLeftWidth: 3,
    borderLeftColor: '#596AF0',
  },
  sectionTitleText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#172126',
  },
  sectionSubtitle: {
    marginTop: 4,
    marginBottom: 14,
    fontSize: 10,
    color: '#858A98',
    paddingLeft: 14,
  },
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
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.035,
    shadowRadius: 9,
    elevation: 1,
  },
  field: { marginBottom: 14 },
  label: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#4F5668',
    marginBottom: 7,
    marginLeft: 2,
  },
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
  inputWrapperError: {
    borderColor: '#E05252',
    backgroundColor: '#FFF7F7',
  },
  multilineWrapper: { minHeight: 105 },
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
  errorText: {
    marginTop: 5,
    fontSize: 10.5,
    color: '#E05252',
    fontWeight: '600',
  },
});
