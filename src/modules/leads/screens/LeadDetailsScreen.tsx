import React, {
  useCallback,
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
  useFocusEffect,
} from '@react-navigation/native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import CallRecordings from '../components/CallRecordings';
import LeadSummaryCard from '../components/LeadSummaryCard';
import LeadActionBar from '../components/LeadActionBar';
import ActivityTimeline from '../components/ActivityTimeline';
import LeadDetails from '../components/LeadDetails';

import {
  getLeadById,
} from '../../../api/leadApi';
import { store } from '../../../store';
import { CacheManager, CACHE_KEYS } from '../../../services/cache';

export default function LeadDetailsScreen() {
  const navigation =
    useNavigation<any>();

  const route =
    useRoute<any>();

  const insets = useSafeAreaInsets();

  const leadId = route.params?.leadId;

  const [lead, setLead] =
    useState<any>(() => {
      if (!leadId) return null;
      const cached = CacheManager.get<any>(CACHE_KEYS.leadDetail(leadId));
      return cached?.data?.data ?? cached?.data ?? null;
    });

  const [loading, setLoading] =
    useState(() => {
      if (!leadId) return true;
      const cached = CacheManager.get<any>(CACHE_KEYS.leadDetail(leadId));
      return !cached?.data;
    });

  const [activeTab, setActiveTab] =
    useState<
      'details' |
      'timeline' |
      'recordings'
    >('details');

  /*
   * EXISTING REAL API WITH CACHE SWR
   */
  const loadLead = useCallback(async () => {
    const currentLeadId = route.params?.leadId;
    if (!currentLeadId) return;

    try {
      const cached = CacheManager.get<any>(CACHE_KEYS.leadDetail(currentLeadId));
      if (!cached.data) {
        setLoading(true);
      }

      const response =
        await getLeadById(
          currentLeadId,
        );

      const leadDetails = response.data?.data ?? response.data;
      if (leadDetails) {
        setLead(leadDetails);
      }
    } catch (error) {
      console.log(
        'LOAD LEAD ERROR =>',
        error,
      );
    } finally {
      setLoading(false);
    }
  }, [route.params?.leadId]);

  useFocusEffect(
    useCallback(() => {
      void loadLead();
    }, [loadLead]),
  );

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
          <View
            style={styles.loadingIcon}
          >
            <MaterialIcons
              name="person-search"
              size={24}
              color="#596AF0"
            />
          </View>

          <Text
            style={
              styles.loadingTitle
            }
          >
            Loading Lead
          </Text>

          <Text
            style={
              styles.loadingText
            }
          >
            Please wait while we fetch
            the lead details...
          </Text>

          <ActivityIndicator
            size="small"
            color="#596AF0"
            style={
              styles.loadingIndicator
            }
          />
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
              size={26}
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
            Something went wrong while
            loading the lead details.
          </Text>

          <TouchableOpacity
            onPress={handleBack}
            style={
              styles.errorBackButton
            }
            activeOpacity={0.8}
          >
            <MaterialIcons
              name="arrow-back"
              size={17}
              color="#FFFFFF"
            />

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
      contentContainerStyle={[
        styles.contentContainer,
        { paddingBottom: 40 + insets.bottom },
      ]}
      showsVerticalScrollIndicator={false}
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
          <View
            style={
              styles.headerTitleRow
            }
          >
            <Text
              style={
                styles.headerTitle
              }
            >
              Lead Details
            </Text>

            <View
              style={
                styles.headerBadge
              }
            >
              <MaterialIcons
                name="verified-user"
                size={11}
                color="#596AF0"
              />

              <Text
                style={
                  styles.headerBadgeText
                }
              >
                LEAD
              </Text>
            </View>
          </View>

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

      {/* SECTION LABEL */}
      <View
        style={
          styles.sectionHeading
        }
      >
        <View
          style={
            styles.sectionHeadingIcon
          }
        >
          <MaterialIcons
            name="description"
            size={14}
            color="#596AF0"
          />
        </View>

        <View>
          <Text
            style={
              styles.sectionHeadingTitle
            }
          >
            Lead Information
          </Text>

          <Text
            style={
              styles.sectionHeadingSubtitle
            }
          >
            Details, activity & recordings
          </Text>
        </View>
      </View>

      {/* TABS */}
      <View
        style={
          styles.tabsContainer
        }
      >

        {/* DETAILS */}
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
          <View
            style={[
              styles.tabIcon,
              activeTab ===
                'details' &&
                styles.activeTabIcon,
            ]}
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
          </View>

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

        {/* TIMELINE */}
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
          <View
            style={[
              styles.tabIcon,
              activeTab ===
                'timeline' &&
                styles.activeTabIcon,
            ]}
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
          </View>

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

        {/* RECORDINGS */}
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
          <View
            style={[
              styles.tabIcon,
              activeTab ===
                'recordings' &&
                styles.activeTabIcon,
            ]}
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
          </View>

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
            authUserId={
              store.getState().auth.user
                ?.loginId
            }
            onStatusChanged={loadLead}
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
    backgroundColor: '#F5F6FA',
  },

  contentContainer: {
    paddingBottom: 40,
  },

  /* =========================
     LOADING
  ========================= */

  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F5F6FA',
    paddingHorizontal: 24,
  },

  loadingCard: {
    width: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 28,
    paddingVertical: 30,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E9EAF0',
    shadowColor: '#252A3A',
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },

  loadingIcon: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },

  loadingTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#252A3A',
  },

  loadingText: {
    marginTop: 6,
    color: '#858A98',
    fontSize: 11,
    lineHeight: 17,
    textAlign: 'center',
  },

  loadingIndicator: {
    marginTop: 18,
  },

  /* =========================
     ERROR
  ========================= */

  errorCard: {
    width: '88%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingHorizontal: 25,
    paddingVertical: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E9EAF0',
    shadowColor: '#252A3A',
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },

  errorIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },

  errorTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#292E3E',
  },

  errorDescription: {
    marginTop: 7,
    fontSize: 11,
    lineHeight: 17,
    color: '#858A98',
    textAlign: 'center',
  },

  errorBackButton: {
    marginTop: 20,
    minHeight: 42,
    paddingHorizontal: 22,
    borderRadius: 12,
    backgroundColor: '#596AF0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },

  errorBackText: {
    marginLeft: 7,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },

  /* =========================
     HEADER
  ========================= */

  header: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E9EAF0',
  },

  backButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F3F4F7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },

  headerTitleContainer: {
    flex: 1,
  },

  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#252A3A',
  },

  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: '#EEF0FF',
  },

  headerBadgeText: {
    marginLeft: 3,
    fontSize: 7.5,
    fontWeight: '800',
    color: '#596AF0',
    letterSpacing: 0.4,
  },

  headerSubtitle: {
    fontSize: 10,
    color: '#858A98',
    marginTop: 3,
  },

  editButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E0E3FF',
  },

  /* =========================
     SECTIONS
  ========================= */

  section: {
    marginTop: 10,
  },

  /*
   * UI/UX ONLY:
   * Compact Lead Information heading
   */
  sectionHeading: {
    marginTop: 14,
    marginHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },

  sectionHeadingIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  sectionHeadingTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#252A3A',
  },

  sectionHeadingSubtitle: {
    fontSize: 8.5,
    color: '#858A98',
    marginTop: 1,
  },

  /* =========================
     TABS
  ========================= */

  tabsContainer: {
    flexDirection: 'row',
    marginTop: 11,
    marginHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    padding: 5,
    borderWidth: 1,
    borderColor: '#E6E8EF',
    shadowColor: '#252A3A',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.035,
    shadowRadius: 8,
    elevation: 1,
  },

  tab: {
    flex: 1,
    minHeight: 43,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
  },

  activeTab: {
    backgroundColor: '#EEF0FF',
  },

  tabIcon: {
    width: 25,
    height: 25,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  activeTabIcon: {
    backgroundColor: '#FFFFFF',
  },

  tabText: {
    marginLeft: 5,
    fontSize: 10,
    fontWeight: '600',
    color: '#858A98',
  },

  activeTabText: {
    color: '#596AF0',
    fontWeight: '700',
  },

  /* =========================
     TAB CONTENT
  ========================= */

  tabContent: {
    marginTop: 8,
  },
});
