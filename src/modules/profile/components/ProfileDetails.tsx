import React, { useRef } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { RoleKey } from '../../../roles/types';
import type { CounselorProfile } from '../types/profile.types';

type Row = { label: string; value?: string | number | null };

interface Props {
  profile: CounselorProfile;
  role: RoleKey;
  teamSummary?: string | null;
  editing?: boolean;
  mobileDraft?: string;
  emailDraft?: string;
  onMobileChange?: (value: string) => void;
  onEmailChange?: (value: string) => void;
  onSubmitContact?: () => void;
  onInputFocus?: (target: TextInput | null, extraBottom?: number) => void;
}

const display = (value?: string | number | null) =>
  value === null || value === undefined || String(value).trim() === '' ? '—' : String(value);

const formatCapacity = (capacity?: string | number | null) => {
  if (capacity === null || capacity === undefined || String(capacity).trim() === '') return '—';
  const text = String(capacity).trim();
  return /^\d+$/.test(text) ? `${text} leads` : text;
};

export default function ProfileDetails({
  profile,
  role,
  teamSummary,
  editing = false,
  mobileDraft = '',
  emailDraft = '',
  onMobileChange,
  onEmailChange,
  onSubmitContact,
  onInputFocus,
}: Props) {
  const mobileInputRef = useRef<TextInput | null>(null);
  const emailInputRef = useRef<TextInput | null>(null);
  const isCounselor = role === 'counselor';

  const roleRows: Row[] = isCounselor
    ? [
        { label: 'Expertise', value: profile.expertise },
        { label: 'Role Type', value: profile.roleType },
        { label: 'Reporting Manager', value: profile.reportingManager },
        { label: 'Reporting Manager ID', value: profile.reportingManagerId },
        { label: 'Capacity', value: formatCapacity(profile.capacity) },
      ]
    : [
        { label: 'Expertise', value: profile.expertise },
        { label: 'Role', value: profile.roleType },
        { label: 'Reports to', value: profile.reportingManager },
        { label: 'Team', value: teamSummary ?? '—' },
      ];

  const staticSections: Array<{
    title: string;
    icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
    rows: Row[];
  }> = [
    {
      title: 'INSTITUTE & PROGRAM',
      icon: 'office-building-outline',
      rows: [
        { label: 'Institute', value: profile.institute },
        { label: 'Program', value: profile.program },
        { label: 'Course', value: profile.course },
        { label: 'Campus', value: profile.campus },
      ],
    },
    {
      title: 'LOCATION',
      icon: 'map-marker-outline',
      rows: [
        { label: 'Location', value: profile.location },
        { label: 'City', value: profile.city },
        { label: 'Taluka', value: profile.taluka },
        { label: 'District', value: profile.district },
        { label: 'Pincode', value: profile.pincode },
      ],
    },
    {
      title: 'ROLE & REPORTING',
      icon: 'badge-account-outline',
      rows: roleRows,
    },
  ];

  const personalReadOnlyRows: Row[] = [
    { label: 'Employee ID', value: profile.personCode ?? profile.employeeId },
    { label: 'First Name', value: profile.firstName },
    { label: 'Middle Name', value: profile.middleName },
    { label: 'Last Name', value: profile.lastName },
    ...(!editing
      ? [
          { label: 'Mobile', value: profile.mobileNumber },
          { label: 'Email', value: profile.emailId },
        ]
      : []),
  ];

  return (
    <>
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>PERSONAL DETAILS</Text>
          <MaterialCommunityIcons name="account-outline" size={16} color="#9AA1B1" />
        </View>

        <View style={styles.rowsWrap}>
          {personalReadOnlyRows.map((row, index) => {
            const isLast = !editing && index === personalReadOnlyRows.length - 1;
            return (
              <View key={row.label} style={[styles.row, isLast && styles.rowLast]}>
                <Text style={styles.label}>{row.label}</Text>
                <Text style={styles.value}>{display(row.value)}</Text>
              </View>
            );
          })}

          {editing ? (
            <View style={styles.editFields}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Mobile</Text>
                <TextInput
                  ref={Platform.OS === 'ios' ? mobileInputRef : undefined}
                  style={styles.input}
                  value={mobileDraft}
                  onChangeText={onMobileChange}
                  onFocus={
                    Platform.OS === 'ios'
                      ? () => onInputFocus?.(mobileInputRef.current, 32)
                      : undefined
                  }
                  keyboardType="phone-pad"
                  textContentType={Platform.OS === 'ios' ? 'telephoneNumber' : undefined}
                  autoCorrect={Platform.OS === 'ios' ? false : undefined}
                  clearButtonMode={Platform.OS === 'ios' ? 'while-editing' : undefined}
                  returnKeyType={Platform.OS === 'ios' ? 'next' : undefined}
                  blurOnSubmit={Platform.OS === 'ios' ? false : undefined}
                  onSubmitEditing={
                    Platform.OS === 'ios'
                      ? () => emailInputRef.current?.focus()
                      : undefined
                  }
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  placeholderTextColor="#9AA1B1"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Email</Text>
                <TextInput
                  ref={Platform.OS === 'ios' ? emailInputRef : undefined}
                  style={styles.input}
                  value={emailDraft}
                  onChangeText={onEmailChange}
                  onFocus={
                    Platform.OS === 'ios'
                      ? () => onInputFocus?.(emailInputRef.current, 32)
                      : undefined
                  }
                  keyboardType="email-address"
                  textContentType={Platform.OS === 'ios' ? 'emailAddress' : undefined}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={Platform.OS === 'ios' ? false : undefined}
                  clearButtonMode={Platform.OS === 'ios' ? 'while-editing' : undefined}
                  returnKeyType={Platform.OS === 'ios' ? 'done' : undefined}
                  onSubmitEditing={Platform.OS === 'ios' ? onSubmitContact : undefined}
                  placeholder="email@domain.com"
                  placeholderTextColor="#9AA1B1"
                />
              </View>

              <Text style={styles.helperText}>
                Only mobile and email can be edited. Contact your admin to change other details.
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {staticSections.map(section => (
        <View key={section.title} style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{section.title}</Text>
            <MaterialCommunityIcons name={section.icon} size={16} color="#9AA1B1" />
          </View>
          <View style={styles.rowsWrap}>
            {section.rows.map((row, index) => {
              const isLast = index === section.rows.length - 1;
              return (
                <View key={row.label} style={[styles.row, isLast && styles.rowLast]}>
                  <Text style={styles.label}>{row.label}</Text>
                  <Text style={styles.value}>{display(row.value)}</Text>
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E3E6EE',
    marginBottom: 12,
    overflow: 'hidden',
  },
  cardHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E6EE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#4B5263',
    textTransform: 'uppercase',
  },
  rowsWrap: {
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2FD',
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  label: {
    width: 112,
    fontSize: 12.5,
    color: '#6B7385',
  },
  value: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#1F2937',
  },
  editFields: {
    paddingTop: 10,
    paddingBottom: 6,
    gap: 10,
  },
  inputGroup: {
    gap: 5,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7385',
  },
  input: {
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#C9D4F5',
    borderRadius: 8,
    fontSize: 14,
    color: '#1F2937',
    backgroundColor: '#FFFFFF',
  },
  helperText: {
    fontSize: 12,
    color: '#6B7385',
    lineHeight: 17,
    paddingTop: 2,
  },
});
