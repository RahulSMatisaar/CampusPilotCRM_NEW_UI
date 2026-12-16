import React, {
  useCallback,
  useEffect,
  useState,
} from 'react';
import {
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { getEmailTemplates } from '../../../api/emailApi';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import type { EmailTemplate } from '../types/email.types';
import type { AppStackParamList } from '../../../navigation/AppStackNavigator';
import { EmailTemplateListSkeleton } from '../../../components/skeleton';

type Props = NativeStackScreenProps<AppStackParamList, 'Email'>;

const isIos = Platform.OS === 'ios';
const iosMaxFont = isIos ? 1.25 : undefined;
const iosSmallMaxFont = isIos ? 1.2 : undefined;
const iosBackHitSlop = isIos ? { top: 6, bottom: 6, left: 6, right: 6 } : undefined;

const stripHtml = (value?: string | null) =>
  (value ?? '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

export default function EmailScreen({
  navigation,
  route,
}: Props) {
  const { leadId, leadEmail, leadName } = route.params;
  const insets = useSafeAreaInsets();

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    try {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);

      const templateResponse = await getEmailTemplates();

      setTemplates(
        (templateResponse.data ?? []).filter(
          template =>
            template.isActive === true &&
            template.isPublished === true,
        ),
      );
    } catch (err: any) {
      console.error('[EmailScreen] Failed to load email data:', err);
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to load email information.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
          hitSlop={iosBackHitSlop}
          accessibilityRole={isIos ? 'button' : undefined}
          accessibilityLabel={isIos ? 'Go back' : undefined}
        >
          <MaterialIcons
            name="arrow-back"
            size={21}
            color="#111827"
          />
        </TouchableOpacity>
        <View style={[styles.headerTextWrap, isIos && styles.flexChild]}>
          <Text
            style={styles.headerTitle}
            maxFontSizeMultiplier={iosMaxFont}
          >
            Email
          </Text>
          <Text
            style={styles.headerSubtitle}
            maxFontSizeMultiplier={iosSmallMaxFont}
          >
            Communication Center
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: 30 + insets.bottom },
        ]}
        contentInsetAdjustmentBehavior={isIos ? 'never' : undefined}
        keyboardDismissMode={isIos ? 'on-drag' : undefined}
        keyboardShouldPersistTaps={isIos ? 'handled' : undefined}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={isIos ? '#596AF0' : undefined}
          />
        }
      >
        {!!leadName && (
          <View style={[styles.leadCard, isIos && styles.iosCardShadow]}>
            <View style={styles.avatar}>
              <MaterialIcons
                name="person"
                size={20}
                color="#596AF0"
              />
            </View>
            <View style={[styles.leadInfo, isIos && styles.minWidthZero]}>
              <Text
                style={styles.leadName}
                maxFontSizeMultiplier={iosMaxFont}
              >
                {leadName}
              </Text>
              <Text
                style={styles.leadEmail}
                maxFontSizeMultiplier={iosMaxFont}
              >
                {leadEmail || 'No email address'}
              </Text>
            </View>
          </View>
        )}

        {error && (
          <View style={styles.errorBox}>
            <MaterialIcons
              name="error-outline"
              size={20}
              color="#B42318"
            />
            <Text
              style={styles.errorText}
              maxFontSizeMultiplier={iosMaxFont}
            >
              {error}
            </Text>
          </View>
        )}

        {loading ? (
          <EmailTemplateListSkeleton count={4} />
        ) : (
          <>
            <View style={styles.sectionHeader}>
              <Text
                style={styles.sectionTitle}
                maxFontSizeMultiplier={iosMaxFont}
              >
                Select Template
              </Text>
              <Text
                style={[styles.sectionCount, isIos && styles.tabularNums]}
                maxFontSizeMultiplier={iosSmallMaxFont}
              >
                {templates.length}
              </Text>
            </View>

            {templates.length === 0 ? (
              <View style={[styles.emptyBox, isIos && styles.iosCardShadow]}>
                <Text
                  style={styles.emptyTitle}
                  maxFontSizeMultiplier={iosMaxFont}
                >
                  No templates available
                </Text>
                <Text
                  style={styles.emptyText}
                  maxFontSizeMultiplier={iosSmallMaxFont}
                >
                  There are currently no active and
                  published email templates.
                </Text>
              </View>
            ) : (
              <View style={styles.templateList}>
                {templates.map(template => (
                  <TouchableOpacity
                    key={template.id}
                    style={[styles.templateCard, isIos && styles.iosCardShadow]}
                    activeOpacity={0.8}
                    accessibilityRole={isIos ? 'button' : undefined}
                    accessibilityLabel={isIos ? template.templateName : undefined}
                    onPress={() => {
                      void trackGoogleAnalyticsEvent('email_template_selected');
                      navigation.navigate(
                        'EmailPreview',
                        {
                          leadId,
                          leadEmail,
                          templateId: template.id,
                          templateName:
                            template.templateName,
                        },
                      );
                    }}
                  >
                    <View style={styles.templateIcon}>
                      <MaterialIcons
                        name="mail-outline"
                        size={20}
                        color="#596AF0"
                      />
                    </View>
                    <View style={[styles.templateMain, isIos && styles.minWidthZero]}>
                      <Text
                        style={styles.templateName}
                        numberOfLines={1}
                        maxFontSizeMultiplier={iosMaxFont}
                      >
                        {template.templateName}
                      </Text>
                      {!!template.subject && (
                        <Text
                          style={styles.templateSubject}
                          numberOfLines={1}
                          maxFontSizeMultiplier={iosSmallMaxFont}
                        >
                          {template.subject}
                        </Text>
                      )}
                      <Text
                        style={styles.templateBody}
                        numberOfLines={2}
                        maxFontSizeMultiplier={iosMaxFont}
                      >
                        {stripHtml(template.templateBody) ||
                          'Email template'}
                      </Text>
                    </View>
                    <MaterialIcons
                      name="chevron-right"
                      size={22}
                      color="#9CA3AF"
                    />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: { marginLeft: 4 },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
  },
  headerSubtitle: {
    marginTop: 1,
    fontSize: 11,
    color: '#6B7280',
  },
  content: { padding: 16 },
  leadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    marginBottom: 16,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leadInfo: { flex: 1, marginLeft: 11 },
  leadName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#111827',
  },
  leadEmail: {
    marginTop: 3,
    fontSize: 12,
    color: '#6B7280',
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF3F2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    flex: 1,
    color: '#B42318',
    fontSize: 12,
    fontWeight: '600',
  },
  center: { paddingVertical: 45, alignItems: 'center' },
  loadingText: {
    marginTop: 9,
    color: '#6B7280',
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 9,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#111827',
  },
  sectionCount: {
    minWidth: 24,
    textAlign: 'center',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: '#EEF0FF',
    color: '#596AF0',
    fontSize: 10,
    fontWeight: '800',
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    padding: 24,
    alignItems: 'center',
  },
  emptyTitle: {
    marginTop: 7,
    fontSize: 13,
    fontWeight: '800',
    color: '#374151',
  },
  emptyText: {
    marginTop: 5,
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 16,
    color: '#9CA3AF',
  },
  templateList: { gap: 9 },
  templateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    padding: 13,
  },
  templateIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateMain: {
    flex: 1,
    marginLeft: 11,
    marginRight: 8,
  },
  templateName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#111827',
  },
  templateSubject: {
    marginTop: 3,
    fontSize: 10,
    color: '#596AF0',
    fontWeight: '700',
  },
  templateBody: {
    marginTop: 4,
    fontSize: 11,
    lineHeight: 16,
    color: '#697080',
  },
  flexChild: {
    flex: 1,
    minWidth: 0,
  },
  minWidthZero: {
    minWidth: 0,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  iosCardShadow: {
    shadowColor: '#111827',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
  },
});