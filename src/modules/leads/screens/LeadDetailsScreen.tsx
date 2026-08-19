import React, { useEffect, useState } from 'react';
import { useRoute } from '@react-navigation/native';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import LeadSummaryCard from '../components/LeadSummaryCard';
import LeadActionBar from '../components/LeadActionBar';
import ActivityTimeline from '../components/ActivityTimeline';
import { useNavigation } from '@react-navigation/native';
import { getLeadById } from '../../../api/leadApi';
import { ActivityIndicator } from 'react-native';
import LeadDetails from '../components/LeadDetails';
export default function LeadDetailsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const [lead, setLead] = useState<any>(null);
 const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    'details' | 'timeline'
  >('details');
  useEffect(() => {
    loadLead();
  }, []);
  const loadLead = async () => {
    try {
      setLoading(true);
      const response = await getLeadById(
        route.params.leadId,
      );
      console.log(
        'LEAD DETAILS =>',
        JSON.stringify(response.data, null, 2),
      );
      setLead(response.data.data);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };
  if (loading) {
    return <ActivityIndicator style={{ flex: 1 }} />;
  }
  if (!lead) {
    return null;
  }
  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
        >
          <MaterialIcons
            name="arrow-back"
            size={24}
            color="#111827"
          />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          Lead Details
        </Text>
        <TouchableOpacity
          onPress={() =>
            navigation.navigate(
              'EditLead',
              {
                leadId: lead.id,
              }
            )
          }
          style={styles.editButton}
        >
          <MaterialIcons
            name="edit"
            size={22}
            color="#FF8A3D"
          />
        </TouchableOpacity>
      </View>
      <LeadSummaryCard lead={lead} />
      <LeadActionBar lead={lead} />
      <View style={styles.tabsContainer}>
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'details' &&
            styles.activeTab,
          ]}
          onPress={() =>
            setActiveTab('details')
          }
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'details' &&
              styles.activeTabText,
            ]}
          >
            Lead Details
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'timeline' &&
            styles.activeTab,
          ]}
          onPress={() =>
            setActiveTab('timeline')
          }
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'timeline' &&
              styles.activeTabText,
            ]}
          >
            Activity Timeline
          </Text>
        </TouchableOpacity>
      </View>
      {activeTab === 'details' ? (
        <LeadDetails lead={lead} />
      ) : (
       <ActivityTimeline
  leadId={lead.id}
/>
      )}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
  },
  backButton: {
    fontSize: 24,
    marginRight: 12,
  },
  editButton: {
    padding: 4,
  },
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginTop: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
  },
  activeTab: {
    borderBottomWidth: 3,
    borderBottomColor: '#FF8A3D',
  },
  tabText: {
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#111827',
    fontWeight: '700',
  },
});