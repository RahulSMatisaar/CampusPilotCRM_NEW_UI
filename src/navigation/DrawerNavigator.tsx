import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import {
  createDrawerNavigator,
  DrawerContentComponentProps,
} from '@react-navigation/drawer';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import type { AppDispatch, RootState } from '../store';
import { logoutApi } from '../api/authApi';
import { mobileCallingSession } from '../modules/calling/services/mobileCallingSession';
import { CacheManager } from '../services/cache';
import { logout } from '../store/slices/authSlice';
import LogoutSheet from '../modules/auth/screens/LogoutSheet';

import BottomTabNavigator from './BottomTabNavigator';
import DashboardScreen from '../modules/dashboard/screens/DashboardScreen';
import ActivitiesScreen from '../modules/activities/screens/ActivitiesScreen';
import CalendarScreen from '../modules/calendar/screens/CalendarScreen';
import AnalyticsScreen from '../modules/analytics/screens/AnalyticsScreen';
import SettingsScreen from '../modules/settings/screens/SettingsScreen';

const SCREEN_WIDTH = Dimensions.get('window').width;

const Drawer = createDrawerNavigator();

interface MenuItemConfig {
  id: string;
  label: string;
  subtitle: string;
  iconType: 'material' | 'community';
  iconName: string;
  badge?: string;
  badgeColor?: string;
  accentColor?: string;
}

interface MenuSection {
  title: string;
  items: MenuItemConfig[];
}

const MENU_SECTIONS: MenuSection[] = [
  {
    title: 'WORKSPACE',
    items: [
      {
        id: 'Dashboard',
        label: 'Dashboard',
        subtitle: 'Overview & daily metrics',
        iconType: 'material',
        iconName: 'dashboard',
      },
      {
        id: 'Leads',
        label: 'Leads',
        subtitle: 'Pipeline & inquiries',
        iconType: 'material',
        iconName: 'groups',
        badge: 'Core',
        badgeColor: '#EEF2FF',
      },
      {
        id: 'WhatsApp',
        label: 'WhatsApp',
        subtitle: 'Chats & communication',
        iconType: 'community',
        iconName: 'whatsapp',
        accentColor: '#25D366',
      },
      {
        id: 'Activities',
        label: 'Follow-ups',
        subtitle: 'Tasks & scheduled calls',
        iconType: 'material',
        iconName: 'event-available',
      },
      {
        id: 'Calendar',
        label: 'Calendar',
        subtitle: 'Schedule & agenda',
        iconType: 'material',
        iconName: 'calendar-month',
      },
    ],
  },
  {
    title: 'INSIGHTS & REPORTS',
    items: [
      {
        id: 'Analytics',
        label: 'Analytics',
        subtitle: 'Performance & conversions',
        iconType: 'material',
        iconName: 'insights',
      },
    ],
  },
  {
    title: 'PREFERENCES',
    items: [
      {
        id: 'Settings',
        label: 'Settings',
        subtitle: 'Call permissions & cache',
        iconType: 'material',
        iconName: 'settings',
      },
    ],
  },
];

function getInitials(name?: string): string {
  if (!name || !name.trim()) return 'CR';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function CustomDrawerContent(props: DrawerContentComponentProps) {
  const dispatch = useDispatch<AppDispatch>();
  const insets = useSafeAreaInsets();
  const [logoutVisible, setLogoutVisible] = useState(false);

  const user = useSelector((state: RootState) => state.auth.user);
  const refreshToken = useSelector((state: RootState) => state.auth.refreshToken);

  const userName = user?.fullName || user?.username || 'Counselor';
  const userEmail = user?.email || 'counselor@campuspilot.in';
  const userRole =
    user?.roles && user.roles.length > 0 ? user.roles[0] : 'Admissions Counselor';
  const userInitials = getInitials(userName);

  // Compute the currently active screen/item
  const currentDrawerRoute = props.state.routes[props.state.index]?.name;
  let activeItemId = currentDrawerRoute;

  if (currentDrawerRoute === 'Home') {
    const homeRoute = props.state.routes[props.state.index];
    const homeState = homeRoute?.state;
    if (homeState && typeof homeState.index === 'number' && homeState.routes) {
      activeItemId = homeState.routes[homeState.index]?.name || 'Leads';
    } else {
      activeItemId = 'Leads';
    }
  }

  const handleNavigate = (targetId: string) => {
    switch (targetId) {
      case 'Dashboard':
        props.navigation.navigate('Dashboard');
        break;
      case 'Leads':
        props.navigation.navigate('Home', { screen: 'Leads' });
        break;
      case 'WhatsApp':
        props.navigation.navigate('Home', { screen: 'WhatsApp' });
        break;
      case 'Activities':
        props.navigation.navigate('Activities');
        break;
      case 'Calendar':
        props.navigation.navigate('Calendar');
        break;
      case 'Analytics':
        props.navigation.navigate('Analytics');
        break;
      case 'Settings':
        props.navigation.navigate('Settings');
        break;
      default:
        break;
    }
    props.navigation.closeDrawer();
  };

  const handleLogout = async () => {
    try {
      // Stop routing web "Call" clicks to this phone
      await mobileCallingSession.stop({
        unregister: true,
      });

      if (refreshToken) {
        await logoutApi(refreshToken);
      }
    } catch (error) {
      console.log('Logout API Error:', error);
    } finally {
      CacheManager.clearAll();
      setLogoutVisible(false);
      dispatch(logout());
    }
  };

  return (
    <View style={styles.container}>
      {/* HEADER SECTION */}
      <SafeAreaView edges={['top']} style={styles.headerSafeArea}>
        {/* Brand Bar */}
        <View style={styles.brandRow}>
          <View style={styles.brandLeft}>
            <View style={styles.logoBadge}>
              <MaterialIcons name="school" size={20} color="#FFFFFF" />
            </View>
            <View style={styles.brandTextContainer}>
              <View style={styles.brandTitleRow}>
                <Text style={styles.brandTitle}>LeadNest</Text>
                <View style={styles.crmBadge}>
                  <Text style={styles.crmBadgeText}>CRM</Text>
                </View>
              </View>
              <Text style={styles.brandSubtitle}>CampusPilot Edition</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => props.navigation.closeDrawer()}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <MaterialIcons name="close" size={20} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* User Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{userInitials}</Text>
            </View>
            <View style={styles.onlineDot} />
          </View>

          <View style={styles.profileInfo}>
            <Text style={styles.userName} numberOfLines={1}>
              {userName}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {userEmail}
            </Text>

            <View style={styles.roleTag}>
              <MaterialIcons name="verified-user" size={11} color="#4F46E5" />
              <Text style={styles.roleTagText} numberOfLines={1}>
                {userRole}
              </Text>
            </View>
          </View>
        </View>
      </SafeAreaView>

      {/* DRAWER MENU ITEMS */}
      <ScrollView
        style={styles.menuScroll}
        contentContainerStyle={styles.menuScrollContent}
        showsVerticalScrollIndicator={false}
      >
        {MENU_SECTIONS.map((section, sectionIdx) => (
          <View key={section.title} style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>{section.title}</Text>

            {section.items.map((item) => {
              const isActive = activeItemId === item.id;

              return (
                <TouchableOpacity
                  key={item.id}
                  style={[
                    styles.menuItem,
                    isActive && styles.menuItemActive,
                  ]}
                  activeOpacity={0.75}
                  onPress={() => handleNavigate(item.id)}
                >
                  {/* Left Active Indicator Bar */}
                  {isActive && <View style={styles.activePill} />}

                  {/* Item Icon */}
                  <View
                    style={[
                      styles.iconWrap,
                      isActive && styles.iconWrapActive,
                      !isActive && item.accentColor
                        ? { backgroundColor: '#F0FDF4' }
                        : null,
                    ]}
                  >
                    {item.iconType === 'community' ? (
                      <MaterialCommunityIcons
                        name={item.iconName as any}
                        size={20}
                        color={
                          isActive
                            ? '#FFFFFF'
                            : item.accentColor || '#6B7280'
                        }
                      />
                    ) : (
                      <MaterialIcons
                        name={item.iconName as any}
                        size={20}
                        color={isActive ? '#FFFFFF' : '#6B7280'}
                      />
                    )}
                  </View>

                  {/* Item Label & Subtitle */}
                  <View style={styles.itemTextContainer}>
                    <View style={styles.itemTitleRow}>
                      <Text
                        style={[
                          styles.itemLabel,
                          isActive && styles.itemLabelActive,
                        ]}
                      >
                        {item.label}
                      </Text>

                      {item.badge && !isActive && (
                        <View
                          style={[
                            styles.itemBadge,
                            item.badgeColor
                              ? { backgroundColor: item.badgeColor }
                              : null,
                          ]}
                        >
                          <Text style={styles.itemBadgeText}>{item.badge}</Text>
                        </View>
                      )}
                    </View>

                    <Text
                      style={[
                        styles.itemSubtitle,
                        isActive && styles.itemSubtitleActive,
                      ]}
                      numberOfLines={1}
                    >
                      {item.subtitle}
                    </Text>
                  </View>

                  {/* Right Chevron */}
                  <MaterialIcons
                    name="chevron-right"
                    size={18}
                    color={isActive ? '#596AF0' : '#D1D5DB'}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        ))}

        {/* TELEPHONY / CALL STATUS MINI CARD */}
        <TouchableOpacity
          style={styles.telephonyCard}
          activeOpacity={0.8}
          onPress={() => handleNavigate('Settings')}
        >
          <View style={styles.telephonyIconBox}>
            <MaterialIcons name="phone-in-talk" size={18} color="#16A34A" />
          </View>
          <View style={styles.telephonyInfo}>
            <View style={styles.telephonyTitleRow}>
              <Text style={styles.telephonyTitle}>Dialer & Call Logger</Text>
              <View style={styles.telephonyStatusDot} />
            </View>
            <Text style={styles.telephonySubtitle}>
              Active • Tap to view call permissions
            </Text>
          </View>
        </TouchableOpacity>
      </ScrollView>

      {/* FOOTER & LOGOUT */}
      <SafeAreaView edges={['bottom']} style={styles.footerSafeArea}>
        <View style={styles.footerContainer}>
          {/* Logout Button */}
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={() => setLogoutVisible(true)}
            activeOpacity={0.7}
          >
            <View style={styles.logoutIconBox}>
              <MaterialIcons name="logout" size={18} color="#DC2626" />
            </View>
            <View style={styles.logoutTextContainer}>
              <Text style={styles.logoutText}>Sign Out</Text>
              <Text style={styles.logoutSubtext}>End active session</Text>
            </View>
            <MaterialIcons name="chevron-right" size={18} color="#F87171" />
          </TouchableOpacity>

          {/* Version & Attribution */}
          <View style={styles.versionRow}>
            <Text style={styles.versionText}>LeadNest v1.1.0</Text>
            <Text style={styles.versionDot}>•</Text>
            <Text style={styles.attributionText}>CampusPilot CRM</Text>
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
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerStyle: {
          width: Math.min(SCREEN_WIDTH * 0.84, 340),
          backgroundColor: '#FFFFFF',
        },
        swipeEdgeWidth: 80,
        overlayColor: 'rgba(15, 23, 42, 0.45)',
      }}
    >
      <Drawer.Screen
        name="Home"
        component={BottomTabNavigator}
        options={{ headerShown: false }}
      />
      <Drawer.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ headerShown: false }}
      />
      <Drawer.Screen
        name="Activities"
        component={ActivitiesScreen}
        options={{ headerShown: false }}
      />
      <Drawer.Screen
        name="Calendar"
        component={CalendarScreen}
        options={{ headerShown: false }}
      />
      <Drawer.Screen
        name="Analytics"
        component={AnalyticsScreen}
        options={{ headerShown: false }}
      />
      <Drawer.Screen
        name="Settings"
        component={SettingsScreen}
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

  /* HEADER */
  headerSafeArea: {
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F3',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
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

  /* MENU LIST */
  menuScroll: {
    flex: 1,
  },
  menuScrollContent: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 16,
  },
  sectionContainer: {
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
    letterSpacing: 0.7,
    paddingHorizontal: 8,
    marginBottom: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginBottom: 2,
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
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  iconWrapActive: {
    backgroundColor: '#596AF0',
  },
  itemTextContainer: {
    flex: 1,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingRight: 6,
  },
  itemLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  itemLabelActive: {
    color: '#1E1B4B',
    fontWeight: '700',
  },
  itemBadge: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 4,
  },
  itemBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#4F46E5',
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

  /* TELEPHONY MINI CARD */
  telephonyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    marginTop: 4,
    marginBottom: 8,
  },
  telephonyIconBox: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  telephonyInfo: {
    flex: 1,
  },
  telephonyTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  telephonyTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
  },
  telephonyStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#16A34A',
    marginLeft: 6,
  },
  telephonySubtitle: {
    fontSize: 10,
    color: '#16A34A',
    marginTop: 1,
  },

  /* FOOTER */
  footerSafeArea: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEF0F3',
  },
  footerContainer: {
    paddingHorizontal: 14,
    paddingTop: 10,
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
