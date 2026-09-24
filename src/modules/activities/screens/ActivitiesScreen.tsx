import React from 'react';
import {
  View,
  FlatList,
  StyleSheet,
} from 'react-native';
import ActivityHeader from '../components/ActivityHeader';
import ActivityFilterTabs from '../components/ActivityFilterTabs';
import ActivityCard from '../components/ActivityCard';

import { activitiesMockData } from '../mock/activitiesMockData';

export default function ActivitiesScreen({
  navigation,
}: any) {
  return (
   
    <View style={styles.container}>
      <ActivityHeader navigation={navigation} />

     <View style={{ marginBottom: 8 }}>
  <ActivityFilterTabs />
</View>

      <FlatList
        data={activitiesMockData}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ActivityCard activity={item} />
        )}
      />
    </View>
    
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
});