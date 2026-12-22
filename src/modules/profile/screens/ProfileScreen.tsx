import React, { useCallback, useRef, useState } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Constants from 'expo-constants';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import appJson from '../../../../app.json';
import type { RootState } from '../../../store';
import AppHeader from '../../../components/AppHeader';
import { showToast } from '../../../components/Toast';
import { getInitials } from '../../../utils/getInitials';
import { validateEmail } from '../../../utils/emailValidation';
import { useIosKeyboardInputScroll } from '../../../utils/useIosKeyboardInputScroll';
import {
  getCounselorCapacity,
  getCounselorProfile,
  getReportingManagerProfile,
} from '../services/profileApi';
import { getTeamOverview } from '../../../roles/shared/teamApi';
import { useRole } from '../../../roles/useRole';
import type { CounselorProfile } from '../types/profile.types';
import ProfileDetails from '../components/ProfileDetails';
import LeadStatusOverview from '../components/LeadStatusOverview';
import DeviceSettings from '../components/DeviceSettings';
import AppUpdatesCard from '../components/AppUpdatesCard';
import LogoutSheet from '../../auth/screens/LogoutSheet';
import {
  getAdminProfileDetails,
  logoutApi,
  updateAdminUserContact,
  type AdminUserDetails,
} from '../../../api/authApi';
import { mobileCallingSession } from '../../calling/services/mobileCallingSession';
import { dialerService } from '../../calling/services/dialerService';
import { callSyncService } from '../../calling/services/callSyncService';
import { CacheManager } from '../../../services/cache';
import {
  notificationInbox,
  useUnreadNotificationCount,
} from '../../notifications/services/notificationInbox';
import { logout, userProfileUpdated } from '../../../store/slices/authSlice';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';

const isIos = Platform.OS === 'ios';
const iosMaxFont = isIos ? 1.25 : undefined;
const iosSmallMaxFont = isIos ? 1.2 : undefined;

const APP_NAME = Constants.expoConfig?.name ?? appJson.expo?.name ?? 'LeadNest';
const APP_VERSION =
  Constants.expoConfig?.version ??
  Constants.nativeAppVersion ??
  appJson.expo?.version ??
  '1.0.0';

export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const dispatch = useDispatch<any>();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView | null>(null);
  const { ensureInputVisible, handleIosScroll } = useIosKeyboardInputScroll(
    scrollRef,
    insets.top + 76,
  );
  const user = useSelector((state: RootState) => state.auth.user);
  const refreshToken = useSelector(
    (state: RootState) => state.auth.refreshToken,
  );
  const loginId = user?.loginId;
  const role = useRole();
  const isCounselor = role === 'counselor';
  const canEditContact = role === 'admin';
  const unreadCount = useUnreadNotificationCount();

  const userEmail = user?.email;
  const userPersonId = user?.personId;
  const userRoleName =
    ((user as any)?.roleNames?.[0] as string | undefined) ?? user?.roles?.[0];

  const [profile, setProfile] = useState<CounselorProfile | null>(null);
  const [adminDetails, setAdminDetails] = useState<AdminUserDetails | null>(null);
  const [teamSummary, setTeamSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('Not synced yet');
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [settingsExpanded, setSettingsExpanded] = useState(false);
  const [logoutVisible, setLogoutVisible] = useState(false);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mobileDraft, setMobileDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');

  const formatSyncTime = () =>
    `Last synced at ${new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })}`;

  const loadProfile = useCallback(async () => {
    if (loginId === undefined || loginId === null) {
      setError('Your profile could not be found. Please sign in again.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      if (role === 'admin') {
        const [details, teamRes] = await Promise.allSettled([
          getAdminProfileDetails(loginId, userPersonId, userEmail),
          getTeamOverview(true),
        ]);

        if (details.status === 'fulfilled') {
          const d = details.value;
          setAdminDetails(d);
          setProfile({
            id: Number(d.id),
            personCode: d.personCode ?? null,
            firstName: d.firstName ?? null,
            middleName: d.middleName ?? null,
            lastName: d.lastName ?? null,
            mobileNumber: d.mobileNumber ?? null,
            emailId: d.email ?? null,
            organizationId: d.organizationId ?? null,
            institute: d.organizationName ?? null,
            program: d.programName ?? null,
            course: d.courseName ?? null,
            campus: d.campusName ?? null,
            expertise: d.skillsName ?? null,
            roleType: d.roleName ?? d.roleCode ?? userRoleName ?? 'Admin',
            reportingManager: d.reportingToName ?? null,
            reportingManagerId: d.reportingToUserId ?? null,
            city: d.cityName ?? null,
            district: d.districtName ?? null,
            taluka: d.talukaName ?? null,
            state: d.stateName ?? null,
            pincode: d.pincode ?? null,
            location: d.location ?? null,
          });
          setError(null);
        } else {
          throw details.reason;
        }

        if (teamRes.status === 'fulfilled') {
          const managersCount = teamRes.value.managers.length;
          const counsellorsCount = teamRes.value.counselors.length;
          setTeamSummary(
            `${managersCount} reporting ${managersCount === 1 ? 'manager' : 'managers'} · ${counsellorsCount} ${counsellorsCount === 1 ? 'counsellor' : 'counsellors'}`,
          );
        }
        setLastSyncedAt(formatSyncTime());
        return;
      }

      if (role === 'reporting-manager') {
        const [managerRes, teamRes] = await Promise.allSettled([
          getReportingManagerProfile(loginId),
          getTeamOverview(false),
        ]);

        if (managerRes.status === 'fulfilled') {
          setProfile(managerRes.value);
          setError(null);
        } else {
          throw managerRes.reason;
        }

        if (teamRes.status === 'fulfilled') {
          const count = teamRes.value.counselors.length;
          setTeamSummary(
            `${count} ${count === 1 ? 'counsellor' : 'counsellors'} reporting to you`,
          );
        }
        setLastSyncedAt(formatSyncTime());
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
          capacityError,
        );
      }

      setProfile({ ...result, capacity });
      setError(null);
      setLastSyncedAt(formatSyncTime());
    } catch (e: any) {
      console.warn(
        '[Profile] Could not load profile:',
        e?.response?.status,
        e?.message,
      );
      setError(
        e?.response?.data?.message ?? 'Could not load your profile details.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loginId, role, userEmail, userPersonId, userRoleName]);

  useFocusEffect(
    useCallback(() => {
      void loadProfile();
    }, [loadProfile]),
  );

  const startEditing = () => {
    if (!profile || !canEditContact) return;
    setMobileDraft(String(profile.mobileNumber ?? '').trim());
    setEmailDraft(String(profile.emailId ?? '').trim());
    setEditing(true);
  };

  const cancelEditing = () => {
    setEditing(false);
  };

  const saveContactChanges = async () => {
    if (!profile || !canEditContact || !adminDetails) return;
    const nextMobile = mobileDraft.replace(/\D/g, '');
    const nextEmail = emailDraft.trim().toLowerCase();

    if (!/^[6-9]\d{9}$/.test(nextMobile)) {
      showToast('Enter a valid 10-digit mobile number starting with 6-9');
      return;
    }

    const emailError = validateEmail(nextEmail);
    if (emailError) {
      showToast(emailError);
      return;
    }

    setSaving(true);
    try {
      await updateAdminUserContact(adminDetails, {
        mobileNumber: nextMobile,
        email: nextEmail,
      });

      setAdminDetails(prev =>
        prev ? { ...prev, mobileNumber: nextMobile, email: nextEmail } : prev,
      );
      setProfile(prev =>
        prev
          ? { ...prev, mobileNumber: nextMobile, emailId: nextEmail }
          : prev,
      );
      dispatch(
        userProfileUpdated({
          mobileNumber: nextMobile,
          email: nextEmail,
        }),
      );
      setEditing(false);
      void trackGoogleAnalyticsEvent('profile_contact_updated');
      showToast('Profile contact details updated');
      void loadProfile();
    } catch (e: any) {
      showToast(
        e?.response?.data?.message ??
          e?.response?.data?.errors?.[0] ??
          e?.message ??
          'Could not update contact details',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSyncNow = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      CacheManager.invalidateLeads();
      CacheManager.invalidateMetadata();
      callSyncService.retryAllPendingOrFailed();
      setRefreshSignal(current => current + 1);
      await Promise.allSettled([
        loadProfile(),
        notificationInbox.refresh(),
      ]);
      setLastSyncedAt('Last synced just now');
      void trackGoogleAnalyticsEvent('profile_sync_triggered');
      showToast('Synced latest CRM data');
    } finally {
      setSyncing(false);
    }
  };

  const handleLogout = async () => {
    try {
      await mobileCallingSession.stop({ unregister: true });
      if (refreshToken) await logoutApi(refreshToken);
    } catch (logoutError) {
      console.log('Logout API Error:', logoutError);
    } finally {
      if (Platform.OS === 'android') {
        void dialerService.clearAuthCredentials();
        void dialerService.stopOverlayService();
      }
      CacheManager.clearAll();
      notificationInbox.setUnreadCount(0);
      setLogoutVisible(false);
      dispatch(logout());
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    setRefreshSignal(current => current + 1);
    void loadProfile();
  };

  const displayName =
    [profile?.firstName, profile?.middleName, profile?.lastName]
      .map(part => (part ?? '').trim())
      .filter(Boolean)
      .join(' ') ||
    user?.fullName ||
    user?.username ||
    'Counsellor';

  const roleLabel = profile?.roleType || userRoleName || '';
  const displayCode = profile?.personCode ?? profile?.employeeId;
  const employeeIdText =
    displayCode !== null && displayCode !== undefined && String(displayCode).trim() !== ''
      ? String(displayCode)
      : null;

  return (
    <View style={styles.container}>
      <AppHeader
        title="Profile"
        subtitle={roleLabel || undefined}
        showBack={!isCounselor}
        hideProfile
      />

      <KeyboardAvoidingView
        style={styles.scroll}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        enabled={Platform.OS === 'ios'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.content}
          contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
          keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
          keyboardShouldPersistTaps={Platform.OS === 'ios' ? 'handled' : undefined}
          onScroll={handleIosScroll}
          scrollEventThrottle={Platform.OS === 'ios' ? 16 : undefined}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#2F4AA6"
            />
          }
        >
        {/* Header Card */}
        <View style={styles.profileHeaderCard}>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText} maxFontSizeMultiplier={iosSmallMaxFont}>
                {getInitials(displayName, '?')}
              </Text>
            </View>

            <View style={styles.identityText}>
              <Text style={styles.name} numberOfLines={2} maxFontSizeMultiplier={iosMaxFont}>
                {displayName}
              </Text>

              <View style={styles.badgeRow}>
                {!!roleLabel && (
                  <View style={styles.roleTag}>
                    <Text style={styles.roleTagText} numberOfLines={1} maxFontSizeMultiplier={iosSmallMaxFont}>
                      {roleLabel}
                    </Text>
                  </View>
                )}
                {employeeIdText ? (
                  <Text style={styles.empIdText} numberOfLines={1} maxFontSizeMultiplier={iosSmallMaxFont}>
                    {employeeIdText}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          {canEditContact && profile ? (
            editing ? (
              <View style={styles.editBtnRow}>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  activeOpacity={0.8}
                  disabled={saving}
                  onPress={cancelEditing}
                >
                  <Text style={styles.cancelBtnText} maxFontSizeMultiplier={iosMaxFont}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.saveBtn}
                  activeOpacity={0.85}
                  disabled={saving}
                  onPress={() => void saveContactChanges()}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveBtnText} maxFontSizeMultiplier={iosMaxFont}>Save changes</Text>
                  )}
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.editProfileBtn}
                activeOpacity={0.85}
                onPress={startEditing}
              >
                <MaterialCommunityIcons
                  name="pencil-outline"
                  size={17}
                  color="#FFFFFF"
                />
                <Text style={styles.editProfileText} maxFontSizeMultiplier={iosMaxFont}>Edit Profile</Text>
              </TouchableOpacity>
            )
          ) : null}
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator color="#2F4AA6" />
          </View>
        ) : error && !profile ? (
          <View style={styles.stateCard}>
            <Text style={styles.errorText} maxFontSizeMultiplier={iosMaxFont}>{error}</Text>
            <TouchableOpacity
              style={[styles.retry, isIos && styles.iosRetry]}
              activeOpacity={0.8}
              onPress={() => {
                setLoading(true);
                void loadProfile();
              }}
            >
              <Text style={styles.retryText} maxFontSizeMultiplier={iosMaxFont}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : profile ? (
          <ProfileDetails
            profile={profile}
            role={role}
            teamSummary={teamSummary}
            editing={editing}
            mobileDraft={mobileDraft}
            emailDraft={emailDraft}
            onMobileChange={setMobileDraft}
            onEmailChange={setEmailDraft}
            onSubmitContact={() => {
              if (!saving) {
                void saveContactChanges();
              }
            }}
            onInputFocus={ensureInputVisible}
          />
        ) : null}

        <LeadStatusOverview refreshSignal={refreshSignal} />

        {/* SETTINGS */}
        <Text style={styles.sectionLabel} maxFontSizeMultiplier={iosSmallMaxFont}>SETTINGS</Text>
        <View style={styles.settingsCard}>
          <TouchableOpacity
            style={styles.settingsRow}
            activeOpacity={0.75}
            onPress={() => navigation.navigate('Alerts')}
          >
            <MaterialCommunityIcons
              name="bell-outline"
              size={20}
              color="#2F4AA6"
            />
            <Text style={[styles.settingsRowTitle, styles.settingsRowTitleFlex]} maxFontSizeMultiplier={iosMaxFont}>
              Notifications
            </Text>
            <Text
              style={[styles.settingsRowRight, isIos && styles.iosTabularNums]}
              maxFontSizeMultiplier={iosSmallMaxFont}
            >
              {unreadCount} unread
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={18}
              color="#6B7385"
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingsRow}
            activeOpacity={0.75}
            disabled={syncing}
            onPress={() => void handleSyncNow()}
          >
            <MaterialCommunityIcons name="sync" size={20} color="#2F4AA6" />
            <View style={styles.settingsRowBody}>
              <Text style={styles.settingsRowTitle} maxFontSizeMultiplier={iosMaxFont}>Sync now</Text>
              <Text style={styles.settingsRowSub} maxFontSizeMultiplier={iosSmallMaxFont}>{lastSyncedAt}</Text>
            </View>
            {syncing ? (
              <ActivityIndicator size="small" color="#2F4AA6" />
            ) : (
              <MaterialCommunityIcons
                name="chevron-right"
                size={18}
                color="#6B7385"
              />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.settingsRow,
              !settingsExpanded && styles.settingsRowLast,
            ]}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityState={{ expanded: settingsExpanded }}
            onPress={() => setSettingsExpanded(value => !value)}
          >
            <MaterialCommunityIcons
              name="cog-outline"
              size={20}
              color="#2F4AA6"
            />
            <View style={styles.settingsRowBody}>
              <Text style={styles.settingsRowTitle} maxFontSizeMultiplier={iosMaxFont}>Device & permissions</Text>
              <Text style={styles.settingsRowSub} maxFontSizeMultiplier={iosSmallMaxFont}>
                {Platform.OS === 'ios'
                  ? 'Notifications and local cache'
                  : 'Call permissions, over-screen and local cache'}
              </Text>
            </View>
            <MaterialCommunityIcons
              name={settingsExpanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#6B7385"
            />
          </TouchableOpacity>

          {settingsExpanded ? <DeviceSettings /> : null}
        </View>

        <AppUpdatesCard />

        <TouchableOpacity
          style={styles.signOutButton}
          activeOpacity={0.8}
          onPress={() => setLogoutVisible(true)}
        >
          <MaterialCommunityIcons name="logout" size={18} color="#C0392B" />
          <Text style={styles.signOutText} maxFontSizeMultiplier={iosMaxFont}>Sign out</Text>
        </TouchableOpacity>

        <Text style={[styles.footerVersion, isIos && styles.iosTabularNums]} maxFontSizeMultiplier={iosSmallMaxFont}>
          {APP_NAME} for {Platform.OS === 'ios' ? 'iOS' : 'Android'} · v{APP_VERSION}
        </Text>
        </ScrollView>
      </KeyboardAvoidingView>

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
    backgroundColor: '#F7F8FB',
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 28,
  },
  profileHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E3E6EE',
    gap: 14,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#2F4AA6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1F2937',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  roleTag: {
    backgroundColor: '#EEF2FD',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  roleTagText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#253C8A',
  },
  empIdText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7385',
  },
  editProfileBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: '#2F4AA6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  editProfileText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  editBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E3E6EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: '#1F2937',
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#2F4AA6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  stateCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E3E6EE',
  },
  errorText: {
    fontSize: 13,
    color: '#4B5263',
    lineHeight: 18,
  },
  retry: {
    backgroundColor: '#2F4AA6',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 12,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: '#4B5263',
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  settingsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E3E6EE',
    marginBottom: 14,
    overflow: 'hidden',
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF1F6',
  },
  settingsRowLast: {
    borderBottomWidth: 0,
  },
  settingsRowBody: {
    flex: 1,
    minWidth: 0,
  },
  settingsRowTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1F2937',
  },
  settingsRowTitleFlex: {
    flex: 1,
  },
  settingsRowSub: {
    fontSize: 12,
    color: '#6B7385',
    marginTop: 2,
  },
  settingsRowRight: {
    fontSize: 13,
    color: '#6B7385',
    fontWeight: '500',
  },
  signOutButton: {
    height: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F1C9C9',
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutText: {
    color: '#C0392B',
    fontSize: 14,
    fontWeight: '700',
  },
  footerVersion: {
    textAlign: 'center',
    fontSize: 12,
    color: '#9AA1B2',
  },
  iosRetry: {
    minHeight: 44,
    justifyContent: 'center',
  },
  iosTabularNums: {
    fontVariant: ['tabular-nums'],
  },
});
