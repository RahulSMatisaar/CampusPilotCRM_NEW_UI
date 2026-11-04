import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { CounselorProfile } from '../types/profile.types';

type Row = { label: string; value?: string | number | null };
const display = (value?: string | number | null) => value === null || value === undefined || String(value).trim() === '' ? '—' : String(value);
const groups = (profile: CounselorProfile) => [
  { title: 'Personal details', rows: [
    { label: 'Employee ID', value: profile.employeeId },
    { label: 'First name', value: profile.firstName },
    { label: 'Middle name', value: profile.middleName },
    { label: 'Last name', value: profile.lastName },
    { label: 'Mobile number', value: profile.mobileNumber },
    { label: 'Email', value: profile.emailId },
  ] },
  { title: 'Institute & program', rows: [
    { label: 'Institute', value: profile.institute },
    { label: 'Program', value: profile.program },
    { label: 'Course', value: profile.course },
    { label: 'Campus', value: profile.campus },
  ] },
  { title: 'Location', rows: [
    { label: 'Location', value: profile.location },
    { label: 'City', value: profile.city },
    { label: 'Taluka', value: profile.taluka },
    { label: 'District', value: profile.district },
    { label: 'Pincode', value: profile.pincode },
  ] },
  { title: 'Role & reporting', rows: [
    { label: 'Expertise', value: profile.expertise },
    { label: 'Role type', value: profile.roleType },
    { label: 'Reporting manager', value: profile.reportingManager },
    { label: 'Reporting manager ID', value: profile.reportingManagerId },
    { label: 'Capacity', value: profile.capacity },
  ] },
] as Array<{title: string; rows: Row[]}>;

export default function ProfileDetails({ profile }: { profile: CounselorProfile }) {
  return <>{groups(profile).map(group => <View key={group.title} style={styles.card}>
    <Text style={styles.cardTitle}>{group.title}</Text>
    {group.rows.map(row => <View key={row.label} style={styles.row}>
      <Text style={styles.label}>{row.label}</Text><Text style={styles.value}>{display(row.value)}</Text>
    </View>)}
  </View>)}</>;
}
const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#EEF0F3' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginBottom: 6, textTransform: 'capitalize' },
  row: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F3F4F6' },
  label: { fontSize: 11, color: '#7B8498' },
  value: { fontSize: 14, fontWeight: '600', color: '#1F2937', marginTop: 2 },
});
