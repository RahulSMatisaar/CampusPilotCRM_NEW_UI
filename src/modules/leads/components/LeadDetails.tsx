import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Modal from '../../../components/TrackedModal';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useRole } from '../../../roles/useRole';

import { store } from '../../../store';
import { trackAnalyticsEvent } from '../../../analytics/mixpanelAnalytics';
import { formatLeadAge, leadCreatedAt } from '../utils/leadValidation';
import { showToast } from '../../../components/Toast';
import {
  getLeadDropdowns,
  getMatchingCounsellors,
  referLead,
  getOwnershipHistory,
  getLookupDropdown,
  getLeadTimeline,
  createLeadCommunicationNote,
  DropdownOption,
  DropdownResponse,
  MatchingCounsellor,
  OwnershipHistory,
} from '../../../api/leadApi';


interface Props {
  lead: any;
  authUserId?: number;
  onStatusChanged?: () => void;
  showAgeMetricsModal?: boolean;
  onCloseAgeMetricsModal?: () => void;
  showOwnerHistoryModal?: boolean;
  onCloseOwnerHistoryModal?: () => void;
  onInputFocus?: (target: TextInput | null, extraBottom?: number) => void;
  children?: React.ReactNode;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const cleanName = (v: any): string =>
  String(v ?? '').replace(/\s+/g, ' ').trim();

const pickFirst = (...values: any[]) =>
  values.find(
    v => v !== undefined && v !== null && v !== '',
  );

const nameFromList = (
  list: DropdownOption[] | null | undefined,
  id: any,
): string => {
  if (!Array.isArray(list) || id == null || id === '') {
    return '';
  }

  const found = list.find(
    (o: any) => String(o.id ?? o.Id ?? o.documentTypeId ?? o.DocumentTypeId) === String(id),
  ) as any;

  return found ? cleanName(found.name ?? found.Name ?? found.label ?? found.Label) : '';
};

const timePart = (d: Date): string => {
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${m} ${h >= 12 ? 'PM' : 'AM'}`;
};

const formatDateTime = (iso: any): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}, ${timePart(d)}`;
};

const formatLastActivity = (iso: any): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  return sameDay
    ? timePart(d)
    : `${MONTHS[d.getMonth()]} ${d.getDate()}, ${timePart(d)}`;
};

const percentText = (v: any): string =>
  v == null || v === '' || Number(v) === 0
    ? ''
    : `${Number(v)}%`;

const scoreText = (v: any): string =>
  v == null || v === '' || Number(v) === 0
    ? ''
    : String(v);

export default function LeadDetails({
  lead,
  authUserId,
  onStatusChanged,
  showAgeMetricsModal = false,
  onCloseAgeMetricsModal,
  showOwnerHistoryModal = false,
  onCloseOwnerHistoryModal,
  onInputFocus,
  children,
}: Props) {
  const isAdmin = useRole() === 'admin';
  const insets = useSafeAreaInsets();
  const reassignCommentInputRef = useRef<TextInput | null>(null);
  const communicationNoteInputRef = useRef<TextInput | null>(null);
  const DetailItem = ({
    icon,
    label,
    value,
  }: {
    icon: string;
    label: string;
    value: any;
  }) => (
    <View style={styles.item}>
      <View style={styles.iconBox}>
        <MaterialIcons
          name={icon}
          size={17}
          color="#596AF0"
        />
      </View>

      <View style={styles.itemContent}>
        <Text
          style={styles.label}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
        >
          {label}
        </Text>

        <Text
          style={[styles.value, Platform.OS === 'ios' && styles.tabularNums]}
          numberOfLines={3}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {value || '--'}
        </Text>
      </View>
    </View>
  );

  const [openPicker, setOpenPicker] =
    useState<'owner' | null>(null);

  const [
    selectedOwnerId,
    setSelectedOwnerId,
  ] = useState<number | null>(
    lead?.leadJourney?.leadOwnerId ?? null,
  );

  const [
    selectedOwnerName,
    setSelectedOwnerName,
  ] = useState<string>(
    lead?.leadJourney?.leadOwnerName ?? '',
  );

  const [counsellors, setCounsellors] =
    useState<MatchingCounsellor[]>([]);

  const [loadingOwners, setLoadingOwners] =
    useState(false);
  const [ownerSearch, setOwnerSearch] = useState('');
  const filteredCounsellors = useMemo(() => {
    const query = ownerSearch.trim().toLowerCase();
    if (!query) return counsellors;
    return counsellors.filter(owner =>
      String(owner.name ?? '').toLowerCase().includes(query),
    );
  }, [counsellors, ownerSearch]);
  const [reassignComment, setReassignComment] = useState('');
  const [communicationNote, setCommunicationNote] = useState('');
  const [savingCommunicationNote, setSavingCommunicationNote] = useState(false);

  const [allDropdowns, setAllDropdowns] =
    useState<DropdownResponse | null>(null);

  const [districtName, setDistrictName] =
    useState<string>('');

  const [ownership, setOwnership] =
    useState<OwnershipHistory | null>(null);

  const [
    timelineLastActivity,
    setTimelineLastActivity,
  ] = useState<string | null>(null);

  const [saving, setSaving] =
    useState(false);

  useEffect(() => {
    (async () => {
      try {
        const dropdowns =
          await getLeadDropdowns();
        setAllDropdowns(dropdowns);
      } catch (e) {
        console.log(
          '[LeadDetails] load dropdowns failed',
          e,
        );
      }
    })();
  }, []);

  useEffect(() => {
    setSelectedOwnerId(
      lead?.leadJourney?.leadOwnerId ?? null,
    );

    setSelectedOwnerName(
      lead?.leadJourney?.leadOwnerName ?? '',
    );
  }, [
    lead?.leadJourney?.leadOwnerId,
    lead?.leadJourney?.leadOwnerName,
  ]);

  useEffect(() => {
    if (lead?.districtName) {
      setDistrictName(cleanName(lead.districtName));
      return;
    }

    if (!lead?.stateId || !lead?.districtId) {
      setDistrictName('');
      return;
    }

    let alive = true;

    (async () => {
      const list = await getLookupDropdown(
        'District',
        lead.stateId,
      );

      if (alive) {
        setDistrictName(
          nameFromList(list, lead.districtId),
        );
      }
    })();

    return () => {
      alive = false;
    };
  }, [
    lead?.districtName,
    lead?.stateId,
    lead?.districtId,
  ]);

  const handleAddCommunicationNote = async () => {
    const note = communicationNote.trim();
    const createdBy = Number(authUserId ?? store.getState().auth.user?.loginId);
    if (!note) { showToast('Enter a communication note'); return; }
    if (!createdBy) { showToast('Unable to identify user session'); return; }
    setSavingCommunicationNote(true);
    try {
      await createLeadCommunicationNote({ leadId: Number(lead.id), note, createdBy });
      setCommunicationNote('');
      showToast('Communication note added');
      onStatusChanged?.();
    } catch (error: any) {
      showToast(error?.response?.data?.message ?? error?.message ?? 'Unable to add communication note');
    } finally { setSavingCommunicationNote(false); }
  };

  useEffect(() => {
    if (!lead?.id) return;

    let alive = true;

    (async () => {
      try {
        const history =
          await getOwnershipHistory(lead.id);

        if (alive) setOwnership(history);
      } catch (e: any) {
        console.log(
          '[LeadDetails] ownership history failed',
          e?.response?.status,
          e?.response?.data?.message ??
            e?.message,
        );

        if (alive) setOwnership(null);
      }
    })();

    return () => {
      alive = false;
    };
  }, [lead?.id, lead?.leadJourney?.leadOwnerId]);

  const leadLastActivity = pickFirst(
    lead?.lastActivityAt,
    lead?.lastActivityDate,
    lead?.lastActivityOn,
    lead?.lastActivity,
  );

  useEffect(() => {
    if (leadLastActivity || !lead?.id) {
      setTimelineLastActivity(null);
      return;
    }

    let alive = true;

    (async () => {
      try {
        const res = await getLeadTimeline({
          leadId: String(lead.id),
        });

        const d: any = res.data;
        const list: any[] = Array.isArray(d)
          ? d
          : Array.isArray(d?.data)
            ? d.data
            : Array.isArray(d?.items)
              ? d.items
              : [];

        let newest: string | null = null;
        let newestMs = 0;

        for (const item of list) {
          const ms = new Date(
            item?.activityDate,
          ).getTime();

          if (!isNaN(ms) && ms > newestMs) {
            newestMs = ms;
            newest = item.activityDate;
          }
        }

        if (alive) setTimelineLastActivity(newest);
      } catch {
        if (alive) setTimelineLastActivity(null);
      }
    })();

    return () => {
      alive = false;
    };
  }, [lead?.id, leadLastActivity]);

  const ownerDirty = useMemo(() => {
    const originalOwnerId = Number(
      lead?.leadJourney?.leadOwnerId ?? 0,
    );

    return (
      selectedOwnerId != null &&
      Number(selectedOwnerId) !==
        originalOwnerId
    );
  }, [
    selectedOwnerId,
    lead?.leadJourney?.leadOwnerId,
  ]);

  const isDirty = ownerDirty;

  const openOwnerPicker = async () => {
    if (!isAdmin) {
      showToast('Only Admin users can reassign leads');
      return;
    }

    setOwnerSearch('');
    setOpenPicker('owner');
    setLoadingOwners(true);

    try {
      const list =
        await getMatchingCounsellors(
          lead.id,
        );

      setCounsellors(list);
    } catch (e: any) {
      console.log(
        '[LeadDetails] load counselors failed',
        e?.response?.status,
        e?.response?.data?.message ??
          e?.message,
      );

      setCounsellors([]);

      showToast(
        e?.response?.data?.message ??
          'Unable to load counselors',
      );
    } finally {
      setLoadingOwners(false);
    }
  };

  const handleSave = async () => {
    if (!isDirty || saving) return;
    if (ownerDirty && !isAdmin) {
      showToast('Only Admin users can reassign leads');
      return;
    }

    setSaving(true);

    let ownerSaved = false;
    let ownerMessage = '';

    try {
      if (ownerDirty) {
        try {
          const response = await referLead({
            leadId: String(lead.id),
            leadOwnerId:
              Number(selectedOwnerId),
            previousLeadOwnerId:
              Number(
                lead?.leadJourney
                  ?.leadOwnerId ?? 0,
              ) || 0,
            comment: reassignComment.trim(),
          });

          ownerSaved = true;
          void trackAnalyticsEvent('Lead Assigned');
          setReassignComment('');
          ownerMessage =
            response?.data?.message ??
            'Lead owner updated successfully';
        } catch (err: any) {
          const errorMsg =
            err?.response?.data?.message ??
            err?.message ??
            'Failed to reassign lead';
          console.log(
            '[LeadDetails] referLead ERROR =>',
            err?.response?.status,
            errorMsg,
          );
          showToast(errorMsg);

          setSelectedOwnerId(
            lead?.leadJourney
              ?.leadOwnerId ?? null,
          );
          setSelectedOwnerName(
            lead?.leadJourney
              ?.leadOwnerName ?? '',
          );
        }
      }

      if (ownerSaved) {
        showToast(ownerMessage);
        onStatusChanged?.();
      }
    } finally {
      setSaving(false);
    }
  };

  const ageText = formatLeadAge(leadCreatedAt(lead), lead?.leadAgeInDays);

  const lastActivityText =
    formatLastActivity(
      leadLastActivity ||
        timelineLastActivity ||
        lead?.updatedAt,
    ) || '--';

  const nextFollowUpText =
    formatDateTime(
      lead?.leadJourney?.nextActionAt,
    ) || 'No follow-up scheduled';

  const stateText =
    cleanName(lead?.stateName) ||
    nameFromList(
      allDropdowns?.State?.data,
      lead?.stateId,
    );

  const uniqueSourceText =
    cleanName(
      pickFirst(
        lead?.leadJourney?.uniqueSourceName,
        lead?.uniqueSource,
      ),
    ) ||
    nameFromList(
      allDropdowns?.UniqueSource?.data,
      lead?.leadJourney?.uniqueSourceId,
    );

  const academic = lead?.academic || {};

  const entranceName =
    cleanName(academic.entranceExamName) ||
    nameFromList(
      allDropdowns?.EntranceExam?.data,
      academic.entranceExamId,
    );

  const entranceText = [
    entranceName,
    percentText(academic.entranceExamPercentile),
  ]
    .filter(Boolean)
    .join(' · ');

  const diplomaStreamName =
    cleanName(academic.diplomaStreamName) ||
    nameFromList(
      allDropdowns?.DiplomaStream?.data,
      academic.diplomaStreamId,
    );

  const diplomaText = [
    percentText(academic.diplomaPercentage),
    diplomaStreamName,
  ]
    .filter(Boolean)
    .join(' · ');

  const documentFiles: string[] = (
    Array.isArray(lead?.leadDocuments)
      ? lead.leadDocuments
      : []
  )
    .map((d: any) =>
      cleanName(
        d?.originalFileName ?? d?.fileName,
      ),
    )
    .filter(Boolean);

  const rawSubmittedDocumentTypes = lead?.submittedDocumentTypeIds ?? lead?.SubmittedDocumentTypeIds ?? lead?.documentSubmittedIds ?? lead?.DocumentSubmittedIds ?? lead?.documentsSubmitted ?? lead?.DocumentsSubmitted;
  const submittedDocumentTypeIds: any[] = Array.isArray(rawSubmittedDocumentTypes) ? rawSubmittedDocumentTypes : [];
  const submittedRecords: string[] = submittedDocumentTypeIds
    .map((entry: any) => entry && typeof entry === 'object' ? (entry.documentTypeId ?? entry.DocumentTypeId ?? entry.documentId ?? entry.DocumentId ?? entry.id ?? entry.Id) : entry)
    .map((id: any) =>
      nameFromList(
        allDropdowns?.DocumentSubmitted?.data,
        id,
      ),
    )
    .filter(Boolean);

  const currentOwner = ownership?.currentOwner;
  const currentOwnerName =
    cleanName(currentOwner?.name) ||
    cleanName(
      lead?.leadJourney?.leadOwnerName,
    );

  const previousOwners =
    ownership?.previousOwners ?? [];

  return (
    <View style={styles.container}>
      {/* CONTACT INFORMATION */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="person-outline"
              size={18}
              color="#596AF0"
            />
          </View>

          <View style={Platform.OS === 'ios' ? { flex: 1, minWidth: 0 } : undefined}>
            <Text
              style={styles.sectionTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Contact Information
            </Text>

            <Text
              style={styles.sectionSubtitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Student and parent details
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.grid}>
          <DetailItem
            icon="person-outline"
            label="Student Name"
            value={lead.studentName}
          />

          <DetailItem
            icon="email"
            label="Email"
            value={lead.email}
          />

          <DetailItem
            icon="phone"
            label="Student Mobile"
            value={lead.studentMobile}
          />

          <DetailItem
            icon="phone"
            label="Parent Mobile"
            value={lead.parentMobile}
          />

          <DetailItem
            icon="place"
            label="State"
            value={stateText}
          />

          <DetailItem
            icon="location-on"
            label="District"
            value={districtName}
          />
        </View>
      </View>

      {/* LEAD JOURNEY */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="trending-up"
              size={18}
              color="#596AF0"
            />
          </View>

          <View style={{ flex: 1, minWidth: Platform.OS === 'ios' ? 0 : undefined }}>
            <Text
              style={styles.sectionTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Lead Journey
            </Text>

            <Text
              style={styles.sectionSubtitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Current lead ownership and timeline
            </Text>
          </View>

          {isDirty && (
            <TouchableOpacity
              style={[
                styles.tickButton,
                saving && {
                  opacity: 0.6,
                },
              ]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.8}
              hitSlop={
                Platform.OS === 'ios'
                  ? { top: 6, bottom: 6, left: 6, right: 6 }
                  : undefined
              }
              accessibilityRole="button"
              accessibilityLabel="Save lead owner"
            >
              {saving ? (
                <ActivityIndicator
                  size="small"
                  color="#FFFFFF"
                />
              ) : (
                <MaterialIcons
                  name="check"
                  size={18}
                  color="#FFFFFF"
                />
              )}
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.divider} />

        <View style={styles.grid}>
          {isAdmin ? (
            <TouchableOpacity
              style={[styles.item, Platform.OS === 'ios' && styles.iosItemButton]}
              activeOpacity={0.75}
              onPress={openOwnerPicker}
              accessibilityRole="button"
              accessibilityLabel="Select lead owner"
            >
              <View style={styles.iconBox}>
                <MaterialIcons name="person" size={17} color="#596AF0" />
              </View>
              <View style={styles.itemContent}>
                <Text
                  style={styles.label}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                >
                  Lead Owner
                </Text>
                <View style={styles.valueRow}>
                  <Text
                    style={styles.value}
                    numberOfLines={1}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                  >
                    {selectedOwnerName || '--'}
                  </Text>
                  <MaterialIcons name="arrow-drop-down" size={18} color="#596AF0" />
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <DetailItem icon="person" label="Lead Owner" value={selectedOwnerName} />
          )}

          <DetailItem
            icon="share"
            label="Channel"
            value={
              lead.leadJourney
                ?.channelName
            }
          />

          <DetailItem
            icon="language"
            label="Source"
            value={
              lead.leadJourney?.sourceNames?.join(
                ', ',
              )
            }
          />

          <DetailItem
            icon="share"
            label="Unique Source"
            value={uniqueSourceText}
          />
          
        </View>

        {/* REASSIGN REMARK: shown only after a new owner has been picked */}
        {ownerDirty && (
          <View style={{ marginTop: 12 }}>
            <Text
              style={styles.reassignRemarkLabel}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Remark
            </Text>
            <TextInput
              ref={Platform.OS === 'ios' ? reassignCommentInputRef : undefined}
              value={reassignComment}
              onChangeText={setReassignComment}
              onFocus={
                Platform.OS === 'ios'
                  ? () => onInputFocus?.(reassignCommentInputRef.current, 24)
                  : undefined
              }
              placeholder="Enter remark"
              placeholderTextColor={Platform.OS === 'ios' ? '#9AA0AE' : undefined}
              multiline
              maxLength={1000}
              textAlignVertical="top"
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              style={styles.reassignRemarkInput}
            />
          </View>
        )}
      </View>

      {/* ACADEMIC & ADMISSION */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="school"
              size={18}
              color="#596AF0"
            />
          </View>

          <View style={Platform.OS === 'ios' ? { flex: 1, minWidth: 0 } : undefined}>
            <Text
              style={styles.sectionTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Academic & Admission
            </Text>

            <Text
              style={styles.sectionSubtitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Scores, entrance and preferences
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.grid}>
          <DetailItem
            icon="grade"
            label="10th %"
            value={percentText(
              academic.tenthPercentage,
            )}
          />

          <DetailItem
            icon="grade"
            label="12th %"
            value={percentText(
              academic.twelfthPercentage,
            )}
          />

          <DetailItem
            icon="engineering"
            label="Diploma"
            value={diplomaText}
          />

          <DetailItem
            icon="assignment"
            label="Entrance Exam"
            value={entranceText}
          />

          <DetailItem
            icon="score"
            label="Exam Score"
            value={scoreText(
              academic.entranceExamScore,
            )}
          />

          <DetailItem
            icon="menu-book"
            label="Preferred Course"
            value={cleanName(
              pickFirst(
                academic.preferredCourseName,
                lead?.preferredCourseName,
                lead?.courseName,
              ),
            )}
          />

          <DetailItem
            icon="event-available"
            label="Admission Date"
            value={formatDateTime(
              academic.admissionDate,
            )}
          />

          <DetailItem
            icon="description"
            label="Documents Submitted"
            value={submittedRecords.join(', ')}
          />
        </View>
      </View>

      {children}

      {/* LEAD COMMUNICATION NOTES */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons name="notes" size={18} color="#596AF0" />
          </View>
          <View style={Platform.OS === 'ios' ? { flex: 1, minWidth: 0 } : undefined}>
            <Text
              style={styles.sectionTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Lead Communication Notes
            </Text>
            <Text
              style={styles.sectionSubtitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Notes appear in the activity timeline
            </Text>
          </View>
        </View>
        <View style={styles.divider} />
        <TextInput
          ref={Platform.OS === 'ios' ? communicationNoteInputRef : undefined}
          value={communicationNote}
          onChangeText={setCommunicationNote}
          onFocus={
            Platform.OS === 'ios'
              ? () => onInputFocus?.(communicationNoteInputRef.current, 72)
              : undefined
          }
          placeholder="Enter lead communication note"
          placeholderTextColor={Platform.OS === 'ios' ? '#9AA0AE' : undefined}
          multiline
          maxLength={2000}
          textAlignVertical="top"
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          style={styles.communicationNoteInput}
        />
        <TouchableOpacity
          style={[
            styles.addCommunicationNoteButton,
            Platform.OS === 'ios' && styles.iosAddCommunicationNoteButton,
            (savingCommunicationNote || !communicationNote.trim()) && { opacity: 0.55 },
          ]}
          onPress={handleAddCommunicationNote}
          disabled={savingCommunicationNote || !communicationNote.trim()}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel="Add communication note"
        >
          {savingCommunicationNote ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text
              style={styles.addCommunicationNoteText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Add Note
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* ============================================
          OWNERSHIP HISTORY MODAL
      ============================================ */}
      {(() => {
        const ownerHistorySheet = (
          <View style={styles.metricsSheet}>
            <View style={styles.metricsHeader}>
              <View style={styles.sectionIcon}>
                <MaterialIcons
                  name="people"
                  size={18}
                  color="#596AF0"
                />
              </View>

              <View style={{ flex: 1, minWidth: Platform.OS === 'ios' ? 0 : undefined }}>
                <Text
                  style={styles.sectionTitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Ownership History
                </Text>
                <Text
                  style={styles.sectionSubtitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Who has handled this lead
                </Text>
              </View>

              <TouchableOpacity
                onPress={onCloseOwnerHistoryModal}
                style={styles.metricsCloseButton}
                hitSlop={
                  Platform.OS === 'ios'
                    ? { top: 8, bottom: 8, left: 8, right: 8 }
                    : undefined
                }
                accessibilityRole="button"
                accessibilityLabel="Close ownership history"
              >
                <MaterialIcons
                  name="close"
                  size={18}
                  color="#646B7B"
                />
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />

            <ScrollView
              style={{ maxHeight: 400 }}
              contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
              showsVerticalScrollIndicator={false}
            >
              {currentOwnerName ? (
                <View style={styles.ownerCurrentBox}>
                  <View style={styles.ownerNameRow}>
                    <Text
                      style={styles.ownerCurrentName}
                      numberOfLines={1}
                      maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                    >
                      {currentOwnerName}
                    </Text>
                    <View style={styles.currentBadge}>
                      <Text
                        style={styles.currentBadgeText}
                        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
                      >
                        Current
                      </Text>
                    </View>
                  </View>

                  {currentOwner?.role ? (
                    <Text
                      style={styles.ownerRole}
                      maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                    >
                      {currentOwner.role}
                    </Text>
                  ) : null}

                  {currentOwner?.from ? (
                    <Text
                      style={[styles.ownerFrom, Platform.OS === 'ios' && styles.tabularNums]}
                      maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                    >
                      Assigned {formatDateTime(currentOwner.from)}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {previousOwners.length > 0 && (
                <>
                  <Text
                    style={styles.prevHeading}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                  >
                    PREVIOUS OWNERS ({previousOwners.length})
                  </Text>

                  {previousOwners.map((p, idx) => (
                    <View
                      key={`${p.loginId ?? idx}-${p.from ?? ''}`}
                      style={styles.prevRow}
                    >
                      <Text
                        style={styles.prevName}
                        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                      >
                        {cleanName(p.name) || 'Unknown'}
                        {p.role ? ` · ${p.role}` : ''}
                      </Text>

                      <Text
                        style={[styles.prevDates, Platform.OS === 'ios' && styles.tabularNums]}
                        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                      >
                        {p.from ? formatDateTime(p.from) : ''}
                        {p.to ? ` → ${formatDateTime(p.to)}` : ''}
                      </Text>
                    </View>
                  ))}
                </>
              )}
            </ScrollView>
          </View>
        );

        return (
          <Modal
            visible={showOwnerHistoryModal}
            transparent
            animationType="fade"
            presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
            onRequestClose={onCloseOwnerHistoryModal}
          >
            {Platform.OS === 'ios' ? (
              <View
                style={[
                  styles.metricsBackdrop,
                  { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 },
                ]}
              >
                <Pressable style={StyleSheet.absoluteFill} onPress={onCloseOwnerHistoryModal} />
                {ownerHistorySheet}
              </View>
            ) : (
              <TouchableOpacity
                style={styles.metricsBackdrop}
                activeOpacity={1}
                onPress={onCloseOwnerHistoryModal}
              >
                {ownerHistorySheet}
              </TouchableOpacity>
            )}
          </Modal>
        );
      })()}

      {/* AGE & METRICS MODAL */}
      {(() => {
        const ageMetricsSheet = (
          <View style={styles.metricsSheet}>
            <View style={styles.metricsHeader}>
              <View style={styles.sectionIcon}>
                <MaterialIcons
                  name="insights"
                  size={18}
                  color="#596AF0"
                />
              </View>

              <View style={{ flex: 1, minWidth: Platform.OS === 'ios' ? 0 : undefined }}>
                <Text
                  style={styles.sectionTitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Age & Metrics
                </Text>

                <Text
                  style={styles.sectionSubtitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Calculated response indicators
                </Text>
              </View>

              <TouchableOpacity
                onPress={onCloseAgeMetricsModal}
                style={styles.metricsCloseButton}
                hitSlop={
                  Platform.OS === 'ios'
                    ? { top: 8, bottom: 8, left: 8, right: 8 }
                    : undefined
                }
                accessibilityRole="button"
                accessibilityLabel="Close age and metrics"
              >
                <MaterialIcons
                  name="close"
                  size={18}
                  color="#646B7B"
                />
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />

            <View style={styles.metricsRow}>
              <View style={styles.metricsIconBox}>
                <MaterialIcons
                  name="schedule"
                  size={18}
                  color="#596AF0"
                />
              </View>

              <View
                style={
                  styles.metricsValueContainer
                }
              >
                <Text
                  style={styles.metricsLabel}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Lead Age
                </Text>

                <Text
                  style={[styles.metricsValue, Platform.OS === 'ios' && styles.tabularNums]}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  {ageText}
                </Text>
              </View>
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.metricsIconBox}>
                <MaterialIcons
                  name="history"
                  size={18}
                  color="#596AF0"
                />
              </View>

              <View
                style={
                  styles.metricsValueContainer
                }
              >
                <Text
                  style={styles.metricsLabel}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Last Activity
                </Text>

                <Text
                  style={[styles.metricsValue, Platform.OS === 'ios' && styles.tabularNums]}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  {lastActivityText}
                </Text>
              </View>
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.metricsIconBox}>
                <MaterialIcons
                  name="event"
                  size={18}
                  color="#596AF0"
                />
              </View>

              <View
                style={
                  styles.metricsValueContainer
                }
              >
                <Text
                  style={styles.metricsLabel}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Next Follow-up
                </Text>

                <Text
                  style={[styles.metricsValue, Platform.OS === 'ios' && styles.tabularNums]}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  {nextFollowUpText}
                </Text>
              </View>
            </View>
          </View>
        );

        return (
          <Modal
            visible={showAgeMetricsModal}
            transparent
            animationType="fade"
            presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
            onRequestClose={onCloseAgeMetricsModal}
          >
            {Platform.OS === 'ios' ? (
              <View
                style={[
                  styles.metricsBackdrop,
                  { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 },
                ]}
              >
                <Pressable style={StyleSheet.absoluteFill} onPress={onCloseAgeMetricsModal} />
                {ageMetricsSheet}
              </View>
            ) : (
              <TouchableOpacity
                style={styles.metricsBackdrop}
                activeOpacity={1}
                onPress={onCloseAgeMetricsModal}
              >
                {ageMetricsSheet}
              </TouchableOpacity>
            )}
          </Modal>
        );
      })()}

      {/* OWNER PICKER MODAL */}
      {(() => {
        const ownerPickerSheet = (
          <View style={[styles.modalSheet, Platform.OS === 'ios' && styles.iosModalSheet]}>
            <View style={Platform.OS === 'ios' ? styles.iosModalHeader : undefined}>
              <Text
                style={styles.modalTitle}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                Select Lead Owner
              </Text>
              {Platform.OS === 'ios' && (
                <TouchableOpacity
                  onPress={() => setOpenPicker(null)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel="Close owner picker"
                >
                  <MaterialIcons name="close" size={20} color="#646B7B" />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.ownerSearchContainer}>
              <MaterialIcons name="search" size={18} color="#8A91A2" />
              <TextInput
                style={styles.ownerSearchInput}
                value={ownerSearch}
                onChangeText={setOwnerSearch}
                placeholder="Search owners"
                placeholderTextColor="#9298A7"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={Platform.OS === 'ios' ? false : undefined}
                clearButtonMode={Platform.OS === 'ios' ? 'while-editing' : undefined}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                returnKeyType="search"
              />
            </View>

            {loadingOwners ? (
              <ActivityIndicator
                style={{ paddingVertical: 24 }}
                color="#596AF0"
              />
            ) : counsellors.length === 0 ? (
              <Text
                style={styles.modalEmpty}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                No counselors available
              </Text>
            ) : filteredCounsellors.length === 0 ? (
              <Text
                style={styles.modalEmpty}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                No owners match your search.
              </Text>
            ) : (
              <FlatList
                data={filteredCounsellors}
                keyExtractor={c =>
                  String(c.loginId)
                }
                style={{ maxHeight: 340 }}
                contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
                keyboardShouldPersistTaps={Platform.OS === 'ios' ? 'handled' : undefined}
                keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => {
                  const active =
                    Number(item.loginId) ===
                    Number(selectedOwnerId);

                  const full =
                    item.capacityStatus ===
                      'At Capacity' ||
                    item.capacityStatus ===
                      'Above Capacity';

                  return (
                    <TouchableOpacity
                      style={[
                        styles.modalRow,
                        Platform.OS === 'ios' && styles.iosModalRow,
                        active &&
                          styles.modalRowActive,
                      ]}
                      onPress={() => {
                        setSelectedOwnerId(
                          Number(item.loginId),
                        );
                        setSelectedOwnerName(
                          item.name
                            ?.replace(/\s+/g, ' ')
                            .trim(),
                        );
                        setOpenPicker(null);
                      }}
                      activeOpacity={0.75}
                    >
                      <View style={{ flex: 1, minWidth: Platform.OS === 'ios' ? 0 : undefined }}>
                        <View
                          style={
                            styles.ownerNameRow
                          }
                        >
                          <Text
                            style={[
                              styles.modalRowText,
                              Platform.OS === 'ios' && { flexShrink: 1 },
                              active &&
                                styles.modalRowTextActive,
                            ]}
                            numberOfLines={1}
                            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                          >
                            {item.name
                              ?.replace(
                                /\s+/g,
                                ' ',
                              )
                              .trim()}
                          </Text>

                          {item.isMatching && (
                            <View
                              style={
                                styles.matchBadge
                              }
                            >
                              <Text
                                style={
                                  styles.matchBadgeText
                                }
                                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.15 : undefined}
                              >
                                Matching
                              </Text>
                            </View>
                          )}
                        </View>

                        <Text
                          style={[
                            styles.ownerSub,
                            Platform.OS === 'ios' && styles.tabularNums,
                            full &&
                              styles.ownerSubFull,
                          ]}
                          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                        >
                          {item.assignedLeads}
                          {item.capacity != null
                            ? ` / ${item.capacity}`
                            : ''}{' '}
                          leads
                          {item.capacityStatus
                            ? ` · ${item.capacityStatus}`
                            : ''}
                        </Text>
                      </View>

                      {active && (
                        <MaterialIcons
                          name="check"
                          size={16}
                          color="#596AF0"
                        />
                      )}
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        );

        return (
          <Modal
            visible={isAdmin && openPicker === 'owner'}
            transparent
            animationType="fade"
            presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
            onRequestClose={() =>
              setOpenPicker(null)
            }
          >
            {Platform.OS === 'ios' ? (
              <KeyboardAvoidingView
                style={[
                  styles.modalBackdrop,
                  { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 },
                ]}
                behavior="padding"
              >
                <Pressable
                  style={StyleSheet.absoluteFill}
                  onPress={() => setOpenPicker(null)}
                />
                {ownerPickerSheet}
              </KeyboardAvoidingView>
            ) : (
              <TouchableOpacity
                style={styles.modalBackdrop}
                activeOpacity={1}
                onPress={() =>
                  setOpenPicker(null)
                }
              >
                {ownerPickerSheet}
              </TouchableOpacity>
            )}
          </Modal>
        );
      })()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 8,
  },

  metricsBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 25, 40, 0.42)',
    justifyContent: 'center',
    paddingHorizontal: 22,
  },

  metricsSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 8,
  },

  metricsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  metricsCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F5F9',
    marginLeft: 8,
  },

  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },

  metricsIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },

  metricsValueContainer: {
    flex: 1,
    minWidth: 0,
  },

  metricsLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#858B9B',
  },

  metricsValue: {
    marginTop: 3,
    fontSize: 14,
    fontWeight: '700',
    color: '#252A3A',
  },

  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 17,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#292E3E',
  },

  sectionSubtitle: {
    marginTop: 2,
    fontSize: 9.5,
    color: '#9298A7',
  },

  tickButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  divider: {
    height: 1,
    backgroundColor: '#ECEEF3',
    marginTop: 14,
    marginBottom: 2,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  item: {
    width: '50%',
    flexDirection: 'row',
    paddingTop: 14,
    paddingRight: 10,
  },

  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#F5F6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  itemContent: {
    flex: 1,
    minWidth: 0,
  },

  label: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#9AA0AE',
    letterSpacing: 0.35,
  },

  value: {
    marginTop: 3,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    color: '#414858',
    flexShrink: 1,
  },

  valueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },

  remarksBox: {
    marginTop: 12,
    backgroundColor: '#F7F8FA',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },

  remarksText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#596274',
  },

  modalBackdrop: {
    flex: 1,
    backgroundColor:
      'rgba(20, 22, 30, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },

  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    maxHeight: '75%',
  },

  communicationNoteInput: {
    minHeight: 80, maxHeight: 150, borderWidth: 1, borderColor: '#E1E5ED', borderRadius: 9,
    paddingHorizontal: 11, paddingVertical: 9, fontSize: 13, color: '#374151', backgroundColor: '#FFFFFF',
  },
  addCommunicationNoteButton: { alignSelf: 'flex-end', marginTop: 9, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8, backgroundColor: '#596AF0', minWidth: 86, alignItems: 'center' },
  addCommunicationNoteText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  communicationNoteRow: { marginTop: 10, padding: 10, borderRadius: 8, backgroundColor: '#F5F6FA' },
  communicationNoteText: { color: '#454C5C', fontSize: 12, lineHeight: 17 },
  communicationNoteMeta: { marginTop: 5, color: '#8A91A2', fontSize: 10 },
  reassignRemarkLabel: {
    marginTop: 12,
    marginBottom: 6,
    fontSize: 12,
    fontWeight: '600',
    color: '#596174',
  },
  reassignRemarkInput: {
    minHeight: 72,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: '#E1E5ED',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#374151',
    backgroundColor: '#FFFFFF',
  },
  ownerSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E1E5ED',
    borderRadius: 9,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  ownerSearchInput: {
    flex: 1,
    minHeight: 40,
    paddingVertical: 8,
    paddingHorizontal: 8,
    color: '#374151',
    fontSize: 13,
  },
  modalTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#252A3A',
    marginBottom: 8,
  },

  modalEmpty: {
    fontSize: 12,
    color: '#9298A7',
    paddingVertical: 16,
    textAlign: 'center',
  },

  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 9,
  },

  modalRowActive: {
    backgroundColor: '#EEF0FF',
  },

  modalRowText: {
    fontSize: 12,
    color: '#414858',
    fontWeight: '600',
  },

  modalRowTextActive: {
    color: '#596AF0',
    fontWeight: '700',
  },

  ownerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  matchBadge: {
    marginLeft: 7,
    backgroundColor: '#E8F7EE',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },

  matchBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#1E9E55',
  },

  ownerSub: {
    marginTop: 3,
    fontSize: 10.5,
    color: '#9298A7',
  },

  ownerSubFull: {
    color: '#D9822B',
  },

  ownerCurrentBox: {
    marginTop: 12,
    backgroundColor: '#F3F5FF',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#DDE2FF',
  },

  ownerCurrentName: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#252A3A',
  },

  currentBadge: {
    marginLeft: 8,
    backgroundColor: '#596AF0',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },

  currentBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  ownerRole: {
    marginTop: 3,
    fontSize: 11,
    color: '#596AF0',
    fontWeight: '600',
  },

  ownerFrom: {
    marginTop: 3,
    fontSize: 10.5,
    color: '#7A8194',
  },

  prevHeading: {
    marginTop: 14,
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.4,
    color: '#9AA0AE',
  },

  prevRow: {
    marginTop: 8,
    backgroundColor: '#F7F8FA',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },

  prevName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#414858',
  },

  prevDates: {
    marginTop: 2,
    fontSize: 10.5,
    color: '#7A8194',
  },

  tabularNums: {
    fontVariant: ['tabular-nums'],
  },

  iosItemButton: {
    minHeight: 44,
  },

  iosAddCommunicationNoteButton: {
    minHeight: 44,
    justifyContent: 'center',
  },

  iosModalSheet: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
  },

  iosModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },

  iosModalRow: {
    minHeight: 44,
  },
});