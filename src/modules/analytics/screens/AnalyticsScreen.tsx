import React from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import AnalyticsHeader from '../components/AnalyticsHeader';
import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsFilters from '../components/AnalyticsFilters';
import BulkUploadReportCard from '../components/BulkUploadReportCard';
import CounselorFilter from '../components/CounselorFilter';
import { analyticsMockData } from '../mock/analyticsMockData';

export default function AnalyticsScreen({ navigation }: any) {
  return (
    <View style={styles.container}>
      <AnalyticsHeader navigation={navigation} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AnalyticsFilters />

        <CounselorFilter />

        <View style={styles.grid}>
          <View style={styles.row}>
            <AnalyticsCard
              title={analyticsMockData[0].title}
              value={analyticsMockData[0].value}
              change="↑ 12%"
            />
            <AnalyticsCard
              title={analyticsMockData[1].title}
              value={analyticsMockData[1].value}
              change="↑ 3%"
            />
          </View>

          <View style={styles.row}>
            <AnalyticsCard
              title={analyticsMockData[2].title}
              value={analyticsMockData[2].value}
              change="↓ 18m"
            />
            <AnalyticsCard
              title={analyticsMockData[3].title}
              value={analyticsMockData[3].value}
              change="↑ 7%"
            />
          </View>
        </View>

        <Text style={styles.sectionTitle}>Bulk Upload Reports</Text>
        <BulkUploadReportCard />

        <View style={styles.reportCard}>
          <View style={styles.fileRow}>
            <View style={styles.fileIcon}>
              <Text style={styles.xlsx}>X</Text>
            </View>
            <View style={styles.fileInfo}>
              <Text style={styles.fileTitle}>expo-leads.xlsx</Text>
              <Text style={styles.fileSub}>Uploaded Aug 4, 2026</Text>
            </View>
          </View>
          <View style={styles.reportStats}>
            <Text style={styles.total}>Total <Text style={styles.bold}>512</Text></Text>
            <Text style={styles.ok}>OK <Text style={styles.bold}>498</Text></Text>
            <Text style={styles.failed}>Failed <Text style={styles.bold}>14</Text></Text>
          </View>
        </View>

        <View style={styles.bottomSpace} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  content: {
    paddingBottom: 10,
  },
  grid: {
    paddingHorizontal: 12,
    paddingTop: 5,
  },
  row: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 9,
  },
  sectionTitle: {
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 3,
    fontSize: 14,
    fontWeight: '700',
    color: '#303542',
  },
  reportCard: {
    marginHorizontal: 12,
    marginTop: 8,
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
  xlsx: {
    color: '#596AF0',
    fontSize: 13,
    fontWeight: '900',
  },
  fileInfo: {
    flex: 1,
  },
  fileTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#303542',
  },
  fileSub: {
    fontSize: 9,
    color: '#999EAA',
    marginTop: 3,
  },
  reportStats: {
    flexDirection: 'row',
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
  bottomSpace: {
    height: 24,
  },
});
