import React, {
  useEffect,
  useState,
} from 'react';

import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';

import {
  useRoute,
  useNavigation,
} from '@react-navigation/native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import CallRecordings from '../components/CallRecordings';
import LeadSummaryCard from '../components/LeadSummaryCard';
import LeadActionBar from '../components/LeadActionBar';
import ActivityTimeline from '../components/ActivityTimeline';
import LeadDetails from '../components/LeadDetails';

import {
  getLeadById,
} from '../../../api/leadApi';

export default function LeadDetailsScreen() {
  const navigation =
    useNavigation<any>();

  const route =
    useRoute<any>();

  const [lead, setLead] =
    useState<any>(null);

  const [loading, setLoading] =
    useState(true);

  const [activeTab, setActiveTab] =
    useState<
      'details' |
      'timeline' |
      'recordings'
    >('details');

  useEffect(() => {
    loadLead();
  }, []);

  /*
   * EXISTING REAL API
   * Nothing changed here.
   */
  const loadLead = async () => {
    try {
      setLoading(true);

      const response =
        await getLeadById(
          route.params.leadId,
        );

      console.log(
        'LEAD DETAILS =>',
        JSON.stringify(
          response.data,
          null,
          2,
        ),
      );

      setLead(
        response.data.data,
      );
    } catch (error) {
      console.log(
        'LOAD LEAD ERROR =>',
        error,
      );
    } finally {
      setLoading(false);
    }
  };

  /*
   * Existing safe back navigation.
   */
  const handleBack = () => {
    if (
      navigation.canGoBack()
    ) {
      navigation.goBack();
    } else {
      navigation.navigate(
        'Leads',
      );
    }
  };

  /*
   * Loading state
   */
  if (loading) {
    return (
      <View
        style={
          styles.loadingContainer
        }
      >
        <View
          style={
            styles.loadingCard
          }
        >
          <ActivityIndicator
            size="small"
            color="#596AF0"
          />

          <Text
            style={
              styles.loadingText
            }
          >
            Loading lead...
          </Text>
        </View>
      </View>
    );
  }

  /*
   * Error state
   */
  if (!lead) {
    return (
      <View
        style={
          styles.loadingContainer
        }
      >
        <View
          style={
            styles.errorCard
          }
        >
          <View
            style={
              styles.errorIcon
            }
          >
            <MaterialIcons
              name="person-outline"
              size={24}
              color="#596AF0"
            />
          </View>

          <Text
            style={
              styles.errorTitle
            }
          >
            Unable to load lead
          </Text>

          <Text
            style={
              styles.errorDescription
            }
          >
            Something went wrong
            while loading the lead
            details.
          </Text>

          <TouchableOpacity
            onPress={handleBack}
            style={
              styles.errorBackButton
            }
            activeOpacity={0.8}
          >
            <Text
              style={
                styles.errorBackText
              }
            >
              Go Back
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={
        styles.contentContainer
      }
      showsVerticalScrollIndicator={
        false
      }
    >
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={
            styles.backButton
          }
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="arrow-back"
            size={21}
            color="#252A3A"
          />
        </TouchableOpacity>

        <View
          style={
            styles.headerTitleContainer
          }
        >
          <Text
            style={
              styles.headerTitle
            }
          >
            Lead Details
          </Text>

          <Text
            style={
              styles.headerSubtitle
            }
          >
            View lead information
          </Text>
        </View>

        {/* EDIT */}
        <TouchableOpacity
          onPress={() =>
            navigation.navigate(
              'EditLead',
              {
                leadId: lead.id,
              },
            )
          }
          style={
            styles.editButton
          }
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="edit"
            size={18}
            color="#596AF0"
          />
        </TouchableOpacity>
      </View>

      {/* LEAD SUMMARY */}
      <View
        style={
          styles.section
        }
      >
        <LeadSummaryCard
          lead={lead}
        />
      </View>

      {/* ACTION BAR */}
      <View
        style={
          styles.section
        }
      >
        <LeadActionBar
          lead={lead}
        />
      </View>

      {/* TABS */}
      <View
        style={
          styles.tabsContainer
        }
      >
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab ===
              'details' &&
              styles.activeTab,
          ]}
          onPress={() =>
            setActiveTab(
              'details',
            )
          }
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="person-outline"
            size={16}
            color={
              activeTab ===
              'details'
                ? '#596AF0'
                : '#9297A5'
            }
          />

          <Text
            style={[
              styles.tabText,
              activeTab ===
                'details' &&
                styles.activeTabText,
            ]}
          >
            Details
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tab,
            activeTab ===
              'timeline' &&
              styles.activeTab,
          ]}
          onPress={() =>
            setActiveTab(
              'timeline',
            )
          }
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="timeline"
            size={16}
            color={
              activeTab ===
              'timeline'
                ? '#596AF0'
                : '#9297A5'
            }
          />

          <Text
            style={[
              styles.tabText,
              activeTab ===
                'timeline' &&
                styles.activeTabText,
            ]}
          >
            Timeline
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tab,
            activeTab ===
              'recordings' &&
              styles.activeTab,
          ]}
          onPress={() =>
            setActiveTab(
              'recordings',
            )
          }
          activeOpacity={0.7}
        >
          <MaterialIcons
            name="mic-none"
            size={16}
            color={
              activeTab ===
              'recordings'
                ? '#596AF0'
                : '#9297A5'
            }
          />

          <Text
            style={[
              styles.tabText,
              activeTab ===
                'recordings' &&
                styles.activeTabText,
            ]}
          >
            Recordings
          </Text>
        </TouchableOpacity>
      </View>

      {/* TAB CONTENT */}
      <View
        style={
          styles.tabContent
        }
      >
        {activeTab ===
          'details' ? (
          <LeadDetails
            lead={lead}
          />
        ) : activeTab ===
          'timeline' ? (
          <ActivityTimeline
            leadId={lead.id}
          />
        ) : (
          <CallRecordings
            leadId={lead.id}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,

    backgroundColor:
      '#F4F5FA',
  },

  contentContainer: {
    paddingBottom: 35,
  },

  loadingContainer: {
    flex: 1,

    alignItems: 'center',
    justifyContent:
      'center',

    backgroundColor:
      '#F4F5FA',
  },

  loadingCard: {
    backgroundColor:
      '#FFFFFF',

    borderRadius: 14,

    paddingHorizontal: 25,
    paddingVertical: 20,

    alignItems: 'center',

    borderWidth: 1,
    borderColor: '#E7E9EF',
  },

  loadingText: {
    marginTop: 9,

    color: '#777D8C',

    fontSize: 11,
    fontWeight: '500',
  },

  errorCard: {
    width: '86%',

    backgroundColor:
      '#FFFFFF',

    borderRadius: 16,

    padding: 22,

    alignItems: 'center',

    borderWidth: 1,
    borderColor: '#E7E9EF',
  },

  errorIcon: {
    width: 48,
    height: 48,

    borderRadius: 24,

    backgroundColor:
      '#EEF0FF',

    alignItems: 'center',
    justifyContent:
      'center',

    marginBottom: 12,
  },

  errorTitle: {
    fontSize: 15,

    fontWeight: '700',

    color: '#292E3E',
  },

  errorDescription: {
    marginTop: 6,

    fontSize: 10.5,

    lineHeight: 16,

    color: '#858A98',

    textAlign: 'center',
  },

  errorBackButton: {
    marginTop: 17,

    height: 40,

    paddingHorizontal: 22,

    borderRadius: 9,

    backgroundColor:
      '#596AF0',

    alignItems: 'center',
    justifyContent:
      'center',
  },

  errorBackText: {
    color: '#FFFFFF',

    fontSize: 11,

    fontWeight: '700',
  },

  header: {
    minHeight: 62,

    flexDirection: 'row',

    alignItems: 'center',

    paddingHorizontal: 14,

    backgroundColor:
      '#FFFFFF',

    borderBottomWidth: 1,

    borderBottomColor:
      '#E8E9EF',
  },

  backButton: {
    width: 36,
    height: 36,

    borderRadius: 10,

    backgroundColor:
      '#F1F2F6',

    alignItems: 'center',
    justifyContent:
      'center',

    marginRight: 9,
  },

  headerTitleContainer: {
    flex: 1,
  },

  headerTitle: {
    fontSize: 16,

    fontWeight: '700',

    color: '#252A3A',
  },

  headerSubtitle: {
    fontSize: 9.5,

    color: '#858A98',

    marginTop: 2,
  },

  editButton: {
    width: 36,
    height: 36,

    borderRadius: 10,

    backgroundColor:
      '#EEF0FF',

    alignItems: 'center',
    justifyContent:
      'center',
  },

  section: {
    marginTop: 8,
  },

  tabsContainer: {
    flexDirection: 'row',

    marginTop: 8,

    marginHorizontal: 16,

    backgroundColor:
      '#FFFFFF',

    borderRadius: 11,

    padding: 4,

    borderWidth: 1,

    borderColor:
      '#E6E8EF',
  },

  tab: {
    flex: 1,

    minHeight: 38,

    flexDirection: 'row',

    alignItems: 'center',
    justifyContent:
      'center',

    borderRadius: 8,
  },

  activeTab: {
    backgroundColor:
      '#EEF0FF',
  },

  tabText: {
    marginLeft: 5,

    fontSize: 9.5,

    fontWeight: '600',

    color: '#858A98',
  },

  activeTabText: {
    color: '#596AF0',

    fontWeight: '700',
  },

  tabContent: {
    marginTop: 5,
  },
});