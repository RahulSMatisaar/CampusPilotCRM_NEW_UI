import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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

import {
  getEmailTemplates,
  getLeadEmailHistory,
} from '../../../api/emailApi';
import type {
  EmailCommunicationLog,
  EmailTemplate,
} from '../types/email.types';
import type { AppStackParamList } from '../../../navigation/AppStackNavigator';

 type Props = NativeStackScreenProps<AppStackParamList, 'Email'>;

const asArray = (value: unknown): any[] => {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object') {
    const objectValue = value as Record<string, unknown>;
    for (const key of ['items', 'data', 'logs', 'communicationLogs', 'records']) {
      if (Array.isArray(objectValue[key])) return objectValue[key] as any[];
    }
  }
  return [];
};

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

const logText = (log: EmailCommunicationLog) =>
  stripHtml(log.subject || log.message || log.htmlBody || log.body) || 'Email communication';

const logRecipient = (log: EmailCommunicationLog) => {
  const value = log.recipient ?? log.to;
  if (Array.isArray(value)) return value.join(', ');
  return value || '';
};

const formatDate = (value?: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
};

export default function EmailScreen({ navigation, route }: Props) {
  const { leadId, leadEmail, leadName } = route.params;
  const insets = useSafeAreaInsets();

  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [history, setHistory] = useState<EmailCommunicationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    try {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);

      const [templateResponse, historyResponse] = await Promise.all([
        getEmailTemplates(),
        getLeadEmailHistory(leadId),
      ]);

      setTemplates(
        (templateResponse.data ?? []).filter(
          template => template.isActive === true && template.isPublished === true,
        ),
      );

      setHistory(asArray(historyResponse.data) as EmailCommunicationLog[]);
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
  }, [leadId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const visibleHistory = useMemo(() => history.slice(0, 20), [history]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <MaterialIcons name="arrow-back" size={21} color="#111827" />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Email</Text>
          <Text style={styles.headerSubtitle}>Communication Center</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 30 + insets.bottom }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} />
        }
      >
        {!!leadName && (
          <View style={styles.leadCard}>
            <View style={styles.avatar}>
              <MaterialIcons name="person" size={20} color="#596AF0" />
            </View>
            <View style={styles.leadInfo}>
              <Text style={styles.leadName}>{leadName}</Text>
              <Text style={styles.leadEmail}>{leadEmail || 'No email address'}</Text>
            </View>
          </View>
        )}

        {error && (
          <View style={styles.errorBox}>
            <MaterialIcons name="error-outline" size={20} color="#B42318" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" />
            <Text style={styles.loadingText}>Loading emails...</Text>
          </View>
        ) : (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Email History</Text>
              <Text style={styles.sectionCount}>{history.length}</Text>
            </View>

            {visibleHistory.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialIcons name="mail-outline" size={28} color="#9CA3AF" />
                <Text style={styles.emptyTitle}>No emails yet</Text>
                <Text style={styles.emptyText}>
                  Emails sent to this lead will appear here.
                </Text>
              </View>
            ) : (
              <View style={styles.historyList}>
                {visibleHistory.map((item, index) => (
                  <View key={item.id || item.communicationLogId || String(index)} style={styles.historyCard}>
                    <View style={styles.historyTop}>
                      <View style={styles.historyIcon}>
                        <MaterialIcons name="email" size={17} color="#596AF0" />
                      </View>
                      <View style={styles.historyMain}>
                        <Text style={styles.historySubject} numberOfLines={1}>
                          {logText(item)}
                        </Text>
                        <Text style={styles.historyRecipient} numberOfLines={1}>
                          {logRecipient(item)}
                        </Text>
                      </View>
                      <Text style={styles.historyDate}>
                        {formatDate(item.sentAt || item.createdAt)}
                      </Text>
                    </View>
                    {!!(item.message || item.htmlBody || item.body) && (
                      <Text style={styles.historyPreview} numberOfLines={2}>
                        {stripHtml(item.message || item.htmlBody || item.body)}
                      </Text>
                    )}
                    {!!item.status && (
                      <Text style={styles.historyStatus}>{String(item.status)}</Text>
                    )}
                  </View>
                ))}
              </View>
            )}

            <View style={[styles.sectionHeader, styles.templatesHeader]}>
              <Text style={styles.sectionTitle}>Select Template</Text>
              <Text style={styles.sectionCount}>{templates.length}</Text>
            </View>

            {templates.length === 0 ? (
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>No templates available</Text>
                <Text style={styles.emptyText}>
                  There are currently no active and published email templates.
                </Text>
              </View>
            ) : (
              <View style={styles.templateList}>
                {templates.map(template => (
                  <TouchableOpacity
                    key={template.id}
                    style={styles.templateCard}
                    activeOpacity={0.8}
                    onPress={() =>
                      navigation.navigate('EmailPreview', {
                        leadId,
                        leadEmail,
                        templateId: template.id,
                        templateName: template.templateName,
                      })
                    }
                  >
                    <View style={styles.templateIcon}>
                      <MaterialIcons name="mail-outline" size={20} color="#596AF0" />
                    </View>
                    <View style={styles.templateMain}>
                      <Text style={styles.templateName} numberOfLines={1}>
                        {template.templateName}
                      </Text>
                      {!!template.subject && (
                        <Text style={styles.templateSubject} numberOfLines={1}>
                          {template.subject}
                        </Text>
                      )}
                      <Text style={styles.templateBody} numberOfLines={2}>
                        {stripHtml(template.templateBody) || 'Email template'}
                      </Text>
                    </View>
                    <MaterialIcons name="chevron-right" size={22} color="#9CA3AF" />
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
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF',
    paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#E5E7EB',
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTextWrap: { marginLeft: 4 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#111827' },
  headerSubtitle: { marginTop: 1, fontSize: 11, color: '#6B7280' },
  content: { padding: 16 },
  leadCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14,
    padding: 13, borderWidth: 1, borderColor: '#E8EAF1', marginBottom: 16,
  },
  avatar: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' },
  leadInfo: { flex: 1, marginLeft: 11 },
  leadName: { fontSize: 14, fontWeight: '800', color: '#111827' },
  leadEmail: { marginTop: 3, fontSize: 12, color: '#6B7280' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FEF3F2', borderRadius: 12, padding: 12, marginBottom: 16 },
  errorText: { flex: 1, color: '#B42318', fontSize: 12, fontWeight: '600' },
  center: { paddingVertical: 45, alignItems: 'center' },
  loadingText: { marginTop: 9, color: '#6B7280', fontSize: 12 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 9 },
  sectionTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: '#111827' },
  sectionCount: { minWidth: 24, textAlign: 'center', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 10, backgroundColor: '#EEF0FF', color: '#596AF0', fontSize: 10, fontWeight: '800' },
  templatesHeader: { marginTop: 22 },
  historyList: { gap: 9 },
  historyCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 13, borderWidth: 1, borderColor: '#E8EAF1' },
  historyTop: { flexDirection: 'row', alignItems: 'center' },
  historyIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' },
  historyMain: { flex: 1, marginLeft: 9, marginRight: 8 },
  historySubject: { fontSize: 13, fontWeight: '800', color: '#111827' },
  historyRecipient: { marginTop: 3, fontSize: 10, color: '#6B7280' },
  historyDate: { maxWidth: 95, fontSize: 9, color: '#9CA3AF', textAlign: 'right' },
  historyPreview: { marginTop: 9, fontSize: 11, lineHeight: 17, color: '#697080' },
  historyStatus: { marginTop: 8, alignSelf: 'flex-start', fontSize: 9, fontWeight: '800', color: '#596AF0', textTransform: 'uppercase' },
  emptyBox: { backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E8EAF1', padding: 24, alignItems: 'center' },
  emptyTitle: { marginTop: 7, fontSize: 13, fontWeight: '800', color: '#374151' },
  emptyText: { marginTop: 5, textAlign: 'center', fontSize: 11, lineHeight: 16, color: '#9CA3AF' },
  templateList: { gap: 9 },
  templateCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E8EAF1', padding: 13 },
  templateIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center' },
  templateMain: { flex: 1, marginLeft: 11, marginRight: 8 },
  templateName: { fontSize: 13, fontWeight: '800', color: '#111827' },
  templateSubject: { marginTop: 3, fontSize: 10, color: '#596AF0', fontWeight: '700' },
  templateBody: { marginTop: 4, fontSize: 11, lineHeight: 16, color: '#697080' },
});
