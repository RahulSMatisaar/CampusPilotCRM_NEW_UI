import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

const documents = [
  'SSC Marksheet',
  'HSC Marksheet',
  'Leaving Certificate',
  'Caste Certificate',
  'Caste Validity',
  'Income Certificate',
  'Nationality Certificate',
  'Domicile Certificate',
  'Migration Certificate',
  'Gap Certificate',
  'Aadhar Card',
  'Passport Photo',
];

export default function DocumentDetailsTab() {
  return (
    <View style={styles.container}>
      {documents.map((item) => (
        <View
          key={item}
          style={styles.documentRow}
        >
          <View style={styles.checkbox} />

          <Text style={styles.documentText}>
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
  },

  documentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
  },

  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    marginRight: 12,
  },

  documentText: {
    flex: 1,
    fontSize: 14,
    color: '#111827',
  },
});