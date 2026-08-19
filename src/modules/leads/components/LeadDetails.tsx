import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

export default function LeadDetails({
  lead,
}: any) {
  return (
    <View style={styles.section}>
     

      <View style={styles.row}>
        <View style={styles.item}>
          <Text style={styles.label}>
            Student Name
          </Text>
          <Text style={styles.value}>
            {lead.studentName || '--'}
          </Text>
        </View>

        <View style={styles.item}>
          <Text style={styles.label}>
            Email
          </Text>
          <Text style={styles.value}>
            {lead.email || '--'}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.item}>
          <Text style={styles.label}>
            Student Mobile
          </Text>
          <Text style={styles.value}>
            {lead.studentMobile || '--'}
          </Text>
        </View>

        <View style={styles.item}>
          <Text style={styles.label}>
            Parent Mobile
          </Text>
          <Text style={styles.value}>
            {lead.parentMobile || '--'}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.item}>
          <Text style={styles.label}>
            Lead Owner
          </Text>
          <Text style={styles.value}>
            {lead.leadJourney?.leadOwnerName || '--'}
          </Text>
        </View>

        <View style={styles.item}>
          <Text style={styles.label}>
            Channel
          </Text>
          <Text style={styles.value}>
            {lead.leadJourney?.channelName || '--'}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.item}>
          <Text style={styles.label}>
            Status
          </Text>
          <Text style={styles.value}>
            {lead.leadJourney?.leadStatusName || '--'}
          </Text>
        </View>

        <View style={styles.item}>
          <Text style={styles.label}>
            Sub Status
          </Text>
          <Text style={styles.value}>
            {lead.leadJourney?.subStatusName || '--'}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.item}>
          <Text style={styles.label}>
            Source
          </Text>
          <Text style={styles.value}>
            {lead.leadJourney?.sourceNames?.join(', ') || '--'}
          </Text>
        </View>

        <View style={styles.item}>
          <Text style={styles.label}>
            Next Follow-up
          </Text>
          <Text style={styles.value}>
            {lead.leadJourney?.nextActionAt || '--'}
          </Text>
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.item}>
          <Text style={styles.label}>
            Remarks
          </Text>
          <Text style={styles.value}>
            {lead.remarks || '--'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: '#FFFFFF',
    margin: 12,
    borderRadius: 12,
    padding: 16,
  },

  row: {
    flexDirection: 'row',
    marginTop: 18,
  },

  item: {
    flex: 1,
    paddingRight: 12,
  },

  label: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 4,
  },

  value: {
    fontSize: 15,
    color: '#111827',
    fontWeight: '500',
  },
});