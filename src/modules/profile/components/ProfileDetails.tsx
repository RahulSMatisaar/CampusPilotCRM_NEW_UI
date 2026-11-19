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
    <View style={styles.headingRow}><View style={styles.headingAccent} /><Text style={styles.cardTitle}>{group.title}</Text></View>
    {group.rows.map(row => <View key={row.label} style={styles.row}>
      <Text style={styles.label}>{row.label}</Text><Text style={styles.value}>{display(row.value)}</Text>
    </View>)}
  </View>)}</>;
}
const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 17, paddingHorizontal: 16, paddingTop: 15, paddingBottom: 10, marginBottom: 14, borderWidth: 1, borderColor: '#DCE3F2', shadowColor: '#24366B', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.055, shadowRadius: 9, elevation: 2 },
  headingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 11, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#E9EDFA' },
  headingAccent: { width: 4, height: 18, borderRadius: 3, backgroundColor: '#596AF0', marginRight: 9 },
  cardTitle: { fontSize: 11, fontWeight: '900', color: '#3447C5', letterSpacing: 1.05, textTransform: 'uppercase' },
  row: { minHeight: 41, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#EEF1F7' },
  label: { flex: 0.85, fontSize: 11, color: '#7B879F', letterSpacing: 0.2, paddingRight: 10, fontWeight: '500' },
  value: { flex: 1.15, fontSize: 12, fontWeight: '700', color: '#26334D', marginTop: 0, textAlign: 'left', lineHeight: 18 },
});
