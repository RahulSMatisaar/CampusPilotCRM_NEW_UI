import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

export default function BulkUploadReportCard() {
  return (
    <View style={styles.card}>
      <View style={styles.fileRow}>
        <View style={styles.fileIcon}>
          <MaterialIcons name="insert-drive-file" size={14} color="#596AF0" />
        </View>
        <View style={styles.fileInfo}>
          <Text style={styles.title} numberOfLines={1}>walkins-august.csv</Text>
          <Text style={styles.sub}>Uploaded Aug 10, 2026</Text>
        </View>
      </View>

      <View style={styles.stats}>
        <Text style={styles.total}>Total <Text style={styles.bold}>240</Text></Text>
        <Text style={styles.ok}>OK <Text style={styles.bold}>232</Text></Text>
        <Text style={styles.failed}>Failed <Text style={styles.bold}>8</Text></Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    marginTop: 9,
    backgroundColor: '#FFFFFF',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#ECEEF4',
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  fileIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  fileInfo: {
    flex: 1,
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    color: '#303542',
  },
  sub: {
    fontSize: 9,
    color: '#999EAA',
    marginTop: 3,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 9,
  },
  total: {
    fontSize: 9.5,
    color: '#626977',
  },
  ok: {
    fontSize: 9.5,
    color: '#3D9A69',
  },
  failed: {
    fontSize: 9.5,
    color: '#D9535B',
  },
  bold: {
    fontWeight: '800',
  },
});
