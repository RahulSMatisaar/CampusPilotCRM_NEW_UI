import React, { useRef, useState } from 'react';
import { Platform, View, StyleSheet, Text, TextInput } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import { DropdownResponse } from '../../../api/leadApi';
import { LeadFormState } from '../types/leadForm';
import LeadDropdown from './LeadDropdown';
import SelectionModal, { SelectionOption } from './SelectionModal';
import { getAcademicProgramName, isAcademicFieldVisible } from '../utils/academicProgramFields';

interface Props {
  form: LeadFormState;
  dropdowns: DropdownResponse;
  updateAcademic: (patch: Partial<LeadFormState['academic']>) => void;
  showValidationErrors?: boolean;
  onAcademicFieldLayout?: (field: string, y: number) => void;
  onInputFocus?: (target: TextInput | null, extraBottom?: number) => void;
  /** Fields locked for this user (see utils/leadEditPermissions). */
  locks?: Record<string, boolean>;
}

const getPercentError = (v: number | null | undefined): string | null => {
  if (v === null || v === undefined) return null;
  if (!Number.isFinite(v)) return 'Enter a valid number.';
  if (v < 0) return 'Cannot be negative.';
  if (v > 100) return 'Percentage must be between 0% and 100%.';
  const str = String(v);
  if (str.includes('.') && str.split('.')[1].length > 2) {
    return 'At most 2 decimal places.';
  }
  return null;
};

const getScoreError = (v: number | null | undefined): string | null => {
  if (v === null || v === undefined) return null;
  if (!Number.isFinite(v)) return 'Enter a valid number.';
  if (v < 0) return 'Cannot be negative.';
  if (v > 999) return 'Must be 999 or less.';
  return null;
};

const JEE_ATTEMPT_OPTIONS: SelectionOption[] = [
  { id: '', label: 'Select Status' },
  { id: 'Attempted', label: 'Attempted' },
  { id: 'Not Attempted', label: 'Not Attempted' },
];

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
  onInputFocus,
  locks = {},
}: Props) {
  const [modal, setModal] = useState<'diplomaStream' | 'entranceExam' | 'jeeAttemptStatus' | null>(null);
  const programName = getAcademicProgramName(form, dropdowns);
  const hasProgramSelected = Boolean(form.preferences?.[0]?.programIds?.[0]);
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
  const entrancePctErr = getPercentError(form.academic.entranceExamPercentile);
  const hscPcmErr = getScoreError(form.academic.hscPcmTotal);
  const hscPmsErr = getScoreError(form.academic.hscPmsTotal);
  const jeeErr = getScoreError(form.academic.jeeScore);
  const cetErr = getScoreError(form.academic.cetPcmScore);

  const show = (key: string, err: string | null) =>
    touched[key] || showValidationErrors ? err : null;

  const hasPerformanceFields =
    visible('tenthPercentage') ||
    visible('twelthPercentage') ||
    visible('diplomaPercentage') ||
    visible('graduationPercentage') ||
    visible('hscPcmTotal') ||
    visible('hscPmsTotal') ||
    visible('jeeScore') ||
    visible('cetPcmScore');

  const hasEntranceFields = visible('entranceExamPercentile');
  const hasPrevEduFields =
    visible('diplomaStreamId') || visible('entranceExamId') || visible('lastInstitute');

  return (
    <View style={styles.container}>
      {!programName && !hasProgramSelected ? (
        <View style={styles.amberBanner}>
          <MaterialIcons name="info-outline" size={16} color="#B45309" />
          <Text
            style={styles.amberBannerText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Please select a <Text style={styles.boldText}>Program</Text> in Step 1 (Student Details) to display only the relevant academic score fields.
          </Text>
        </View>
      ) : programName ? (
        <View style={styles.blueBanner}>
          <View style={styles.blueDot} />
          <Text
            style={styles.blueBannerText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Showing academic fields applicable for: <Text style={styles.boldText}>{programName}</Text>
          </Text>
        </View>
      ) : null}

      {hasPerformanceFields && (
        <>
          <View style={styles.sectionTitleBar}>
            <Text
              style={styles.sectionTitleText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Academic Performance
            </Text>
          </View>
          <Text
            style={styles.sectionSubtitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Enter the student's academic scores
          </Text>

          <View
            style={styles.sectionCard}
            onLayout={(event) => {
              sectionOffsets.current.performance = event.nativeEvent.layout.y;
            }}
          >
            {visible('tenthPercentage') && (
              <NumberField
                label="SSC Percentage"
                onLayoutY={(y) =>
                  onAcademicFieldLayout?.('tenthPercentage', (sectionOffsets.current.performance ?? 0) + y)
                }
                onInputFocus={onInputFocus}
                value={form.academic.tenthPercentage}
                onChange={(v) => updateAcademic({ tenthPercentage: v })}
                locked={Boolean(locks.tenthPercentage)}
                onBlur={() => markTouched('tenthPercentage')}
                error={show('tenthPercentage', tenthErr)}
                mode="percent"
              />
            )}
            {visible('twelthPercentage') && (
              <NumberField
                label="HSC Percentage"
                onLayoutY={(y) =>
                  onAcademicFieldLayout?.('twelthPercentage', (sectionOffsets.current.performance ?? 0) + y)
                }
                onInputFocus={onInputFocus}
                value={form.academic.twelthPercentage}
                onChange={(v) => updateAcademic({ twelthPercentage: v })}
                locked={Boolean(locks.twelthPercentage)}
                onBlur={() => markTouched('twelthPercentage')}
                error={show('twelthPercentage', twelthErr)}
                mode="percent"
              />
            )}
            {visible('diplomaPercentage') && (
              <NumberField
                label="Diploma Percentage"
                onLayoutY={(y) =>
                  onAcademicFieldLayout?.('diplomaPercentage', (sectionOffsets.current.performance ?? 0) + y)
                }
                onInputFocus={onInputFocus}
                value={form.academic.diplomaPercentage}
                onChange={(v) => updateAcademic({ diplomaPercentage: v })}
                locked={Boolean(locks.diplomaPercentage)}
                onBlur={() => markTouched('diplomaPercentage')}
                error={show('diplomaPercentage', diplomaErr)}
                mode="percent"
              />
            )}
            {visible('graduationPercentage') && (
              <NumberField
                label="Graduation Percentage"
                onLayoutY={(y) =>
                  onAcademicFieldLayout?.('graduationPercentage', (sectionOffsets.current.performance ?? 0) + y)
                }
                onInputFocus={onInputFocus}
                value={form.academic.graduationPercentage}
                onChange={(v) => updateAcademic({ graduationPercentage: v })}
                locked={Boolean(locks.graduationPercentage)}
                onBlur={() => markTouched('graduationPercentage')}
                error={show('graduationPercentage', gradErr)}
                mode="percent"
              />
            )}
            {visible('hscPcmTotal') && (
              <NumberField
                label="HSC PCM Total"
                onLayoutY={(y) =>
                  onAcademicFieldLayout?.('hscPcmTotal', (sectionOffsets.current.performance ?? 0) + y)
                }
                onInputFocus={onInputFocus}
                value={form.academic.hscPcmTotal}
                onChange={(v) => updateAcademic({ hscPcmTotal: v })}
                locked={Boolean(locks.hscPcmTotal)}
                onBlur={() => markTouched('hscPcmTotal')}
                error={show('hscPcmTotal', hscPcmErr)}
                mode="score"
              />
            )}
            {visible('hscPmsTotal') && (
              <NumberField
                label="HSC PCB Total"
                onLayoutY={(y) =>
                  onAcademicFieldLayout?.('hscPmsTotal', (sectionOffsets.current.performance ?? 0) + y)
                }
                onInputFocus={onInputFocus}
                value={form.academic.hscPmsTotal}
                onChange={(v) => updateAcademic({ hscPmsTotal: v })}
                locked={Boolean(locks.hscPmsTotal)}
                onBlur={() => markTouched('hscPmsTotal')}
                error={show('hscPmsTotal', hscPmsErr)}
                mode="score"
              />
            )}
            {visible('jeeScore') && (
              <>
                <LeadDropdown
                  label="JEE Attempt Status"
                  disabled={Boolean(locks.jeeAttemptStatus)}
                  placeholder="Select Status"
                  value={form.academic.jeeAttemptStatus || ''}
                  onPress={() => setModal('jeeAttemptStatus')}
                />
                {form.academic.jeeAttemptStatus === 'Attempted' && (
                  <NumberField
                    label="JEE Total Score"
                    onLayoutY={(y) =>
                      onAcademicFieldLayout?.('jeeScore', (sectionOffsets.current.performance ?? 0) + y)
                    }
                    onInputFocus={onInputFocus}
                    value={form.academic.jeeScore}
                    onChange={(v) => updateAcademic({ jeeScore: v })}
                locked={Boolean(locks.jeeScore)}
                    onBlur={() => markTouched('jeeScore')}
                    error={show('jeeScore', jeeErr)}
                    mode="score"
                  />
                )}
              </>
            )}
            {visible('cetPcmScore') && (
              <NumberField
                label="CETPCM Total Marks"
                onLayoutY={(y) =>
                  onAcademicFieldLayout?.('cetPcmScore', (sectionOffsets.current.performance ?? 0) + y)
                }
                onInputFocus={onInputFocus}
                value={form.academic.cetPcmScore}
                onChange={(v) => updateAcademic({ cetPcmScore: v })}
                locked={Boolean(locks.cetPcmScore)}
                onBlur={() => markTouched('cetPcmScore')}
                error={show('cetPcmScore', cetErr)}
                mode="score"
              />
            )}
          </View>
        </>
      )}

      {hasEntranceFields && (
        <>
          <View style={styles.sectionTitleBar}>
            <Text
              style={styles.sectionTitleText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Entrance Details
            </Text>
          </View>
          <Text
            style={styles.sectionSubtitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Entrance examination information
          </Text>

          <View
            style={styles.sectionCard}
            onLayout={(event) => {
              sectionOffsets.current.entrance = event.nativeEvent.layout.y;
            }}
          >
            <NumberField
              label="Entrance Exam Percentile"
              onLayoutY={(y) =>
                onAcademicFieldLayout?.('entranceExamPercentile', (sectionOffsets.current.entrance ?? 0) + y)
              }
              onInputFocus={onInputFocus}
              value={form.academic.entranceExamPercentile}
              onChange={(v) => updateAcademic({ entranceExamPercentile: v })}
                locked={Boolean(locks.entranceExamPercentile)}
              onBlur={() => markTouched('entranceExamPercentile')}
              error={show('entranceExamPercentile', entrancePctErr)}
              mode="percent"
            />
          </View>
        </>
      )}

      {hasPrevEduFields && (
        <>
          <View style={styles.sectionTitleBar}>
            <Text
              style={styles.sectionTitleText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Previous Education
            </Text>
          </View>
          <Text
            style={styles.sectionSubtitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Previous institute and stream details
          </Text>

          <View style={styles.sectionCard}>
            {visible('diplomaStreamId') && (
              <LeadDropdown
                label="Diploma Stream"
                disabled={Boolean(locks.diplomaStreamId)}
                placeholder="Select Diploma Stream"
                value={selectedName(diplomaStreamOptions, form.academic.diplomaStreamId)}
                onPress={() => setModal('diplomaStream')}
              />
            )}
            {visible('entranceExamId') && (
              <LeadDropdown
                label="Entrance Exam"
                disabled={Boolean(locks.entranceExamId)}
                placeholder="Select Entrance Exam"
                value={selectedName(entranceExamOptions, form.academic.entranceExamId)}
                onPress={() => setModal('entranceExam')}
              />
            )}
            {visible('lastInstitute') && (
              <TextField
                label="Last School/College attended"
                locked={Boolean(locks.lastInstitute)}
                value={form.academic.lastInstitute}
                onChange={(v) => updateAcademic({ lastInstitute: v })}
                autoCapitalize={Platform.OS === 'ios' ? 'words' : undefined}
                onInputFocus={onInputFocus}
              />
            )}
          </View>
        </>
      )}

      <SelectionModal
        visible={modal === 'jeeAttemptStatus'}
        title="JEE Attempt Status"
        options={JEE_ATTEMPT_OPTIONS}
        selectedId={form.academic.jeeAttemptStatus || ''}
        onClose={() => setModal(null)}
        onSelect={(option) => {
          const status = String(option.id);
          updateAcademic({
            jeeAttemptStatus: status,
            ...(status !== 'Attempted' ? { jeeScore: null } : {}),
          });
          setModal(null);
        }}
      />

      <SelectionModal
        visible={modal === 'diplomaStream'}
        title="Select Diploma Stream"
        options={diplomaStreamOptions}
        selectedId={form.academic.diplomaStreamId || 0}
        allowClear
        onClear={() => updateAcademic({ diplomaStreamId: null })}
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
        allowClear
        onClear={() => updateAcademic({ entranceExamId: null })}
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
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  onBlur?: () => void;
  error?: string | null;
  mode?: 'percent' | 'score';
  onLayoutY?: (y: number) => void;
  onInputFocus?: (target: TextInput | null, extraBottom?: number) => void;
  locked?: boolean;
}

function NumberField({
  label,
  value,
  onChange,
  onBlur,
  error,
  mode = 'score',
  onLayoutY,
  onInputFocus,
  locked = false,
}: NumberFieldProps) {
  const [localText, setLocalText] = React.useState<string>(
    value === null || value === undefined ? '' : String(value),
  );

  React.useEffect(() => {
    const parentStr = value === null || value === undefined ? '' : String(value);
    const localNum = localText === '' || localText === '.' ? null : Number(localText);
    if ((localNum ?? null) !== (value ?? null)) {
      setLocalText(parentStr);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const handleChange = (text: string) => {
    if (text === '') {
      setLocalText('');
      onChange(null);
      return;
    }

    if (mode === 'score') {
      const digits = text.replace(/\D/g, '').slice(0, 3);
      setLocalText(digits);
      if (digits === '') {
        onChange(null);
      } else {
        const parsed = Number(digits);
        onChange(Number.isFinite(parsed) ? parsed : null);
      }
      return;
    }

    // Percentage mode: exact web AcademicDetailsTab handlePercentageChange
    const sanitized = text.replace(/[^0-9.]/g, '');
    if ((sanitized.match(/\./g) || []).length > 1) return;

    let cleanValue = sanitized;
    if (cleanValue === '.') {
      cleanValue = '0.';
    }

    const isValid100 = /^100(\.0{0,2})?$/.test(cleanValue);
    const isValidUnder100 = /^\d{0,2}(\.\d{0,2})?$/.test(cleanValue);
    if (!isValid100 && !isValidUnder100) {
      return;
    }

    setLocalText(cleanValue);
    if (cleanValue === '' || cleanValue === '.') {
      onChange(null);
      return;
    }
    if (cleanValue.endsWith('.')) return;

    const parsed = Number(cleanValue);
    onChange(Number.isFinite(parsed) ? parsed : null);
  };

  const handleBlur = () => {
    if (localText.endsWith('.')) {
      const trimmed = localText.slice(0, -1);
      setLocalText(trimmed);
      const parsed = trimmed === '' ? null : Number(trimmed);
      onChange(parsed !== null && Number.isFinite(parsed) ? parsed : null);
    }
    onBlur?.();
  };

  return (
    <TextField
      label={label}
      value={localText}
      onChange={handleChange}
      onBlur={handleBlur}
      error={error}
      onLayoutY={onLayoutY}
      onInputFocus={onInputFocus}
      keyboardType={mode === 'score' ? 'numeric' : 'decimal-pad'}
      maxLength={mode === 'score' ? 3 : undefined}
      suffix={mode === 'percent' ? '%' : undefined}
      locked={locked}
    />
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  multiline?: boolean;
  keyboardType?: 'default' | 'decimal-pad' | 'numeric' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  suffix?: string;
  error?: string | null;
  onLayoutY?: (y: number) => void;
  onInputFocus?: (target: TextInput | null, extraBottom?: number) => void;
  locked?: boolean;
}

function TextField({
  label,
  value,
  onChange,
  onBlur,
  multiline = false,
  keyboardType = 'default',
  autoCapitalize,
  maxLength,
  suffix,
  error,
  onLayoutY,
  onInputFocus,
  locked = false,
}: TextFieldProps) {
  const inputRef = useRef<TextInput | null>(null);
  const hasError = Boolean(error);

  return (
    <View
      style={styles.field}
      onLayout={(event) => onLayoutY?.(event.nativeEvent.layout.y)}
    >
      <Text
        style={styles.label}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {label}
      </Text>

      <View
        style={[
          styles.inputWrapper,
          multiline && styles.multilineWrapper,
          hasError && styles.inputWrapperError,
          locked && styles.inputWrapperLocked,
        ]}
      >
        <TextInput
          ref={Platform.OS === 'ios' ? inputRef : undefined}
          value={value}
          onChangeText={onChange}
          onFocus={
            Platform.OS === 'ios'
              ? () => onInputFocus?.(inputRef.current, 24)
              : undefined
          }
          onBlur={onBlur}
          placeholder={label}
          placeholderTextColor="#A5AAB7"
          keyboardType={keyboardType}
          autoCapitalize={Platform.OS === 'ios' ? autoCapitalize : undefined}
          autoCorrect={Platform.OS === 'ios' && keyboardType !== 'default' ? false : undefined}
          spellCheck={Platform.OS === 'ios' && keyboardType !== 'default' ? false : undefined}
          clearButtonMode={
            Platform.OS === 'ios' && !multiline && !locked ? 'while-editing' : undefined
          }
          returnKeyType={Platform.OS === 'ios' && !multiline ? 'done' : undefined}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          multiline={multiline}
          maxLength={maxLength}
          editable={!locked}
          style={[styles.input, multiline && styles.multiline]}
        />

        {!multiline && suffix ? (
          <View style={styles.inputAccent}>
            <Text
              style={styles.suffixText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {suffix}
            </Text>
          </View>
        ) : !multiline && !hasError ? (
          <View style={styles.inputAccent}>
            <View style={styles.inputAccentDot} />
          </View>
        ) : null}
      </View>

      {hasError && (
        <Text
          style={styles.errorText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 35,
  },
  amberBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginTop: 10,
    marginBottom: 4,
  },
  amberBannerText: {
    flex: 1,
    fontSize: 11.5,
    color: '#92400E',
    lineHeight: 16,
  },
  blueBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    marginTop: 10,
    marginBottom: 4,
  },
  blueDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2563EB',
  },
  blueBannerText: {
    flex: 1,
    fontSize: 11.5,
    color: '#1E3A8A',
  },
  boldText: {
    fontWeight: '700',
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
  inputWrapperLocked: {
    backgroundColor: '#EEF1F3',
  },
  multilineWrapper: { minHeight: 105 },
  input: {
    minHeight: 47,
    paddingHorizontal: 13,
    paddingRight: 34,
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
    right: 12,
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
  suffixText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9CA3AF',
  },
  errorText: {
    marginTop: 5,
    fontSize: 10.5,
    color: '#E05252',
    fontWeight: '600',
  },
});
