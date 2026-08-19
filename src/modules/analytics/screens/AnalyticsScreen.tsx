import React from 'react';
import {
  ScrollView,
  View,
  StyleSheet,
} from 'react-native';

import AnalyticsHeader from '../components/AnalyticsHeader';
import AnalyticsCard from '../components/AnalyticsCard';
import AnalyticsFilters from '../components/AnalyticsFilters';
import BulkUploadReportCard from '../components/BulkUploadReportCard';
import CounselorFilter from '../components/CounselorFilter';
import { analyticsMockData } from '../mock/analyticsMockData';

export default function AnalyticsScreen({
  navigation,
}: any) {
  return (
   
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <AnalyticsHeader navigation={navigation} />

      <View style={styles.cardRow}>
        <AnalyticsCard
          title={analyticsMockData[0].title}
          value={analyticsMockData[0].value}
        />

        <AnalyticsCard
          title={analyticsMockData[1].title}
          value={analyticsMockData[1].value}
        />
      </View>

      <View style={styles.cardRow}>
        <AnalyticsCard
          title={analyticsMockData[2].title}
          value={analyticsMockData[2].value}
        />

        <AnalyticsCard
          title={analyticsMockData[3].title}
          value={analyticsMockData[3].value}
        />
      </View>

      <BulkUploadReportCard />

      <AnalyticsFilters />

      <CounselorFilter />

      <View style={{ height: 30 }} />
    </ScrollView>
  
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },

  cardRow: {
    flexDirection: 'row',
    paddingHorizontal: 6,
  },
});