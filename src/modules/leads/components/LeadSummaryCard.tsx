import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function LeadSummaryCard({
  lead,
}: any) {
  return (
   <View style={styles.card}>
  <View style={styles.topRow}>
    <View style={{ flex: 1 }}>
      <Text style={styles.name}>
        {lead.studentName}
      </Text>

      <Text style={styles.mobile}>
        {lead.studentMobile}
      </Text>

      <Text style={styles.email}>
        {lead.email}
      </Text>
    </View>

    <View style={styles.ageBadge}>
     <Text style={styles.ageText}>
  {lead.leadAgeInDays != null
    ? `${lead.leadAgeInDays} d`
    : '--'}
</Text>
    </View>
  </View>

  <View style={styles.statusRow}>
    <View style={styles.statusChip}>
      <Text style={styles.statusText}>
        {lead.leadJourney?.leadStatusName}
      </Text>
    </View>

    <View style={styles.subStatusChip}>
      <Text style={styles.subStatusText}>
        {lead.leadJourney?.subStatusName}
      </Text>
    </View>
  </View>

  <View style={styles.footer}>
    <Text style={styles.footerText}>
      👨‍💼 {lead.leadJourney?.leadOwnerName}
    </Text>

    <Text style={styles.footerText}>
      🌐 {lead.leadJourney?.sourceNames?.join(', ')}
    </Text>
  </View>
</View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    margin: 12,
    borderRadius: 12,
    padding: 16,
    elevation: 2,
  },

  name: {
    fontSize: 18,
    fontWeight: '700',
  },

  info: {
    marginTop: 4,
    color: '#6B7280',
  },

  status: {
    marginTop: 8,
    color: '#FF8A3D',
    fontWeight: '600',
  },
  topRow: {
  flexDirection: 'row',
  alignItems: 'flex-start',
},
mobile: {
  marginTop: 6,
  fontSize: 15,
  color: '#374151',
},
email: {
  marginTop: 2,
  fontSize: 14,
  color: '#6B7280',
},
ageBadge: {
  backgroundColor: '#F3F4F6',
  borderRadius: 18,
  paddingHorizontal: 12,
  paddingVertical: 6,
},
ageText: {
  fontWeight: '700',
  color: '#374151',
},
statusRow: {
  flexDirection: 'row',
  marginTop: 18,
},
statusChip: {
  backgroundColor: '#0F766E',
  paddingHorizontal: 12,
  paddingVertical: 6,
  borderRadius: 8,
},
statusText: {
  color: '#FFFFFF',
  fontWeight: '700',
},
subStatusChip: {
  marginLeft: 10,
  borderWidth: 1,
  borderColor: '#D1D5DB',
  borderRadius: 8,
  paddingHorizontal: 12,
  paddingVertical: 6,
},
subStatusText: {
  color: '#374151',
},
footer: {
  marginTop: 18,
},
footerText: {
  fontSize: 14,
  color: '#6B7280',
  marginBottom: 6,
},
});