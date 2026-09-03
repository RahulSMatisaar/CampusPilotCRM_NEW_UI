
import React, { useEffect, useState } from 'react';
import {ScrollView,View,Text,StyleSheet,TouchableOpacity,ActivityIndicator,} from 'react-native';
import { useRoute,useNavigation,} from '@react-navigation/native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import CallRecordings from '../components/CallRecordings';
import LeadSummaryCard from '../components/LeadSummaryCard';
import LeadActionBar from '../components/LeadActionBar';
import ActivityTimeline from '../components/ActivityTimeline';
import LeadDetails from '../components/LeadDetails';

import { getLeadById } from '../../../api/leadApi';

export default function LeadDetailsScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();

  
  const [lead, setLead] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<
  'details' | 'timeline' | 'recordings'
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
      console.log('LOAD LEAD ERROR =>', error);
    } finally {
      setLoading(false);
    }
  };

  // Safe back navigation
  const handleBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Leads');
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!lead) {
    return (
      <View style={styles.loadingContainer}>
        <Text>
          Unable to load lead details.
        </Text>

        <TouchableOpacity
          onPress={handleBack}
          style={styles.errorBackButton}
        >
          <Text style={styles.errorBackText}>
            Go Back
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          activeOpacity={0.7}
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
            navigation.navigate('EditLead', {
              leadId: lead.id,
            })
          }
          style={styles.editButton}
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="edit"
            size={22}
            color="#FF8A3D"
          />
        </TouchableOpacity>
        
      </View>

      {/* Lead Summary */}
      <LeadSummaryCard lead={lead} />

      {/* Lead Actions */}
      <LeadActionBar lead={lead} />

      {/* Tabs */}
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
          activeOpacity={0.7}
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
          activeOpacity={0.7}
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
        <TouchableOpacity
  style={[
    styles.tab,
    activeTab === 'recordings' &&
      styles.activeTab,
  ]}
  onPress={() =>
    setActiveTab('recordings')
  }
  activeOpacity={0.7}
>
  <Text
    style={[
      styles.tabText,
      activeTab === 'recordings' &&
        styles.activeTabText,
    ]}
  >
    Call Recordings
  </Text>
</TouchableOpacity>
      </View>

      {/* Tab Content */}
      {activeTab === 'details' ? (
  <LeadDetails lead={lead} />
) : activeTab === 'timeline' ? (
  <ActivityTimeline
    leadId={lead.id}
  />
) : (
  <CallRecordings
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

  contentContainer: {
    paddingBottom: 30,
  },

  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    color: '#111827',
  },

  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  editButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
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

  errorBackButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#FF8A3D',
  },

  errorBackText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  
});