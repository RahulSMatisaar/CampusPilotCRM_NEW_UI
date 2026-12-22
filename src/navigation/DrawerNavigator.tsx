import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import {
  createDrawerNavigator,
  DrawerContentComponentProps,
} from '@react-navigation/drawer';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Constants from 'expo-constants';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import appJson from '../../app.json';

import type { AppDispatch, RootState } from '../store';
import { logoutApi } from '../api/authApi';
import { mobileCallingSession } from '../modules/calling/services/mobileCallingSession';
import { dialerService } from '../modules/calling/services/dialerService';
import { CacheManager } from '../services/cache';
import { logout } from '../store/slices/authSlice';
import { clearPendingNavigation } from './navigationService';
import { notificationInbox } from '../modules/notifications/services/notificationInbox';
import LogoutSheet from '../modules/auth/screens/LogoutSheet';
import { getRegisteredUserRawPhone, formatDisplayMobile } from '../modules/calling/utils/registeredNumberUtils';

import BottomTabNavigator from './BottomTabNavigator';
import { getInitials } from '../utils/getInitials';

const SCREEN_WIDTH = Dimensions.get('window').width;

const APP_NAME = Constants.expoConfig?.name ?? appJson.expo?.name ?? 'LeadNest';
const APP_VERSION =
  Constants.expoConfig?.version ??
  Constants.nativeAppVersion ??
  appJson.expo?.version ??
  '1.0.0';

const Drawer = createDrawerNavigator();

function CustomDrawerContent(props: DrawerContentComponentProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [logoutVisible, setLogoutVisible] = useState(false);

  const user = useSelector((state: RootState) => state.auth.user);
  const refreshToken = useSelector((state: RootState) => state.auth.refreshToken);

  // No made-up fallbacks: a placeholder email/role would look like the signed-in user's real details.
  const userName = user?.fullName || user?.username || user?.email || 'User';
  const userEmail = user?.email || '';
  const registeredRawMobile = getRegisteredUserRawPhone(user);
  const formattedMobile = formatDisplayMobile(registeredRawMobile);
  const userRole = user?.roles && user.roles.length > 0 ? user.roles[0] : '';
  const userInitials = getInitials(userName);

  const focusedTab = getFocusedRouteNameFromRoute(props.state.routes[props.state.index]);
  const isProfileActive = focusedTab === 'Profile';

  const handleNavigateProfile = () => {
    props.navigation.navigate('Home', { screen: 'Profile' });
    props.navigation.closeDrawer();
  };

  const handleLogout = async () => {
    try {
      await mobileCallingSession.stop({
        unregister: true,
      });

      if (refreshToken) {
        await logoutApi(refreshToken);
      }
    } catch (error) {
      console.log('Logout API Error:', error);
    } finally {
      if (Platform.OS === 'android') {
        void dialerService.clearAuthCredentials();
        void dialerService.stopOverlayService();
      }
      CacheManager.clearAll();
      notificationInbox.setUnreadCount(0);
      clearPendingNavigation();
      setLogoutVisible(false);
      dispatch(logout());
    }
  };

  return (
    <View style={styles.container}>
      {/* 1. TOP USER INFO & BRANDING */}
      <SafeAreaView
        edges={Platform.OS === 'ios' ? [] : ['top']}
        style={[
          styles.headerSafeArea,
          Platform.OS === 'ios' && styles.iosHeaderSafeArea,
        ]}
      >
        {/* Brand Bar */}
        <View style={styles.brandRow}>
          <View style={styles.brandLeft}>
            <View style={styles.logoBadge}>
              <MaterialIcons name="school" size={20} color="#FFFFFF" />
            </View>
            <View style={styles.brandTextContainer}>
              <View style={styles.brandTitleRow}>
                <Text
                  style={styles.brandTitle}
                  numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  LeadNest
                </Text>
                <View style={styles.crmBadge}>
                  <Text
                    style={styles.crmBadgeText}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
                  >
                    CRM
                  </Text>
                </View>
              </View>
              
            </View>
          </View>

          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => props.navigation.closeDrawer()}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole={Platform.OS === 'ios' ? 'button' : undefined}
            accessibilityLabel={Platform.OS === 'ios' ? 'Close navigation menu' : undefined}
          >
            <MaterialIcons name="close" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* User Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text
                style={styles.avatarText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
              >
                {userInitials}
              </Text>
            </View>
            <View style={styles.onlineDot} />
          </View>

          <View style={styles.profileInfo}>
            <Text
              style={styles.userName}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {userName}
            </Text>
            {userEmail ? (
              <Text
                style={styles.userEmail}
                numberOfLines={1}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
              >
                {userEmail}
              </Text>
            ) : null}
            <Text
              style={styles.userMobile}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {formattedMobile ? `Mobile: ${formattedMobile}` : 'Mobile: Not available'}
            </Text>

            {userRole ? (
              <View style={styles.roleTag}>
                <MaterialIcons name="verified-user" size={11} color="#4F46E5" />
                <Text
                  style={styles.roleTagText}
                  numberOfLines={1}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                >
                  {userRole}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </SafeAreaView>

      {/* 2. SETTINGS SECTION */}
      <ScrollView
        style={styles.menuScroll}
        contentContainerStyle={styles.menuScrollContent}
        contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={styles.sectionTitle}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
        >
          ACCOUNT
        </Text>

        <TouchableOpacity
          style={[
            styles.menuItem,
            isProfileActive && styles.menuItemActive,
          ]}
          activeOpacity={0.75}
          onPress={handleNavigateProfile}
        >
          {isProfileActive && <View style={styles.activePill} />}

          <View
            style={[
              styles.iconWrap,
              isProfileActive && styles.iconWrapActive,
            ]}
          >
            <MaterialIcons
              name="person"
              size={20}
              color={isProfileActive ? '#FFFFFF' : '#6B7280'}
            />
          </View>

          <View style={styles.itemTextContainer}>
            <Text
              style={[
                styles.itemLabel,
                isProfileActive && styles.itemLabelActive,
              ]}
              numberOfLines={Platform.OS === 'ios' ? 1 : undefined}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Profile
            </Text>
            <Text
              style={[
                styles.itemSubtitle,
                isProfileActive && styles.itemSubtitleActive,
              ]}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              Your details, leads & settings
            </Text>
          </View>

          <MaterialIcons
            name="chevron-right"
            size={18}
            color={isProfileActive ? '#596AF0' : '#D1D5DB'}
          />
        </TouchableOpacity>
      </ScrollView>

      {/* 3. SIGN OUT & BELOW (VERSION / ATTRIBUTION) */}
      <SafeAreaView edges={['bottom']} style={styles.footerSafeArea}>
        <View style={styles.footerContainer}>
          {/* Sign Out Button */}
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() => setLogoutVisible(true)}
            activeOpacity={0.7}
          >
            <View style={styles.logoutIconBox}>
              <MaterialIcons name="logout" size={18} color="#DC2626" />
            </View>
            <View style={styles.logoutTextContainer}>
              <Text
                style={styles.logoutText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                Sign Out
              </Text>
              <Text
                style={styles.logoutSubtext}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
              >
                End active session
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color="#F87171" />
          </TouchableOpacity>

          {/* Version & Attribution */}
          <View style={styles.versionRow}>
            <Text
              style={styles.versionText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {`${APP_NAME} v${APP_VERSION}`}
            </Text>
          </View>
        </View>
      </SafeAreaView>

      {/* Logout Confirmation Sheet */}
      <LogoutSheet
        visible={logoutVisible}
        onCancel={() => setLogoutVisible(false)}
        onLogout={handleLogout}
      />
    </View>
  );
}

export default function DrawerNavigator() {
  return (
    <Drawer.Navigator
      initialRouteName="Home"
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: {
          width: Math.min(SCREEN_WIDTH * 0.84, 340),
          backgroundColor: '#FFFFFF',
        },
        swipeEdgeWidth: 0,
        swipeEnabled: false,
        overlayColor: 'rgba(15, 23, 42, 0.45)',
      }}
    >
      <Drawer.Screen
        name="Home"
        component={BottomTabNavigator}
        options={{ headerShown: false }}
      />
    </Drawer.Navigator>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  /* HEADER & USER INFO */
  headerSafeArea: {
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F3',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
  },
  iosHeaderSafeArea: {
    paddingTop: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    ...(Platform.OS === 'ios' ? { flex: 1, minWidth: 0, marginRight: 8 } : null),
  },
  logoBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#596AF0',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  brandTextContainer: {
    marginLeft: 10,
    ...(Platform.OS === 'ios' ? { flex: 1, minWidth: 0 } : null),
  },
  brandTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.3,
  },
  crmBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 4,
    marginLeft: 6,
    borderWidth: 1,
    borderColor: '#E0E7FF',
  },
  crmBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#4F46E5',
    letterSpacing: 0.2,
  },
  brandSubtitle: {
    fontSize: 10.5,
    color: '#6B7280',
    marginTop: 1,
    fontWeight: '500',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },

  /* USER PROFILE CARD */
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  onlineDot: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  profileInfo: {
    flex: 1,
    marginLeft: 12,
    ...(Platform.OS === 'ios' ? { minWidth: 0 } : null),
  },
  userName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 1,
  },
  userEmail: {
    fontSize: 11.5,
    color: '#6B7280',
    marginBottom: 2,
  },
  userMobile: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#374151',
    marginBottom: 4,
  },
  roleTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    gap: 3,
  },
  roleTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#4F46E5',
  },

  /* SETTINGS MENU ITEM */
  menuScroll: {
    flex: 1,
  },
  menuScrollContent: {
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 16,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 0.7,
    paddingHorizontal: 8,
    marginBottom: 8,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    position: 'relative',
    backgroundColor: 'transparent',
  },
  menuItemActive: {
    backgroundColor: '#F0F3FF',
  },
  activePill: {
    position: 'absolute',
    left: 0,
    top: 6,
    bottom: 6,
    width: 3.5,
    borderRadius: 2,
    backgroundColor: '#596AF0',
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  iconWrapActive: {
    backgroundColor: '#596AF0',
  },
  itemTextContainer: {
    flex: 1,
    ...(Platform.OS === 'ios' ? { minWidth: 0 } : null),
  },
  itemLabel: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#374151',
  },
  itemLabelActive: {
    color: '#1E1B4B',
    fontWeight: '700',
  },
  itemSubtitle: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 1,
  },
  itemSubtitleActive: {
    color: '#596AF0',
    fontWeight: '500',
  },

  /* SIGN OUT & FOOTER */
  footerSafeArea: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEF0F3',
  },
  footerContainer: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    marginBottom: 10,
  },
  logoutIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  logoutTextContainer: {
    flex: 1,
    ...(Platform.OS === 'ios' ? { minWidth: 0 } : null),
  },
  logoutText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#DC2626',
  },
  logoutSubtext: {
    fontSize: 10,
    color: '#EF4444',
  },
  versionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 6,
  },
  versionText: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  versionDot: {
    fontSize: 11,
    color: '#D1D5DB',
  },
  attributionText: {
    fontSize: 11,
    color: '#9CA3AF',
    fontWeight: '500',
  },
});
