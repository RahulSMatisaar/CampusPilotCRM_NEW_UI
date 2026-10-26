import React, {
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  FlatList,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import { store } from '../../../store';
import { showToast } from '../../../components/Toast';
import {
  getLeadDropdowns,
  getSubStatusesForStatus,
  updateLeadStatus,
  getMatchingCounsellors,
  referLead,
  isCurrentUserAdmin,
  getOwnershipHistory,
  getLookupDropdown,
  getLeadTimeline,
  DropdownOption,
  DropdownResponse,
  MatchingCounsellor,
  OwnershipHistory,
} from '../../../api/leadApi';

/*
 * Who may change the lead owner.
 * false = everyone who can open the lead (the server decides and
 *         any refusal is shown as a toast).
 * true  = admins only.
 */
const ADMIN_ONLY_REASSIGN = false;

interface Props {
  lead: any;
  authUserId?: number;
  onStatusChanged?: () => void;
  showAgeMetricsModal?: boolean;
  onCloseAgeMetricsModal?: () => void;
}

/* =========================================================
   SMALL HELPERS FOR THE NEW CARDS
========================================================= */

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
    o => String(o.id) === String(id),
  );

  return found ? cleanName(found.name) : '';
};

const timePart = (d: Date): string => {
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${m} ${h >= 12 ? 'PM' : 'AM'}`;
};

/* "Oct 23, 2026, 3:46 PM" */
const formatDateTime = (iso: any): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}, ${timePart(d)}`;
};

/* Today -> "12:52 PM", otherwise "Oct 23, 3:46 PM" */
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
}: Props) {
  /* =======================================================
     EXISTING PRESENTATIONAL ITEM (UNCHANGED)
  ======================================================= */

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
        <Text style={styles.label}>
          {label}
        </Text>

        <Text
          style={styles.value}
          numberOfLines={3}
        >
          {value || '--'}
        </Text>
      </View>
    </View>
  );

  /* =======================================================
     STATE
  ======================================================= */

  const [statuses, setStatuses] =
    useState<DropdownOption[]>([]);

  const [subStatuses, setSubStatuses] =
    useState<DropdownOption[]>([]);

  const [
    selectedStatusId,
    setSelectedStatusId,
  ] = useState<number | null>(
    lead?.leadJourney
      ?.leadStatusMasterId ?? null,
  );

  const [
    selectedSubStatusId,
    setSelectedSubStatusId,
  ] = useState<number | null>(
    lead?.leadJourney?.subStatusId ??
      null,
  );

  const [
    selectedStatusName,
    setSelectedStatusName,
  ] = useState<string>(
    lead?.leadJourney
      ?.leadStatusName ?? '',
  );

  const [
    selectedSubStatusName,
    setSelectedSubStatusName,
  ] = useState<string>(
    lead?.leadJourney
      ?.subStatusName ?? '',
  );

  const [openPicker, setOpenPicker] =
    useState<
      'status' | 'substatus' | 'owner' | null
    >(null);

  const [
    selectedOwnerId,
    setSelectedOwnerId,
  ] = useState<number | null>(
    lead?.leadJourney?.leadOwnerId ??
      null,
  );

  const [
    selectedOwnerName,
    setSelectedOwnerName,
  ] = useState<string>(
    lead?.leadJourney
      ?.leadOwnerName ?? '',
  );

  const [counsellors, setCounsellors] =
    useState<MatchingCounsellor[]>([]);

  const [loadingOwners, setLoadingOwners] =
    useState(false);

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

  /* =======================================================
     EFFECT 1 — LOAD STATUS MASTER ONCE
  ======================================================= */

  useEffect(() => {
    (async () => {
      try {
        const dropdowns =
          await getLeadDropdowns();

        setAllDropdowns(dropdowns);

        setStatuses(
          dropdowns.LeadStatus?.data ??
            [],
        );
      } catch (e) {
        console.log(
          '[LeadDetails] load statuses failed',
          e,
        );
      }
    })();
  }, []);

  /* =======================================================
     EFFECT 2 — LOAD SUBSTATUSES WHEN STATUS CHANGES
  ======================================================= */

  useEffect(() => {
    if (!selectedStatusId) {
      setSubStatuses([]);
      return;
    }

    (async () => {
      try {
        const list =
          await getSubStatusesForStatus(
            selectedStatusId,
          );

        setSubStatuses(list);
      } catch (e) {
        console.log(
          '[LeadDetails] load substatuses failed',
          e,
        );
      }
    })();
  }, [selectedStatusId]);

  /* =======================================================
     EFFECT 3 — RESYNC WHEN LEAD PROP REFRESHES
  ======================================================= */

  useEffect(() => {
    setSelectedStatusId(
      lead?.leadJourney
        ?.leadStatusMasterId ?? null,
    );

    setSelectedSubStatusId(
      lead?.leadJourney?.subStatusId ??
        null,
    );

    setSelectedStatusName(
      lead?.leadJourney
        ?.leadStatusName ?? '',
    );

    setSelectedSubStatusName(
      lead?.leadJourney
        ?.subStatusName ?? '',
    );

    setSelectedOwnerId(
      lead?.leadJourney?.leadOwnerId ??
        null,
    );

    setSelectedOwnerName(
      lead?.leadJourney
        ?.leadOwnerName ?? '',
    );
  }, [
    lead?.leadJourney?.leadOwnerId,
    lead?.leadJourney?.leadOwnerName,
    lead?.leadJourney
      ?.leadStatusMasterId,
    lead?.leadJourney?.subStatusId,
    lead?.leadJourney?.leadStatusName,
    lead?.leadJourney?.subStatusName,
  ]);

  /* =======================================================
     NEW CARDS — DATA LOOKUPS
  ======================================================= */

  // District name (the lead only carries the district id)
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

  // Ownership history (reloads after an owner change)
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

  // Last activity: use the lead's own field if the server sends one,
  // otherwise the newest timeline entry.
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

  /* =======================================================
     DIRTY CHECK
  ======================================================= */

  const statusDirty = useMemo(() => {
    const originalStatusId =
      lead?.leadJourney
        ?.leadStatusMasterId ?? null;

    const originalSubStatusId =
      lead?.leadJourney?.subStatusId ??
      null;

    const statusChanged =
      selectedStatusId != null &&
      selectedStatusId !==
        originalStatusId;

    const subStatusChanged =
      selectedSubStatusId != null &&
      selectedSubStatusId !==
        originalSubStatusId;

    return (
      statusChanged || subStatusChanged
    );
  }, [
    selectedStatusId,
    selectedSubStatusId,
    lead?.leadJourney
      ?.leadStatusMasterId,
    lead?.leadJourney?.subStatusId,
  ]);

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

  const isDirty =
    statusDirty || ownerDirty;

  /* =======================================================
     OWNER PICKER — loads counselors fresh each time it opens
  ======================================================= */

  const openOwnerPicker = async () => {
    if (
      ADMIN_ONLY_REASSIGN &&
      !isCurrentUserAdmin()
    ) {
      showToast(
        'Only admins can reassign leads',
      );
      return;
    }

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

  /* =======================================================
     SAVE HANDLER (status and/or owner)
  ======================================================= */

  const handleSave = async () => {
    if (!isDirty || saving) return;

    const effectiveUserId =
      authUserId ??
      store.getState().auth.user?.loginId;

    if (statusDirty) {
      if (
        !selectedStatusId ||
        !selectedSubStatusId
      ) {
        console.log(
          '[LeadDetails] missing status/substatus',
        );
        showToast('Please select both status and sub-status');
        return;
      }

      if (!effectiveUserId) {
        console.log(
          '[LeadDetails] authUserId missing',
        );
        showToast('Unable to identify user session');
        return;
      }
    }

    setSaving(true);

    let statusSaved = false;
    let ownerSaved = false;
    let ownerMessage = '';

    try {
      /* ---- 1) STATUS ---- */
      if (statusDirty) {
        try {
          const payload = {
            leadId: lead.id,
            leadStatusId:
              Number(selectedStatusId),
            subStatusId:
              Number(selectedSubStatusId),
            changedBy:
              Number(effectiveUserId),
            nextActionAt: null,
            remarks: lead?.remarks ?? '',
          };

          console.log(
            '[LeadDetails] updateLeadStatus payload =>',
            JSON.stringify(
              payload,
              null,
              2,
            ),
          );

          await updateLeadStatus(payload);
          statusSaved = true;
        } catch (err: any) {
          const errorMsg =
            err?.response?.data?.message ??
            err?.message ??
            'Failed to update lead status';
          console.log(
            '[LeadDetails] updateLeadStatus ERROR =>',
            errorMsg,
          );
          showToast(errorMsg);
          return;
        }
      }

      /* ---- 2) OWNER (ReferLead) ---- */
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
            comment: '',
          });

          ownerSaved = true;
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

          // Put the picker back to the real owner so the screen
          // never shows a change that did not happen.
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

      if (statusSaved && ownerSaved) {
        showToast(
          'Lead status and owner updated',
        );
      } else if (statusSaved) {
        showToast(
          'Lead status updated successfully',
        );
      } else if (ownerSaved) {
        showToast(ownerMessage);
      }

      if (statusSaved || ownerSaved) {
        onStatusChanged?.();
      }
    } finally {
      setSaving(false);
    }
  };

  /* =======================================================
     PICKER MODAL
  ======================================================= */

  const PickerModal = ({
    visible,
    title,
    data,
    selectedId,
    onPick,
    onClose,
  }: {
    visible: boolean;
    title: string;
    data: DropdownOption[];
    selectedId: number | null;
    onPick: (opt: DropdownOption) => void;
    onClose: () => void;
  }) => (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.modalBackdrop}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>
            {title}
          </Text>

          {data.length === 0 ? (
            <Text
              style={styles.modalEmpty}
            >
              No options available
            </Text>
          ) : (
            <FlatList
              data={data}
              keyExtractor={(it) =>
                String(it.id)
              }
              style={{ maxHeight: 340 }}
              renderItem={({ item }) => {
                const active =
                  String(item.id) ===
                  String(selectedId);

                return (
                  <TouchableOpacity
                    style={[
                      styles.modalRow,
                      active &&
                        styles.modalRowActive,
                    ]}
                    onPress={() => {
                      onPick(item);
                      onClose();
                    }}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.modalRowText,
                        active &&
                          styles.modalRowTextActive,
                      ]}
                    >
                      {item.name}
                    </Text>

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
      </TouchableOpacity>
    </Modal>
  );

  /* =======================================================
     VALUES FOR THE NEW CARDS
  ======================================================= */

  const ageDays = lead?.leadAgeInDays;
  const ageText =
    ageDays == null
      ? '--'
      : Number(ageDays) === 0
        ? 'Today'
        : `${ageDays} ${Number(ageDays) === 1 ? 'day' : 'days'}`;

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

  const submittedRecords: string[] = (
    Array.isArray(lead?.submittedDocumentTypeIds)
      ? lead.submittedDocumentTypeIds
      : []
  )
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

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <View style={styles.container}>
      {/* ============================================
          CONTACT INFORMATION (UNCHANGED)
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="person-outline"
              size={18}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.sectionTitle}>
              Contact Information
            </Text>

            <Text
              style={styles.sectionSubtitle}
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

      {/* ============================================
          LEAD JOURNEY (MODIFIED)
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="trending-up"
              size={18}
              color="#596AF0"
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>
              Lead Journey
            </Text>

            <Text
              style={styles.sectionSubtitle}
            >
              Current lead ownership and
              status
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
          {/* ---- LEAD OWNER PICKER ---- */}
          <TouchableOpacity
            style={styles.item}
            activeOpacity={0.75}
            onPress={openOwnerPicker}
          >
            <View style={styles.iconBox}>
              <MaterialIcons
                name="person"
                size={17}
                color="#596AF0"
              />
            </View>

            <View style={styles.itemContent}>
              <Text style={styles.label}>
                Lead Owner
              </Text>

              <View style={styles.valueRow}>
                <Text
                  style={styles.value}
                  numberOfLines={1}
                >
                  {selectedOwnerName ||
                    '--'}
                </Text>

                <MaterialIcons
                  name="arrow-drop-down"
                  size={18}
                  color="#596AF0"
                />
              </View>
            </View>
          </TouchableOpacity>

          <DetailItem
            icon="share"
            label="Channel"
            value={
              lead.leadJourney
                ?.channelName
            }
          />

          {/* ---- STATUS PICKER ---- */}
          <TouchableOpacity
            style={styles.item}
            activeOpacity={0.75}
            onPress={() =>
              setOpenPicker('status')
            }
          >
            <View style={styles.iconBox}>
              <MaterialIcons
                name="flag"
                size={17}
                color="#596AF0"
              />
            </View>

            <View style={styles.itemContent}>
              <Text style={styles.label}>
                Status
              </Text>

              <View style={styles.valueRow}>
                <Text
                  style={styles.value}
                  numberOfLines={1}
                >
                  {selectedStatusName ||
                    '--'}
                </Text>

                <MaterialIcons
                  name="arrow-drop-down"
                  size={18}
                  color="#596AF0"
                />
              </View>
            </View>
          </TouchableOpacity>

          {/* ---- SUB STATUS PICKER ---- */}
          <TouchableOpacity
            style={styles.item}
            activeOpacity={0.75}
            onPress={() => {
              if (!selectedStatusId)
                return;
              setOpenPicker('substatus');
            }}
          >
            <View style={styles.iconBox}>
              <MaterialIcons
                name="label-outline"
                size={17}
                color="#596AF0"
              />
            </View>

            <View style={styles.itemContent}>
              <Text style={styles.label}>
                Sub Status
              </Text>

              <View style={styles.valueRow}>
                <Text
                  style={styles.value}
                  numberOfLines={1}
                >
                  {selectedSubStatusName ||
                    '--'}
                </Text>

                <MaterialIcons
                  name="arrow-drop-down"
                  size={18}
                  color="#596AF0"
                />
              </View>
            </View>
          </TouchableOpacity>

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

          <DetailItem
            icon="event"
            label="Next Follow-up"
            value={
              lead.leadJourney?.nextActionAt
            }
          />
        </View>
      </View>

      {/* ============================================
          OWNERSHIP HISTORY
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="people"
              size={18}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.sectionTitle}>
              Ownership History
            </Text>

            <Text style={styles.sectionSubtitle}>
              Who has handled this lead
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {currentOwnerName ? (
          <View style={styles.ownerCurrentBox}>
            <View style={styles.ownerNameRow}>
              <Text
                style={styles.ownerCurrentName}
                numberOfLines={1}
              >
                {currentOwnerName}
              </Text>

              <View style={styles.currentBadge}>
                <Text
                  style={styles.currentBadgeText}
                >
                  current
                </Text>
              </View>
            </View>

            <Text style={styles.ownerRole}>
              Assigned Lead Counsellor
            </Text>

            {!!formatDateTime(
              currentOwner?.from,
            ) && (
              <Text style={styles.ownerFrom}>
                From:{' '}
                {formatDateTime(
                  currentOwner?.from,
                )}
              </Text>
            )}
          </View>
        ) : (
          <Text style={styles.remarksText}>
            --
          </Text>
        )}

        {previousOwners.length > 0 && (
          <>
            <Text style={styles.prevHeading}>
              PREVIOUS HANDLERS
            </Text>

            {previousOwners.map(
              (p: any, i: number) => {
                const pName = cleanName(
                  pickFirst(
                    p?.name,
                    p?.ownerName,
                    p?.leadOwnerName,
                  ),
                );
                const pFrom = formatDateTime(
                  pickFirst(
                    p?.from,
                    p?.fromDate,
                    p?.assignedAt,
                  ),
                );
                const pTo = formatDateTime(
                  pickFirst(
                    p?.to,
                    p?.toDate,
                    p?.until,
                    p?.unassignedAt,
                  ),
                );

                return (
                  <View
                    key={`${pName}-${i}`}
                    style={styles.prevRow}
                  >
                    <Text
                      style={styles.prevName}
                      numberOfLines={1}
                    >
                      {pName || '--'}
                    </Text>

                    {!!(pFrom || pTo) && (
                      <Text
                        style={styles.prevDates}
                      >
                        {pFrom || '--'}
                        {pTo ? `  →  ${pTo}` : ''}
                      </Text>
                    )}
                  </View>
                );
              },
            )}
          </>
        )}
      </View>

      {/* ============================================
          ACADEMIC DETAIL
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="school"
              size={18}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.sectionTitle}>
              Academic Detail
            </Text>

            <Text style={styles.sectionSubtitle}>
              Scores and institution
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.grid}>
          <DetailItem
            icon="grade"
            label="SSC Score"
            value={percentText(
              academic.tenthPercentage,
            )}
          />

          <DetailItem
            icon="grade"
            label="HSC Score"
            value={percentText(
              academic.twelthPercentage,
            )}
          />

          <DetailItem
            icon="menu-book"
            label="HSC PCM"
            value={scoreText(
              academic.hscPcmTotal,
            )}
          />

          <DetailItem
            icon="menu-book"
            label="HSC PCB"
            value={scoreText(
              academic.hscPmsTotal,
            )}
          />

          <DetailItem
            icon="assignment"
            label="JEE Score"
            value={scoreText(
              academic.jeeScore,
            )}
          />

          <DetailItem
            icon="assignment"
            label="CET PCM"
            value={scoreText(
              academic.cetPcmScore,
            )}
          />

          <DetailItem
            icon="school"
            label="Diploma"
            value={diplomaText}
          />

          <DetailItem
            icon="school"
            label="Graduation"
            value={percentText(
              academic.graduationPercentage,
            )}
          />

          <DetailItem
            icon="emoji-events"
            label="Entrance"
            value={entranceText}
          />

          <DetailItem
            icon="account-balance"
            label="Institute"
            value={cleanName(
              academic.lastInstitute,
            )}
          />
        </View>
      </View>

      {/* ============================================
          SUBMITTED DOCUMENTS
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="insert-drive-file"
              size={18}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.sectionTitle}>
              Submitted Documents
            </Text>

            <Text style={styles.sectionSubtitle}>
              Attachments and records
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.grid}>
          <DetailItem
            icon="attach-file"
            label="Option Form Attachment"
            value={documentFiles.join(', ')}
          />

          <DetailItem
            icon="assignment"
            label="Submitted Records"
            value={submittedRecords.join(', ')}
          />
        </View>
      </View>

      {/* ============================================
          REMARKS (UNCHANGED)
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="notes"
              size={18}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.sectionTitle}>
              Remarks
            </Text>

            <Text
              style={styles.sectionSubtitle}
            >
              Additional information
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.remarksBox}>
          <Text style={styles.remarksText}>
            {lead.remarks || '--'}
          </Text>
        </View>
      </View>

      {/* ============================================
          AGE & METRICS MODAL (opened from the AGE badge)
      ============================================ */}
      <Modal
        visible={showAgeMetricsModal}
        transparent
        animationType="fade"
        onRequestClose={onCloseAgeMetricsModal}
      >
        <View style={styles.metricsBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFillObject}
            activeOpacity={1}
            onPress={onCloseAgeMetricsModal}
          />
          <View style={styles.metricsSheet}>
            <View style={styles.metricsHeader}>
              <View style={styles.sectionIcon}>
                <MaterialIcons
                  name="access-time"
                  size={18}
                  color="#596AF0"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Age & Metrics</Text>
                <Text style={styles.sectionSubtitle}>
                  How long this lead has been open
                </Text>
              </View>
              <TouchableOpacity
                onPress={onCloseAgeMetricsModal}
                accessibilityRole="button"
                accessibilityLabel="Close age and metrics"
                style={styles.metricsCloseButton}
              >
                <MaterialIcons name="close" size={20} color="#596274" />
              </TouchableOpacity>
            </View>

            <View style={styles.divider} />
            <View style={styles.metricsRow}>
              <View style={styles.metricsIconBox}>
                <MaterialIcons name="hourglass-empty" size={18} color="#596AF0" />
              </View>
              <View style={styles.metricsValueContainer}>
                <Text style={styles.metricsLabel}>Current Age</Text>
                <Text style={styles.metricsValue}>{ageText}</Text>
              </View>
            </View>
            <View style={styles.metricsRow}>
              <View style={styles.metricsIconBox}>
                <MaterialIcons name="history" size={18} color="#596AF0" />
              </View>
              <View style={styles.metricsValueContainer}>
                <Text style={styles.metricsLabel}>Last Activity</Text>
                <Text style={styles.metricsValue}>{lastActivityText}</Text>
              </View>
            </View>
            <View style={styles.metricsRow}>
              <View style={styles.metricsIconBox}>
                <MaterialIcons name="event" size={18} color="#596AF0" />
              </View>
              <View style={styles.metricsValueContainer}>
                <Text style={styles.metricsLabel}>Next Follow-up</Text>
                <Text style={styles.metricsValue}>{nextFollowUpText}</Text>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* ============================================
          PICKER MODALS
      ============================================ */}
      <PickerModal
        visible={openPicker === 'status'}
        title="Select Status"
        data={statuses}
        selectedId={selectedStatusId}
        onPick={(opt) => {
          setSelectedStatusId(
            Number(opt.id),
          );
          setSelectedStatusName(opt.name);

          // Reset substatus — must be re-picked
          setSelectedSubStatusId(null);
          setSelectedSubStatusName('');
        }}
        onClose={() => setOpenPicker(null)}
      />

      <PickerModal
        visible={
          openPicker === 'substatus'
        }
        title="Select Sub Status"
        data={subStatuses}
        selectedId={selectedSubStatusId}
        onPick={(opt) => {
          setSelectedSubStatusId(
            Number(opt.id),
          );
          setSelectedSubStatusName(
            opt.name,
          );
        }}
        onClose={() => setOpenPicker(null)}
      />

      {/* ---- OWNER PICKER MODAL ---- */}
      <Modal
        visible={openPicker === 'owner'}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setOpenPicker(null)
        }
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() =>
            setOpenPicker(null)
          }
        >
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>
              Select Lead Owner
            </Text>

            {loadingOwners ? (
              <ActivityIndicator
                style={{ paddingVertical: 24 }}
                color="#596AF0"
              />
            ) : counsellors.length === 0 ? (
              <Text style={styles.modalEmpty}>
                No counselors available
              </Text>
            ) : (
              <FlatList
                data={counsellors}
                keyExtractor={c =>
                  String(c.loginId)
                }
                style={{ maxHeight: 340 }}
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
                      <View style={{ flex: 1 }}>
                        <View
                          style={
                            styles.ownerNameRow
                          }
                        >
                          <Text
                            style={[
                              styles.modalRowText,
                              active &&
                                styles.modalRowTextActive,
                            ]}
                            numberOfLines={1}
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
                              >
                                Matching
                              </Text>
                            </View>
                          )}
                        </View>

                        <Text
                          style={[
                            styles.ownerSub,
                            full &&
                              styles.ownerSubFull,
                          ]}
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
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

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

  /* ---------- Modal ---------- */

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
});