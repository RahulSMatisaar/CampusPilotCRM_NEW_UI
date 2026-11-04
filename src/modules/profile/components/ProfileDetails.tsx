import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { CounselorProfile } from '../types/profile.types';

type Row = { label: string; value?: string | number | null };
type Group = { title: string; rows: Row[] };

const hasValue = (value?: string | number | null) =>
  value !== null && value !== undefined && String(value).trim() !== '';

export default function ProfileDetails({ profile }: { profile: CounselorProfile }) {
  const groups: Group[] = [
    {
      title: 'CONTACT',
      rows: [
        { label: 'Mobile', value: profile.mobileNumber },
        { label: 'Email', value: profile.emailId },
      ],
    },
    {
      title: 'INSTITUTE & PROGRAM',
      rows: [
        { label: 'Institute', value: profile.institute },
        { label: 'Program', value: profile.program },
        { label: 'Course', value: profile.course },
        { label: 'Campus', value: profile.campus },
      ],
    },
    {
      title: 'LOCATION',
      rows: [
        { label: 'Location', value: profile.location },
        { label: 'City', value: profile.city },
        { label: 'Taluka', value: profile.taluka },
        { label: 'District', value: profile.district },
        { label: 'State', value: profile.state },
        { label: 'Pincode', value: profile.pincode },
      ],
    },
    {
      title: 'ROLE & REPORTING',
      rows: [
        { label: 'Role', value: profile.roleType },
        { label: 'Expertise', value: profile.expertise },
        { label: 'Reporting manager', value: profile.reportingManager },
      ],
    },
  ]
    // Rows without a value are hidden, and so are groups left with no rows.
    .map(group => ({ ...group, rows: group.rows.filter(row => hasValue(row.value)) }))
    .filter(group => group.rows.length > 0);

  if (groups.length === 0) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Personal details</Text>
      {groups.map(group => (
        <View key={group.title} style={styles.group}>
          <Text style={styles.groupTitle}>{group.title}</Text>
          {group.rows.map(row => (
            <View key={row.label} style={styles.row}>
              <Text style={styles.label}>{row.label}</Text>
              <Text style={styles.value}>{String(row.value)}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#EEF0F3' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937', marginBottom: 4 },
  group: { marginTop: 12 },
  groupTitle: { fontSize: 11, fontWeight: '700', color: '#9CA3AF', letterSpacing: 0.7, marginBottom: 2 },
  row: { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#F3F4F6' },
  label: { fontSize: 11, color: '#7B8498' },
  value: { fontSize: 14, fontWeight: '600', color: '#1F2937', marginTop: 2 },
});
