import React, { useCallback, useState } from 'react';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useDispatch, useSelector } from 'react-redux';

import type { RootState } from '../../../store';
import AppHeader from '../../../components/AppHeader';
import { getInitials } from '../../../utils/getInitials';
import {
  getCounselorCapacity,
  getCounselorProfile,
  getReportingManagerProfile,
} from '../services/profileApi';
import { useRole } from '../../../roles/useRole';
import type { CounselorProfile } from '../types/profile.types';
import ProfileDetails from '../components/ProfileDetails';
import LeadStatusOverview from '../components/LeadStatusOverview';
import DeviceSettings from '../components/DeviceSettings';
import LogoutSheet from '../../auth/screens/LogoutSheet';
import { getAdminProfileDetails, logoutApi } from '../../../api/authApi';
import { mobileCallingSession } from '../../calling/services/mobileCallingSession';
import { dialerService } from '../../calling/services/dialerService';
import { CacheManager } from '../../../services/cache';
import { logout } from '../../../store/slices/authSlice';

export default function ProfileScreen() {
  const dispatch = useDispatch<any>();
  const user = useSelector((state: RootState) => state.auth.user);
  const refreshToken = useSelector(
    (state: RootState) => state.auth.refreshToken
  );
  const loginId = user?.loginId;
  const role = useRole();
  const userFullName = user?.fullName;
  const userEmail = user?.email;
  const userPersonId = user?.personId;
  const userRoleName = ((user as any)?.roleNames?.[0] as string | undefined) ?? user?.roles?.[0];

  const [profile, setProfile] = useState<CounselorProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);

  const loadProfile = useCallback(async () => {
    if (loginId === undefined || loginId === null) {
      setError('Your profile could not be found. Please sign in again.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      if (role === 'admin') {
        const details = await getAdminProfileDetails(loginId, userPersonId, userEmail);
        setProfile({
          id: Number(details.id),
          firstName: details.firstName ?? null,
          middleName: details.middleName ?? null,
          lastName: details.lastName ?? null,
          mobileNumber: details.mobileNumber ?? null,
          emailId: details.email ?? null,
          organizationId: details.organizationId ?? null,
          institute: details.organizationName ?? null,
          campus: details.campusName ?? null,
          roleType: details.roleName ?? details.roleCode ?? userRoleName ?? 'Admin',
          reportingManager: details.reportingToName ?? null,
          reportingManagerId: details.reportingToUserId ?? null,
          city: details.cityName ?? null,
          district: details.districtName ?? null,
          taluka: details.talukaName ?? null,
          state: details.stateName ?? null,
          pincode: details.pincode ?? null,
          location: null,
        });
        setError(null);
        return;
      }

      // Reporting manager: own endpoint, no counsellor capacity lookup.
      if (role === 'reporting-manager') {
        const managerProfile = await getReportingManagerProfile(loginId);
        setProfile(managerProfile);
        setError(null);
        return;
      }

      const result = await getCounselorProfile(loginId);
      let capacity = result.capacity ?? null;

      try {
        capacity =
          (await getCounselorCapacity(loginId, result.id)) ?? capacity;
      } catch (capacityError) {
        console.warn(
          '[Profile] Could not load counselor capacity:',
          capacityError
        );
      }

      setProfile({ ...result, capacity });
      setError(null);
    } catch (e: any) {
      console.warn('[Profile] Could not load profile:', e?.response?.status, e?.message);
      setError(
        e?.response?.data?.message ??
          'Could not load your profile details.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loginId, role, userFullName, userEmail, userPersonId, userRoleName]);

  useFocusEffect(
    useCallback(() => {
      void loadProfile();
    }, [loadProfile])
  );

  const handleLogout = async () => {
    try {
      await mobileCallingSession.stop({ unregister: true });
      if (refreshToken) await logoutApi(refreshToken);
    } catch (error) {
      console.log('Logout API Error:', error);
    } finally {
      void dialerService.clearAuthCredentials();
      void dialerService.stopOverlayService();
      CacheManager.clearAll();
      setLogoutVisible(false);
      dispatch(logout());
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    setRefreshSignal(current => current + 1);
    void loadProfile();
  };

  // Details come from the profile API; the signed-in user is the fallback while loading or on error.
  const displayName =
    [profile?.firstName, profile?.middleName, profile?.lastName]
      .map(part => (part ?? '').trim())
      .filter(Boolean)
      .join(' ') ||
    user?.fullName ||
    user?.username ||
    'Counsellor';

  const roleLabel = profile?.roleType || user?.roles?.[0] || '';

  return (
    <View style={styles.container}>
      <AppHeader
        title="Profile"
        subtitle={roleLabel || undefined}
        hideProfile
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
          />
        }
      >
        {/* Original Counsellor Profile Card */}
        <View style={styles.profileHeaderCard}>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {getInitials(displayName, '?')}
              </Text>
            </View>

            <View style={styles.identityText}>
              <Text style={styles.name} numberOfLines={2}>
                {displayName}
              </Text>

              {!!roleLabel && (
                <View style={styles.roleTag}>
                  <Text style={styles.roleTagText} numberOfLines={1}>
                    {roleLabel}
                  </Text>
                </View>
              )}

              <Text style={styles.codeText}>
                Code: {profile?.id ?? loginId ?? '—'}
              </Text>
            </View>
          </View>
        </View>

        {loading ? (
          <View style={styles.card}>
            <ActivityIndicator color="#596AF0" />
          </View>
        ) : error && !profile ? (
          <View style={styles.card}>
            <Text style={styles.errorText}>{error}</Text>

            <TouchableOpacity
              style={styles.retry}
              activeOpacity={0.8}
              onPress={() => {
                setLoading(true);
                void loadProfile();
              }}
            >
              <Text style={styles.retryText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : profile ? (
          <ProfileDetails profile={profile} />
        ) : null}

        <LeadStatusOverview refreshSignal={refreshSignal} />

        <View style={styles.settingsCard}>
          <TouchableOpacity
            style={styles.settingsToggle}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityState={{ expanded: settingsExpanded }}
            onPress={() =>
              setSettingsExpanded(value => !value)
            }
          >
            <View>
              <Text style={styles.settingsTitle}>Settings</Text>
              <Text style={styles.settingsSubtitle}>
                Permissions, over-screen and storage/cache
              </Text>
            </View>

            <MaterialIcons
              name={
                settingsExpanded ? 'expand-less' : 'expand-more'
              }
              size={24}
              color="#596AF0"
            />
          </TouchableOpacity>

          {settingsExpanded && <DeviceSettings />}
        </View>

        <TouchableOpacity
          style={styles.signOutButton}
          activeOpacity={0.8}
          onPress={() => setLogoutVisible(true)}
        >
          <MaterialIcons
            name="logout"
            size={18}
            color="#DC2626"
          />
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>

      <LogoutSheet
        visible={logoutVisible}
        onCancel={() => setLogoutVisible(false)}
        onLogout={handleLogout}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#EEF2FA',
  },

  scroll: {
    flex: 1,
  },

  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },

  // Original top profile card styling
  profileHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#EEF0F3',
  },

  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },

  identityText: {
    flex: 1,
    marginLeft: 14,
  },

  name: {
    fontSize: 17,
    fontWeight: '700',
    color: '#222738',
  },

  roleTag: {
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginTop: 6,
  },

  roleTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4F46E5',
  },

  codeText: {
    fontSize: 11,
    color: '#7B8498',
    marginTop: 6,
  },

  // Other cards retain the updated styling
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 17,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#DCE3F2',
    borderTopWidth: 3,
    borderTopColor: '#596AF0',
    shadowColor: '#24366B',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.075,
    shadowRadius: 10,
    elevation: 3,
  },

  settingsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#DCE3F2',
    overflow: 'hidden',
    shadowColor: '#24366B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 9,
    elevation: 2,
  },

  settingsToggle: {
    minHeight: 76,
    paddingHorizontal: 17,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9FF',
  },

  settingsTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#26345A',
    letterSpacing: 1.05,
    textTransform: 'uppercase',
  },

  settingsSubtitle: {
    fontSize: 11,
    color: '#7C879F',
    marginTop: 6,
  },

  signOutButton: {
    minHeight: 52,
    backgroundColor: '#FFF1F1',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#F2CACA',
    marginBottom: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },

  signOutText: {
    color: '#C93636',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.35,
  },

  errorText: {
    fontSize: 13,
    color: '#555',
    lineHeight: 18,
  },

  retry: {
    backgroundColor: '#596AF0',
    borderRadius: 11,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },

  retryText: {
    color: '#fff',
    fontWeight: '800',
    letterSpacing: 0.35,
  },
});
