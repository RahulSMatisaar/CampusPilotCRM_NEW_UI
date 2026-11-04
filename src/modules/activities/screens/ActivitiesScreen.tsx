import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import ActivityHeader from '../components/ActivityHeader';
import ActivityCard from '../components/ActivityCard';
import FollowUpCalendar from '../components/FollowUpCalendar';
import { activitiesMockData } from '../mock/activitiesMockData';

export default function ActivitiesScreen({ navigation }: any) {
  return (
    <View style={styles.container}>
      <ActivityHeader navigation={navigation} />

      <FlatList
        data={activitiesMockData}
        keyExtractor={item => item.id}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <FollowUpCalendar />
            <View style={styles.dateHeader}>
              <Text style={styles.dateText}>
                {new Date().toISOString().slice(0, 10)}
              </Text>
            </View>
          </View>
        }
        renderItem={({ item }) => <ActivityCard activity={item} />}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  listContent: {
    paddingBottom: 32,
  },
  dateHeader: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#596172',
  },
});
