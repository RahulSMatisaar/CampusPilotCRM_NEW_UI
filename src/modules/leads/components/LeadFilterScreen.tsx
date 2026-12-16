import React, { useEffect, useMemo, useState } from 'react';

import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Modal from '../../../components/TrackedModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { showToast } from '../../../components/Toast';
import { trackGoogleAnalyticsEvent } from '../../../firebase/analytics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Skeleton } from '../../../components/skeleton';

import {
  DropdownOption,
  getAllCourses,
  getLeadDropdowns,
  getLookupDropdown,
  getSubStatusesForStatus,
  getSavedFilters,
  getSavedFilterById,
  createSavedFilter,
} from '../../../api/leadApi';

import {
  initialLeadFilterState,
  LeadFilterState,
} from '../types/leadFilter';

interface Props {
  onBack: () => void;
  onApply: (filters: any) => void;
  initialFilters?: any;
}

type MultiKey =
  | 'counselorIds'
  | 'currentStatusIds'
  | 'channelIds'
  | 'uniqueSourceIds'
  | 'communicationTypeIds';

type Option = {
  id: number | string;
  name: string;
};

type YesNoValue = 'Yes' | 'No' | '';

type DateField =
  | 'creationFrom'
  | 'creationTo'
  | 'modificationFrom'
  | 'modificationTo'
  | 'nextActionFrom'
  | 'nextActionTo';

interface MultiState {
  counselorIds: number[];
  currentStatusIds: number[];
  channelIds: number[];
  uniqueSourceIds: number[];
  communicationTypeIds: number[];
}

interface AdvancedState {
  isTouched: boolean | null;

  preferredCourseOperator: string;
  programOperator: string;

  isPrimaryEmailPresent: boolean | null;
  isPrimaryMobilePresent: boolean | null;
  isParentMobilePresent: boolean | null;

  creationFrom: string | null;
  creationTo: string | null;
  modificationFrom: string | null;
  modificationTo: string | null;
  nextActionFrom: string | null;
  nextActionTo: string | null;
}

const AGE_OPTIONS: Option[] = [
  { id: 0, name: 'All Ages' },
  { id: 1, name: 'Today' },
  { id: 2, name: '1 - 7 Days' },
  { id: 3, name: '8 - 15 Days' },
  { id: 4, name: '16 - 30 Days' },
  { id: 5, name: '31 - 60 Days' },
  { id: 6, name: '61 - 90 Days' },
  { id: 7, name: '90+ Days' },
];

const COMMUNICATION_TYPE_OPTIONS: Option[] = [
  { id: 1, name: 'Email' },
  { id: 2, name: 'SMS' },
  { id: 3, name: 'WhatsApp' },
];

const OPERATOR_OPTIONS: Option[] = [
  { id: 'Equal To', name: 'Equal To' },
  { id: 'Not Equal To', name: 'Not Equal To' },
];

const YES_NO_OPTIONS: Option[] = [
  { id: 'Yes', name: 'Yes' },
  { id: 'No', name: 'No' },
];

const WEEK_DAYS = [
  'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun',
];

const startOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

const buildCalendarDays = (month: Date) => {
  const first = startOfMonth(month);
  const firstDay =
    first.getDay() === 0 ? 6 : first.getDay() - 1;
  const total = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();
  const previousTotal = new Date(
    month.getFullYear(),
    month.getMonth(),
    0,
  ).getDate();

  return Array.from({ length: 42 }, (_, index) => {
    const dayOffset = index - firstDay;
    const day = dayOffset + 1;

    if (dayOffset < 0) {
      const date = new Date(
        month.getFullYear(),
        month.getMonth() - 1,
        previousTotal + dayOffset + 1,
      );
      return { date, day: date.getDate(), current: false };
    }

    if (day > total) {
      const date = new Date(
        month.getFullYear(),
        month.getMonth() + 1,
        day - total,
      );
      return { date, day: date.getDate(), current: false };
    }

    const date = new Date(
      month.getFullYear(),
      month.getMonth(),
      day,
    );
    return { date, day, current: true };
  });
};

const sameDate = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/*
 * Map an incoming applied-filter payload (PascalCase or web saved-filter camelCase)
 * back to the screen's internal camelCase state.
 * Note: on the backend LeadAssignedFilterDto, `preferredCourseId(s)` holds the Program
 * and `programId(s)` holds the Course (matching web's LeadFilterPanel / leadFilterHelper).
 */
const mapIncomingToState = (
  incoming: any,
): {
  statusName: string | null;
  filters: Partial<LeadFilterState>;
  multi: Partial<MultiState>;
  advanced: Partial<AdvancedState>;
} => {
  if (!incoming || typeof incoming !== 'object') return { statusName: null, filters: {}, multi: {}, advanced: {} };
  const read = (name: string, ...aliases: string[]) => {
    for (const key of [name, ...aliases]) {
      if (incoming[key] !== undefined && incoming[key] !== null) return incoming[key];
      const found = Object.entries(incoming).find(([candidate]) => candidate.toLowerCase() === key.toLowerCase());
      if (found && found[1] !== undefined && found[1] !== null) return found[1];
    }
    return undefined;
  };
  const asArray = (value: any) => Array.isArray(value) ? value.map(Number).filter(Number.isFinite) : [];
  const asSingleId = (singleVal: any, arrayVal: any) => {
    if (Array.isArray(arrayVal) && arrayVal.length > 0) {
      const n = Number(arrayVal[0]);
      return Number.isFinite(n) && n > 0 ? n : null;
    }
    if (Array.isArray(singleVal) && singleVal.length > 0) {
      const n = Number(singleVal[0]);
      return Number.isFinite(n) && n > 0 ? n : null;
    }
    const n = Number(singleVal);
    return singleVal !== undefined && singleVal !== null && singleVal !== '' && Number.isFinite(n) && n > 0 ? n : null;
  };
  const asDate = (value: any) => value ? String(value).slice(0, 10) : null;
  const rawStatus = read('status', 'Status');
  const rawStatusId = asSingleId(read('statusId', 'StatusId'), undefined);
  const rawStatusIds = asArray(read('currentStatusIds', 'statusIds', 'StatusIds'));

  return {
    statusName: typeof rawStatus === 'string' && rawStatus.trim() ? rawStatus.trim() : null,
    filters: {
      // Only populate single Status dropdown from StatusId when StatusIds (multi) wasn't set.
      statusId: rawStatusIds.length === 0 ? rawStatusId : null,
      subStatusId: asSingleId(read('subStatusId', 'SubStatusId'), read('subStatusIds', 'SubStatusIds')),
      channelId: read('channelId', 'ChannelId') ?? null,
      leadOwnerId: asSingleId(read('leadOwnerId', 'LeadOwnerId', 'assignedTo', 'AssignedTo'), undefined),
      // Backend swaps Program/Course: preferredCourse* = Program, program* = Course
      programId: asSingleId(
        read('preferredCourseId', 'PreferredCourseId'),
        read('preferredCourseIds', 'PreferredCourseIds'),
      ),
      preferredCourseId: asSingleId(
        read('programId', 'ProgramId'),
        read('programIds', 'ProgramIds'),
      ),
      shiftId: read('shiftId', 'ShiftId') ?? null,
      sourceId: asSingleId(read('sourceId', 'SourceId'), read('sourceIds', 'SourceIds')),
      leadAgeFrom: read('leadAgeFrom', 'LeadAgeFrom') ?? null,
      leadAgeTo: read('leadAgeTo', 'LeadAgeTo') ?? null,
    },
    multi: {
      counselorIds: asArray(read('counselorIds', 'CounselorIds')),
      currentStatusIds: rawStatusIds,
      channelIds: asArray(read('channelIds', 'ChannelIds')),
      uniqueSourceIds: asArray(read('uniqueSourceIds', 'UniqueSourceIds')),
      communicationTypeIds: asArray(read('communicationTypeIds', 'communicationTypes', 'CommunicationTypes', 'CommunicationTypeIds')),
    },
    advanced: {
      isTouched: read('isTouched', 'IsTouched') ?? null,
      programOperator: read('preferredCourseOperator', 'PreferredCourseOperator') ?? 'Equal To',
      preferredCourseOperator: read('programOperator', 'ProgramOperator') ?? 'Equal To',
      isPrimaryEmailPresent: read('isPrimaryEmailPresent', 'IsPrimaryEmailPresent') ?? null,
      isPrimaryMobilePresent: read('isPrimaryMobilePresent', 'IsPrimaryMobilePresent') ?? null,
      isParentMobilePresent: read('isParentMobilePresent', 'IsParentMobilePresent') ?? null,
      creationFrom: asDate(read('creationFrom', 'fromCreationDate', 'FromCreationDate')),
      creationTo: asDate(read('creationTo', 'toCreationDate', 'ToCreationDate')),
      modificationFrom: asDate(read('modificationFrom', 'fromModificationDate', 'FromModificationDate')),
      modificationTo: asDate(read('modificationTo', 'toModificationDate', 'ToModificationDate')),
      nextActionFrom: asDate(read('nextActionFrom', 'fromNextActionDate', 'FromNextActionDate')),
      nextActionTo: asDate(read('nextActionTo', 'toNextActionDate', 'ToNextActionDate')),
    },
  };
};

export default function LeadFilterScreen({
  onBack,
  onApply,
  initialFilters,
}: Props) {
  const insets = useSafeAreaInsets();

  const hydrated = useMemo(
    () => mapIncomingToState(initialFilters),
    [initialFilters],
  );

  const [filters, setFilters] =
    useState<LeadFilterState>({
      ...initialLeadFilterState,
      ...hydrated.filters,
    });

  const [multi, setMulti] =
    useState<MultiState>({
      counselorIds: [],
      currentStatusIds: [],
      channelIds: [],
      uniqueSourceIds: [],
      communicationTypeIds: [],
      ...hydrated.multi,
    });

  const [advanced, setAdvanced] =
    useState<AdvancedState>({
      isTouched: null,
      preferredCourseOperator: 'Equal To',
      programOperator: 'Equal To',
      isPrimaryEmailPresent: null,
      isPrimaryMobilePresent: null,
      isParentMobilePresent: null,
      creationFrom: null,
      creationTo: null,
      modificationFrom: null,
      modificationTo: null,
      nextActionFrom: null,
      nextActionTo: null,
      ...hydrated.advanced,
    });

  const [dropdowns, setDropdowns] =
    useState<Record<string, Option[]>>({});

  const [programOptions, setProgramOptions] =
    useState<Option[]>([]);

  const [allCourseOptions, setAllCourseOptions] =
    useState<Option[]>([]);

  const [courseOptions, setCourseOptions] =
    useState<Option[]>([]);

  const [sourceOptions, setSourceOptions] =
    useState<Option[]>([]);

  const [subStatuses, setSubStatuses] =
    useState<Option[]>([]);

  const [openDropdown, setOpenDropdown] =
    useState<string | null>(null);
  const [ownerSearch, setOwnerSearch] = useState('');

  const [multiModal, setMultiModal] =
    useState<MultiKey | null>(null);

  const [dateModal, setDateModal] =
    useState<DateField | null>(null);

  const [savedModalVisible, setSavedModalVisible] =
    useState(false);

  const [savedFilters, setSavedFilters] =
    useState<any[]>([]);

  const [loadingDropdowns, setLoadingDropdowns] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [saveModalVisible, setSaveModalVisible] =
    useState(false);

  const [saveFilterName, setSaveFilterName] =
    useState('');

  const [calendarMonth, setCalendarMonth] =
    useState(startOfMonth(new Date()));

  const [calendarSelectedDate, setCalendarSelectedDate] =
    useState<Date>(new Date());

  useEffect(() => {
    loadDropdowns();
  }, []);

  /*
   * Source is shown without a Channel picker (same as the web CRM), so load
   * the sources of every channel and merge them into one de-duplicated list.
   * The 'Source' key of /Dropdown/GetMultiple is not served by the backend
   * (it answers "provider source not found"). Each channel lookup is cached.
   */
  useEffect(() => {
    let cancelled = false;
    const channels = dropdowns['Channel'] ?? [];

    if (!channels.length) {
      setSourceOptions([]);
      return () => {
        cancelled = true;
      };
    }

    Promise.all(
      channels.map(channel =>
        getLookupDropdown('Source', channel.id).catch(() => [] as Option[]),
      ),
    ).then(lists => {
      if (cancelled) return;

      const seen = new Set<string>();
      const merged: Option[] = [];

      lists.forEach(list => {
        list.forEach(option => {
          const key = String(option.id);
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(option);
          }
        });
      });

      merged.sort((a, b) => a.name.localeCompare(b.name));
      setSourceOptions(merged);
    });

    return () => {
      cancelled = true;
    };
  }, [dropdowns]);

  useEffect(() => {
    if (!filters.statusId) {
      setSubStatuses([]);
      return;
    }

    getSubStatusesForStatus(filters.statusId)
      .then(result => setSubStatuses(result))
      .catch(() => setSubStatuses([]));
  }, [filters.statusId]);

  /*
   * Program is the parent of Course:
   * - when no Program is selected, list all active courses (matching web's getAllCourses)
   * - when a Program is selected, load its Courses via Dropdown/lookup/Course?parentId=<programId>
   */
  useEffect(() => {
    if (!filters.programId) {
      setCourseOptions(allCourseOptions);
      return;
    }

    let cancelled = false;
    getLookupDropdown('Course', filters.programId)
      .then(result => {
        if (!cancelled) setCourseOptions(result);
      })
      .catch(() => {
        if (!cancelled) setCourseOptions([]);
      });

    return () => {
      cancelled = true;
    };
  }, [filters.programId, allCourseOptions]);

  const loadDropdowns = async () => {
    try {
      setLoadingDropdowns(true);

      const result = await getLeadDropdowns();

      const normalized: Record<string, Option[]> = {};

      Object.keys(result).forEach(key => {
        normalized[key] = result[key]?.data ?? [];
      });

      setDropdowns(normalized);

      if (normalized.Program && normalized.Program.length) {
        setProgramOptions(normalized.Program);
      }

      if (normalized.Course && normalized.Course.length) {
        setAllCourseOptions(normalized.Course);
      } else {
        const allCourses = await getAllCourses();
        setAllCourseOptions(allCourses);
      }
    } catch (error) {
      console.error(
        'Lead filter dropdown loading failed',
        error,
      );
    } finally {
      setLoadingDropdowns(false);
    }
  };

  const [pendingStatusName, setPendingStatusName] = useState<string | null>(
    hydrated.statusName,
  );

  const statusOptions = dropdowns['LeadStatus'] ?? [];
  const channelOptions = dropdowns['Channel'] ?? [];
  const uniqueSourceOptions = dropdowns['UniqueSource'] ?? [];
  const ownerOptions = dropdowns['Users'] ?? [];
  const communicationOptions = COMMUNICATION_TYPE_OPTIONS;
  const counselorOptions = dropdowns['Users'] ?? [];
  const currentStatusOptions = statusOptions;

  useEffect(() => {
    if (!pendingStatusName || statusOptions.length === 0) return;
    const matched = statusOptions.find(
      item => item.name.trim().toLowerCase() === pendingStatusName.trim().toLowerCase(),
    );
    if (matched) {
      setFilters(previous => ({ ...previous, statusId: toId(matched.id) }));
    }
    setPendingStatusName(null);
  }, [pendingStatusName, statusOptions]);

  // First option of a dropdown that clears the selection (id 0), like the
  // "All Statuses" / "Select Course" entries of the web <select>.
  const withAll = (label: string, options: Option[]): Option[] =>
    options.length ? [{ id: 0, name: label }, ...options] : [];

  // 0 (the "All" entry) -> null so no filter is sent.
  const toId = (value: number | string): number | null =>
    Number(value) || null;

  const updateFilter = <K extends keyof LeadFilterState>(
    key: K,
    value: LeadFilterState[K],
  ) => {
    setFilters(previous => ({ ...previous, [key]: value }));
  };

  const updateAdvanced = <K extends keyof AdvancedState>(
    key: K,
    value: AdvancedState[K],
  ) => {
    setAdvanced(previous => ({ ...previous, [key]: value }));
  };

  const setMultiValue = (key: MultiKey, value: number[]) => {
    setMulti(previous => ({ ...previous, [key]: value }));
  };

  /*
   * Reset clears the filter form inputs on screen without navigating back.
   * User can modify options and tap 'Apply Filters' when ready.
   */
  const resetFilters = () => {
    setPendingStatusName(null);
    setFilters({ ...initialLeadFilterState });

    setMulti({
      counselorIds: [],
      currentStatusIds: [],
      channelIds: [],
      uniqueSourceIds: [],
      communicationTypeIds: [],
    });

    setAdvanced({
      isTouched: null,
      preferredCourseOperator: 'Equal To',
      programOperator: 'Equal To',
      isPrimaryEmailPresent: null,
      isPrimaryMobilePresent: null,
      isParentMobilePresent: null,
      creationFrom: null,
      creationTo: null,
      modificationFrom: null,
      modificationTo: null,
      nextActionFrom: null,
      nextActionTo: null,
    });

    setSubStatuses([]);
    setCourseOptions(allCourseOptions);
    setOpenDropdown(null);
    setMultiModal(null);
    setDateModal(null);

    showToast('Filters reset');
  };

  const convertYesNo = (value: YesNoValue): boolean | null => {
    if (value === 'Yes') return true;
    if (value === 'No') return false;
    return null;
  };

  const getAgeRange = (
    value: number | null,
  ): { from: number | null; to: number | null } => {
    switch (value) {
      case 1: return { from: 0, to: 0 };
      case 2: return { from: 1, to: 7 };
      case 3: return { from: 8, to: 15 };
      case 4: return { from: 16, to: 30 };
      case 5: return { from: 31, to: 60 };
      case 6: return { from: 61, to: 90 };
      case 7: return { from: 91, to: null };
      default: return { from: null, to: null };
    }
  };

  /* Keep payload generation aligned with web buildLeadFilterApiParams (LeadAssignedFilterDto). */
  const buildFilterPayload = () => {
    const selectedStatusName = filters.statusId
      ? (statusOptions.find(item => String(item.id) === String(filters.statusId))?.name ?? pendingStatusName ?? undefined)
      : (pendingStatusName ?? undefined);
    const hasMultiStatus = multi.currentStatusIds.length > 0;
    const hasChannelIds = multi.channelIds.length > 0;
    const hasUniqueSourceIds = multi.uniqueSourceIds.length > 0;

    const raw: Record<string, any> = {
      PageNumber: 1,
      PageSize: 10,
      Status: selectedStatusName,
      StatusId: hasMultiStatus
        ? multi.currentStatusIds[0]
        : (!selectedStatusName && filters.statusId ? filters.statusId : undefined),
      StatusIds: hasMultiStatus ? multi.currentStatusIds : undefined,
      SubStatusId: filters.subStatusId ?? undefined,
      SubStatusIds: filters.subStatusId ? [filters.subStatusId] : undefined,
      ChannelId: hasChannelIds ? multi.channelIds[0] : (filters.channelId ?? undefined),
      ChannelIds: hasChannelIds ? multi.channelIds : undefined,
      AssignedTo: filters.leadOwnerId ?? undefined,
      // Backend LeadAssignedFilterDto swaps Program/Course:
      // PreferredCourse* holds Program, Program* holds Course.
      PreferredCourseId: filters.programId ?? undefined,
      PreferredCourseIds: filters.programId ? [filters.programId] : undefined,
      PreferredCourseOperator: filters.programId ? advanced.programOperator : undefined,
      ProgramId: filters.preferredCourseId ?? undefined,
      ProgramIds: filters.preferredCourseId ? [filters.preferredCourseId] : undefined,
      ProgramOperator: filters.preferredCourseId ? advanced.preferredCourseOperator : undefined,
      ShiftId: filters.shiftId ?? undefined,
      SourceId: filters.sourceId ?? undefined,
      SourceIds: filters.sourceId ? [filters.sourceId] : undefined,
      LeadAgeFrom: filters.leadAgeFrom ?? undefined,
      LeadAgeTo: filters.leadAgeTo ?? undefined,
      CounselorIds: multi.counselorIds.length ? multi.counselorIds : undefined,
      UniqueSourceId: hasUniqueSourceIds ? multi.uniqueSourceIds[0] : undefined,
      UniqueSourceIds: hasUniqueSourceIds ? multi.uniqueSourceIds : undefined,
      CommunicationTypes: multi.communicationTypeIds.length ? multi.communicationTypeIds : undefined,
      IsTouched: advanced.isTouched ?? undefined,
      IsPrimaryEmailPresent: advanced.isPrimaryEmailPresent ?? undefined,
      IsPrimaryMobilePresent: advanced.isPrimaryMobilePresent ?? undefined,
      IsParentMobilePresent: advanced.isParentMobilePresent ?? undefined,
      FromCreationDate: advanced.creationFrom || undefined,
      ToCreationDate: advanced.creationTo || undefined,
      FromModificationDate: advanced.modificationFrom || undefined,
      ToModificationDate: advanced.modificationTo || undefined,
      FromNextActionDate: advanced.nextActionFrom || undefined,
      ToNextActionDate: advanced.nextActionTo || undefined,
    };
    return Object.fromEntries(Object.entries(raw).filter(([, value]) =>
      value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && value.length === 0),
    ));
  };

  const hasSelectedFilters = (payload: Record<string, any>) =>
    Object.keys(payload).some(k => k !== 'PageNumber' && k !== 'PageSize');

  const getSavableFilterPayload = (): Record<string, any> | null => {
    const filterPayload = buildFilterPayload();
    if (!hasSelectedFilters(filterPayload)) {
      showToast('Please select at least one filter before saving.');
      return null;
    }
    return filterPayload;
  };

  const handleApply = () => {
    const payload = buildFilterPayload();
    const hasActiveFilters = hasSelectedFilters(payload);
    void trackGoogleAnalyticsEvent('lead_filter_applied', { has_active_filters: hasActiveFilters });
    onApply(hasActiveFilters ? payload : null);
  };

  const handleSaveFilter = () => {
    if (!getSavableFilterPayload()) return;

    setSaveFilterName('');
    setSaveModalVisible(true);
  };

  const handleConfirmSaveFilter = async () => {
    const name = saveFilterName.trim();
    if (!name) return;

    const filterPayload = getSavableFilterPayload();
    if (!filterPayload) return;

    try {
      setSaving(true);

      await createSavedFilter({
        filterName: name,
        visibleUserIds: multi.counselorIds,
        filter: filterPayload,
      });

      void trackGoogleAnalyticsEvent('lead_filter_saved');
      setSaveModalVisible(false);

      showToast('Filter saved successfully.');
    } catch (error) {
      console.error('Save filter failed', error);
      showToast('Unable to save filter.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenSavedFilters = async () => {
    try {
      const response = await getSavedFilters();
      const data = response.data?.data ?? [];
      setSavedFilters(data);
      setSavedModalVisible(true);
    } catch (error) {
      console.error('Load saved filters failed', error);
      showToast('Unable to load saved filters.');
    }
  };

  const handleLoadSavedFilter = async (id: string) => {
    try {
      const response = await getSavedFilterById(id);
      const saved = response.data?.data;
      if (!saved?.filter) return;

      let savedFilter = saved.filter;
      if (typeof savedFilter === 'string') {
        try {
          savedFilter = JSON.parse(savedFilter);
        } catch {
          return;
        }
      }
      const hydratedSaved = mapIncomingToState(savedFilter);
      setPendingStatusName(hydratedSaved.statusName);
      setFilters(previous => ({ ...initialLeadFilterState, ...hydratedSaved.filters, pageNumber: 1 }));
      setMulti({
        counselorIds: [],
        currentStatusIds: [],
        channelIds: [],
        uniqueSourceIds: [],
        communicationTypeIds: [],
        ...hydratedSaved.multi,
      });
      setAdvanced({
        isTouched: null,
        preferredCourseOperator: 'Equal To',
        programOperator: 'Equal To',
        isPrimaryEmailPresent: null,
        isPrimaryMobilePresent: null,
        isParentMobilePresent: null,
        creationFrom: null,
        creationTo: null,
        modificationFrom: null,
        modificationTo: null,
        nextActionFrom: null,
        nextActionTo: null,
        ...hydratedSaved.advanced,
      });

      setSavedModalVisible(false);
    } catch (error) {
      console.error('Loading saved filter failed', error);
      showToast('Unable to load selected filter.');
    }
  };

  const selectedAge = useMemo(() => {
    const from = filters.leadAgeFrom;
    const to = filters.leadAgeTo;

    if (from === null && to === null) return 'All Ages';
    if (from === 0 && to === 0) return 'Today';
    if (from === 1 && to === 7) return '1 - 7 Days';
    if (from === 8 && to === 15) return '8 - 15 Days';
    if (from === 16 && to === 30) return '16 - 30 Days';
    if (from === 31 && to === 60) return '31 - 60 Days';
    if (from === 61 && to === 90) return '61 - 90 Days';
    if (from === 91 && to === null) return '90+ Days';
    return 'All Ages';
  }, [filters.leadAgeFrom, filters.leadAgeTo]);

  const yesNoText = (value: boolean | null) => {
    if (value === true) return 'Yes';
    if (value === false) return 'No';
    return 'Select';
  };

  const optionName = (
    options: Option[],
    value: number | string | null,
  ) => {
    if (value === null || value === undefined) return 'Select';

    return (
      options.find(
        item => String(item.id) === String(value),
      )?.name ?? 'Select'
    );
  };

  const multiName = (options: Option[], ids: number[]) => {
    if (!ids.length) return 'Select';

    const names = ids
      .map(id =>
        options.find(
          item => String(item.id) === String(id),
        )?.name,
      )
      .filter(Boolean);

    if (!names.length) return 'Select';
    if (names.length === 1) return names[0] as string;
    return `${names.length} selected`;
  };

  const setDateValue = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const value = `${year}-${month}-${day}`;

    if (dateModal === 'creationFrom') updateAdvanced('creationFrom', value);
    if (dateModal === 'creationTo') updateAdvanced('creationTo', value);
    if (dateModal === 'modificationFrom') updateAdvanced('modificationFrom', value);
    if (dateModal === 'modificationTo') updateAdvanced('modificationTo', value);
    if (dateModal === 'nextActionFrom') updateAdvanced('nextActionFrom', value);
    if (dateModal === 'nextActionTo') updateAdvanced('nextActionTo', value);

    setCalendarSelectedDate(date);
    setCalendarMonth(startOfMonth(date));
    setDateModal(null);
  };

  const openDatePicker = (field: DateField) => {
    let value: string | null = null;

    if (field === 'creationFrom') value = advanced.creationFrom;
    if (field === 'creationTo') value = advanced.creationTo;
    if (field === 'modificationFrom') value = advanced.modificationFrom;
    if (field === 'modificationTo') value = advanced.modificationTo;
    if (field === 'nextActionFrom') value = advanced.nextActionFrom;
    if (field === 'nextActionTo') value = advanced.nextActionTo;

    const initialDate = value
      ? new Date(`${value}T00:00:00`)
      : new Date();

    setCalendarSelectedDate(initialDate);
    setCalendarMonth(startOfMonth(initialDate));
    setDateModal(field);
  };

  const renderDropdownModal = (
    key: string,
    title: string,
    options: Option[],
    value: number | string | null,
    onSelect: (value: number | string) => void,
  ) => {
    const visibleOptions = key === 'leadOwner'
      ? options.filter(option =>
          option.name.toLowerCase().includes(ownerSearch.trim().toLowerCase()),
        )
      : options;

    const iosModalOverlayPadding =
      Platform.OS === 'ios'
        ? {
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 20),
          }
        : undefined;

    return (
    <Modal
      transparent
      visible={openDropdown === key}
      animationType="fade"
      presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
      onRequestClose={() => setOpenDropdown(null)}
    >
      <KeyboardAvoidingView
        style={styles.modalKeyboardAvoid}
        behavior="padding"
        enabled={Platform.OS === 'ios'}
      >
      <Pressable
        style={[styles.modalOverlay, iosModalOverlayPadding]}
        onPress={() => setOpenDropdown(null)}
      >
        <Pressable
          style={[styles.modalCard, Platform.OS === 'ios' && styles.iosModalShadow]}
          onPress={event => event.stopPropagation()}
        >
          <Text
            style={styles.modalTitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {title}
          </Text>

          {key === 'leadOwner' && (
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
          )}

          {options.length === 0 ? (
            <Text style={styles.emptyText}>No options available.</Text>
          ) : (
            visibleOptions.length === 0 ? (
              <Text style={styles.emptyText}>No owners match your search.</Text>
            ) : (
            <FlatList
              data={visibleOptions}
              keyExtractor={item => String(item.id)}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
              contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
              renderItem={({ item }) => {
                const selected =
                  String(item.id) === String(value);

                return (
                  <TouchableOpacity
                    style={[
                      styles.modalOption,
                      selected && styles.modalOptionSelected,
                    ]}
                    onPress={() => {
                      onSelect(item.id);
                      setOpenDropdown(null);
                    }}
                  >
                    <Text
                      style={[
                        styles.modalOptionText,
                        selected && styles.modalOptionTextSelected,
                      ]}
                      maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                    >
                      {item.name}
                    </Text>

                    {selected && (
                      <MaterialIcons
                        name="check"
                        size={20}
                        color="#596AF0"
                      />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
            )
          )}

          <TouchableOpacity
            style={styles.modalCancel}
            onPress={() => setOpenDropdown(null)}
          >
            <Text
              style={styles.modalCancelText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Cancel
            </Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
      </KeyboardAvoidingView>
    </Modal>
    );
  };

  const renderMultiModal = (
    key: MultiKey,
    title: string,
    options: Option[],
  ) => {
    const selected = multi[key];

    const iosModalOverlayPadding =
      Platform.OS === 'ios'
        ? {
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 20),
          }
        : undefined;

    return (
      <Modal
        transparent
        visible={multiModal === key}
        animationType="fade"
        presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
        onRequestClose={() => setMultiModal(null)}
      >
        <Pressable
          style={[styles.modalOverlay, iosModalOverlayPadding]}
          onPress={() => setMultiModal(null)}
        >
          <Pressable
            style={[styles.modalCard, Platform.OS === 'ios' && styles.iosModalShadow]}
            onPress={event => event.stopPropagation()}
          >
            <Text
              style={styles.modalTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {title}
            </Text>

            {options.length === 0 ? (
              <Text style={styles.emptyText}>No options available.</Text>
            ) : (
              <FlatList
                data={options}
                keyExtractor={item => String(item.id)}
                showsVerticalScrollIndicator={false}
                contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
                renderItem={({ item }) => {
                  const id = Number(item.id);
                  const checked = selected.includes(id);

                  return (
                    <TouchableOpacity
                      style={styles.multiOption}
                      onPress={() => {
                        const next = checked
                          ? selected.filter(
                              current => current !== id,
                            )
                          : [...selected, id];

                        setMultiValue(key, next);
                      }}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          checked && styles.checkboxChecked,
                        ]}
                      >
                        {checked && (
                          <MaterialIcons
                            name="check"
                            size={16}
                            color="#FFFFFF"
                          />
                        )}
                      </View>

                      <Text
                        style={styles.multiOptionText}
                        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                      >
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                  );
                }}
              />
            )}

            <TouchableOpacity
              style={styles.modalPrimaryButton}
              onPress={() => setMultiModal(null)}
            >
              <Text
                style={styles.modalPrimaryButtonText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                Done
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  const renderDateModal = () => {
    if (!dateModal) return null;

    const days = buildCalendarDays(calendarMonth);

    const monthLabel =
      calendarMonth.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });

    let title = 'Select Date';
    if (dateModal === 'creationFrom') title = 'Creation Date (From)';
    if (dateModal === 'creationTo') title = 'Creation Date (To)';
    if (dateModal === 'modificationFrom') title = 'Modification Date (From)';
    if (dateModal === 'modificationTo') title = 'Modification Date (To)';
    if (dateModal === 'nextActionFrom') title = 'Next Action Date (From)';
    if (dateModal === 'nextActionTo') title = 'Next Action Date (To)';

    const iosModalOverlayPadding =
      Platform.OS === 'ios'
        ? {
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 20),
          }
        : undefined;

    return (
      <Modal
        transparent
        visible={Boolean(dateModal)}
        animationType="fade"
        presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
        onRequestClose={() => setDateModal(null)}
      >
        <Pressable
          style={[styles.modalOverlay, iosModalOverlayPadding]}
          onPress={() => setDateModal(null)}
        >
          <Pressable
            style={[
              styles.calendarModalCard,
              Platform.OS === 'ios' && styles.iosCalendarModalCard,
              Platform.OS === 'ios' && styles.iosModalShadow,
            ]}
            onPress={event => event.stopPropagation()}
          >
            <ScrollView
              bounces={false}
              showsVerticalScrollIndicator={false}
              contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
            >
              <Text
                style={styles.modalTitle}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                {title}
              </Text>

              <View style={styles.monthRow}>
                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    setCalendarMonth(
                      current =>
                        new Date(
                          current.getFullYear(),
                          current.getMonth() - 1,
                          1,
                        ),
                    )
                  }
                  style={styles.navButton}
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                >
                  <MaterialIcons
                    name="chevron-left"
                    size={24}
                    color="#374151"
                  />
                </Pressable>

                <Text
                  style={styles.monthTitle}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                >
                  {monthLabel}
                </Text>

                <Pressable
                  hitSlop={8}
                  onPress={() =>
                    setCalendarMonth(
                      current =>
                        new Date(
                          current.getFullYear(),
                          current.getMonth() + 1,
                          1,
                        ),
                    )
                  }
                  style={styles.navButton}
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                >
                  <MaterialIcons
                    name="chevron-right"
                    size={24}
                    color="#374151"
                  />
                </Pressable>
              </View>

              <View style={styles.weekRow}>
                {WEEK_DAYS.map(day => (
                  <Text
                    key={day}
                    style={styles.weekDay}
                    maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                  >
                    {day}
                  </Text>
                ))}
              </View>

              <View style={styles.calendarGrid}>
                {days.map(({ date, day, current }) => {
                  const selected = sameDate(
                    date,
                    calendarSelectedDate,
                  );

                  return (
                    <Pressable
                      key={date.toISOString()}
                      onPress={() => setDateValue(date)}
                      style={styles.dayCell}
                    >
                      <View
                        style={[
                          styles.dayCircle,
                          selected && styles.selectedCircle,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            !current && styles.otherMonth,
                            selected && styles.selectedText,
                          ]}
                          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                        >
                          {day}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setDateModal(null)}
              >
                <Text
                  style={styles.modalCancelText}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                >
                  Cancel
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    );
  };

  return (
    <SafeAreaView
      style={styles.container}
      edges={['bottom']}
    >
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={onBack}
          activeOpacity={0.7}
          hitSlop={
            Platform.OS === 'ios'
              ? { top: 6, bottom: 6, left: 6, right: 6 }
              : undefined
          }
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <MaterialIcons
            name="arrow-back"
            size={24}
            color="#172126"
          />
        </TouchableOpacity>

        <Text
          style={styles.headerTitle}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Lead Filters
        </Text>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
        keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : undefined}
        keyboardShouldPersistTaps={Platform.OS === 'ios' ? 'handled' : undefined}
      >
        {/* SAVE / LOAD */}
        <View style={styles.topActions}>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleOpenSavedFilters}
          >
            <MaterialIcons
              name="folder-open"
              size={18}
              color="#343B45"
            />
            <Text
              style={styles.secondaryButtonText}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              Load Saved Filter
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleSaveFilter}
            disabled={saving}
          >
            <MaterialIcons name="save" size={18} color="#343B45" />
            <Text
              style={styles.secondaryButtonText}
              numberOfLines={1}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
            >
              {saving ? 'Saving...' : 'Save Filter'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* BASIC */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <MaterialIcons name="layers" size={18} color="#343B8F" />
            <Text style={styles.basicTitle}>Basic Filters</Text>
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown
                label="Status"
                placeholder="All Statuses"
                value={optionName(statusOptions, filters.statusId)}
                loading={loadingDropdowns}
                onPress={() => setOpenDropdown('status')}
              />
            </View>

            <View style={styles.fieldCol}>
              <FilterDropdown
                label="Program"
                placeholder="Select Program"
                value={optionName(programOptions, filters.programId)}
                loading={loadingDropdowns}
                onPress={() => setOpenDropdown('program')}
              />
            </View>
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown
                label="Preferred Course"
                placeholder="Select Course"
                value={optionName(courseOptions, filters.preferredCourseId)}
                loading={loadingDropdowns}
                onPress={() => setOpenDropdown('preferredCourse')}
              />
            </View>

            <View style={styles.fieldCol}>
              <FilterDropdown
                label="Source"
                placeholder="Select Source"
                value={optionName(sourceOptions, filters.sourceId)}
                loading={loadingDropdowns}
                onPress={() => setOpenDropdown('source')}
              />
            </View>
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown
                label="Lead Age"
                placeholder="All Ages"
                value={selectedAge === 'All Ages' ? 'Select' : selectedAge}
                onPress={() => setOpenDropdown('leadAge')}
              />
            </View>

            <View style={styles.fieldCol}>
              <FilterDropdown
                label="Lead Owner"
                placeholder="All Lead Owners"
                value={optionName(ownerOptions, filters.leadOwnerId)}
                loading={loadingDropdowns}
                disabled={!loadingDropdowns && ownerOptions.length === 0}
                onPress={() => {
                  setOwnerSearch('');
                  setOpenDropdown('leadOwner');
                }}
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <MaterialIcons name="tune" size={18} color="#343B8F" />
            <Text style={styles.basicTitle}>More Filters</Text>
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Counselor / Grouping" value={multiName(counselorOptions, multi.counselorIds)} onPress={() => setMultiModal('counselorIds')} />
            </View>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Current Status (multiple)" value={multiName(currentStatusOptions, multi.currentStatusIds)} onPress={() => setMultiModal('currentStatusIds')} />
            </View>
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Channels (multiple)" value={multiName(channelOptions, multi.channelIds)} onPress={() => setMultiModal('channelIds')} />
            </View>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Unique Sources (multiple)" value={multiName(uniqueSourceOptions, multi.uniqueSourceIds)} onPress={() => setMultiModal('uniqueSourceIds')} />
            </View>
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Communication Type" value={multiName(communicationOptions, multi.communicationTypeIds)} onPress={() => setMultiModal('communicationTypeIds')} />
            </View>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Is Touched" value={yesNoText(advanced.isTouched)} onPress={() => setOpenDropdown('isTouched')} />
            </View>
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Course Match" value={advanced.preferredCourseOperator} disabled={!filters.preferredCourseId} onPress={() => setOpenDropdown('preferredCourseOperator')} />
            </View>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Program Match" value={advanced.programOperator} disabled={!filters.programId} onPress={() => setOpenDropdown('programOperator')} />
            </View>
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Primary Email Present" value={yesNoText(advanced.isPrimaryEmailPresent)} onPress={() => setOpenDropdown('primaryEmail')} />
            </View>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Primary Mobile Present" value={yesNoText(advanced.isPrimaryMobilePresent)} onPress={() => setOpenDropdown('primaryMobile')} />
            </View>
          </View>

          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown label="Parent Mobile Present" value={yesNoText(advanced.isParentMobilePresent)} onPress={() => setOpenDropdown('parentMobile')} />
            </View>
            <View style={styles.fieldCol} />
          </View>

          <Text style={styles.fieldLabel}>Creation Date Range</Text>
          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown label="From" value={advanced.creationFrom ?? 'Select Date'} onPress={() => openDatePicker('creationFrom')} />
            </View>
            <View style={styles.fieldCol}>
              <FilterDropdown label="To" value={advanced.creationTo ?? 'Select Date'} onPress={() => openDatePicker('creationTo')} />
            </View>
          </View>

          <Text style={styles.fieldLabel}>Modification Date Range</Text>
          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown label="From" value={advanced.modificationFrom ?? 'Select Date'} onPress={() => openDatePicker('modificationFrom')} />
            </View>
            <View style={styles.fieldCol}>
              <FilterDropdown label="To" value={advanced.modificationTo ?? 'Select Date'} onPress={() => openDatePicker('modificationTo')} />
            </View>
          </View>

          <Text style={styles.fieldLabel}>Next Action Date Range</Text>
          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <FilterDropdown label="From" value={advanced.nextActionFrom ?? 'Select Date'} onPress={() => openDatePicker('nextActionFrom')} />
            </View>
            <View style={styles.fieldCol}>
              <FilterDropdown label="To" value={advanced.nextActionTo ?? 'Select Date'} onPress={() => openDatePicker('nextActionTo')} />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* BOTTOM ACTIONS */}
      <View
        style={[
          styles.bottomActions,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
      >
        <TouchableOpacity
          style={styles.resetButton}
          onPress={resetFilters}
        >
          <Text
            style={styles.resetText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Reset
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.applyButton}
          onPress={handleApply}
        >
          <Text
            style={styles.applyText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Apply Filters
          </Text>
        </TouchableOpacity>
      </View>

      {/* NORMAL DROPDOWNS */}

      {renderDropdownModal(
        'status',
        'Status',
        withAll('All Statuses', statusOptions),
        filters.statusId ?? 0,
        value => updateFilter('statusId', toId(value)),
      )}

      {renderDropdownModal(
        'program',
        'Program',
        withAll('Select Program', programOptions),
        filters.programId ?? 0,
        value =>
          // Preferred Course depends on the program, so clear it when the
          // program changes.
          setFilters(previous => ({
            ...previous,
            programId: toId(value),
            preferredCourseId: null,
          })),
      )}

      {renderDropdownModal(
        'preferredCourse',
        'Preferred Course',
        withAll('Select Course', courseOptions),
        filters.preferredCourseId ?? 0,
        value => updateFilter('preferredCourseId', toId(value)),
      )}

      {renderDropdownModal(
        'source',
        'Source',
        withAll('Select Source', sourceOptions),
        filters.sourceId ?? 0,
        value => updateFilter('sourceId', toId(value)),
      )}

      {renderDropdownModal(
        'leadOwner',
        'Lead Owner',
        withAll('All Lead Owners', ownerOptions),
        filters.leadOwnerId ?? 0,
        value => updateFilter('leadOwnerId', toId(value)),
      )}

      {renderDropdownModal(
        'leadAge',
        'Lead Age',
        AGE_OPTIONS,
        AGE_OPTIONS.find(o => o.name === selectedAge)?.id ?? null,
        value => {
          const range = getAgeRange(Number(value));

          setFilters(previous => ({
            ...previous,
            leadAgeFrom: range.from,
            leadAgeTo: range.to,
          }));

          setOpenDropdown(null);
        },
      )}

      {/* YES / NO */}

      {renderDropdownModal(
        'isTouched',
        'Is Touched',
        YES_NO_OPTIONS,
        advanced.isTouched === null
          ? null
          : advanced.isTouched
          ? 'Yes'
          : 'No',
        value =>
          updateAdvanced(
            'isTouched',
            convertYesNo(String(value) as YesNoValue),
          ),
      )}

      {renderDropdownModal(
        'preferredCourseAdvanced',
        'Select Course',
        courseOptions,
        filters.preferredCourseId,
        value => updateFilter('preferredCourseId', Number(value)),
      )}

      {renderDropdownModal(
        'programAdvanced',
        'Select Program',
        programOptions,
        filters.programId,
        value => updateFilter('programId', Number(value)),
      )}

      {renderDropdownModal(
        'preferredCourseOperator',
        'Preferred Course Operator',
        OPERATOR_OPTIONS,
        advanced.preferredCourseOperator,
        value =>
          updateAdvanced('preferredCourseOperator', String(value)),
      )}

      {renderDropdownModal(
        'programOperator',
        'Program Operator',
        OPERATOR_OPTIONS,
        advanced.programOperator,
        value => updateAdvanced('programOperator', String(value)),
      )}

      {renderDropdownModal(
        'primaryEmail',
        'Is Primary Email Present',
        YES_NO_OPTIONS,
        advanced.isPrimaryEmailPresent === null
          ? null
          : advanced.isPrimaryEmailPresent
          ? 'Yes'
          : 'No',
        value =>
          updateAdvanced(
            'isPrimaryEmailPresent',
            convertYesNo(String(value) as YesNoValue),
          ),
      )}

      {renderDropdownModal(
        'primaryMobile',
        'Is Primary Mobile Present',
        YES_NO_OPTIONS,
        advanced.isPrimaryMobilePresent === null
          ? null
          : advanced.isPrimaryMobilePresent
          ? 'Yes'
          : 'No',
        value =>
          updateAdvanced(
            'isPrimaryMobilePresent',
            convertYesNo(String(value) as YesNoValue),
          ),
      )}

      {renderDropdownModal(
        'parentMobile',
        'Is Parent Mobile Present',
        YES_NO_OPTIONS,
        advanced.isParentMobilePresent === null
          ? null
          : advanced.isParentMobilePresent
          ? 'Yes'
          : 'No',
        value =>
          updateAdvanced(
            'isParentMobilePresent',
            convertYesNo(String(value) as YesNoValue),
          ),
      )}

      {/* MULTI SELECT */}

      {renderMultiModal('counselorIds', 'Select Counselor / Grouping', counselorOptions)}
      {renderMultiModal('currentStatusIds', 'Current Status', currentStatusOptions)}
      {renderMultiModal('channelIds', 'Channel', channelOptions)}
      {renderMultiModal('uniqueSourceIds', 'Unique Source', uniqueSourceOptions)}
      {renderMultiModal('communicationTypeIds', 'Communication Type', communicationOptions)}

      {/* CALENDAR */}

      {renderDateModal()}

      {/* SAVE FILTER NAME MODAL */}

      <Modal
        transparent
        visible={saveModalVisible}
        animationType="fade"
        presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
        onRequestClose={() => setSaveModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalKeyboardAvoid}
          behavior="padding"
          enabled={Platform.OS === 'ios'}
        >
        <Pressable
          style={[
            styles.modalOverlay,
            Platform.OS === 'ios' && {
              paddingTop: Math.max(insets.top, 20),
              paddingBottom: Math.max(insets.bottom, 20),
            },
          ]}
          onPress={() => setSaveModalVisible(false)}
        >
          <Pressable
            style={[styles.modalCard, Platform.OS === 'ios' && styles.iosModalShadow]}
            onPress={event => event.stopPropagation()}
          >
            <Text
              style={styles.modalTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Save Filter
            </Text>

            <TextInput
              style={styles.saveFilterInput}
              value={saveFilterName}
              onChangeText={setSaveFilterName}
              placeholder="Enter filter name"
              placeholderTextColor="#A0A9AE"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => Keyboard.dismiss()}
              clearButtonMode={Platform.OS === 'ios' ? 'while-editing' : undefined}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            />

            <TouchableOpacity
              style={styles.modalPrimaryButton}
              onPress={handleConfirmSaveFilter}
              disabled={saving || !saveFilterName.trim()}
            >
              <Text
                style={styles.modalPrimaryButtonText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                {saving ? 'Saving...' : 'Save'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setSaveModalVisible(false)}
            >
              <Text
                style={styles.modalCancelText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                Cancel
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* SAVED FILTERS */}

      <Modal
        transparent
        visible={savedModalVisible}
        animationType="fade"
        presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
        onRequestClose={() => setSavedModalVisible(false)}
      >
        <Pressable
          style={[
            styles.modalOverlay,
            Platform.OS === 'ios' && {
              paddingTop: Math.max(insets.top, 20),
              paddingBottom: Math.max(insets.bottom, 20),
            },
          ]}
          onPress={() => setSavedModalVisible(false)}
        >
          <Pressable
            style={[styles.modalCard, Platform.OS === 'ios' && styles.iosModalShadow]}
            onPress={event => event.stopPropagation()}
          >
            <Text
              style={styles.modalTitle}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Load Saved Filter
            </Text>

            {savedFilters.length === 0 ? (
              <Text style={styles.emptyText}>
                No saved filters found.
              </Text>
            ) : (
              <FlatList
                data={savedFilters}
                keyExtractor={item => String(item.id)}
                showsVerticalScrollIndicator={false}
                contentInsetAdjustmentBehavior={Platform.OS === 'ios' ? 'never' : undefined}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.savedFilterItem}
                    onPress={() =>
                      handleLoadSavedFilter(String(item.id))
                    }
                  >
                    <View style={styles.savedFilterIcon}>
                      <MaterialIcons
                        name="filter-list"
                        size={20}
                        color="#596AF0"
                      />
                    </View>

                    <View style={styles.savedFilterInfo}>
                      <Text
                        style={styles.savedFilterName}
                        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                      >
                        {item.filterName}
                      </Text>

                      <Text
                        style={styles.savedFilterMeta}
                        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
                      >
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleDateString()
                          : ''}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}

            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setSavedModalVisible(false)}
            >
              <Text
                style={styles.modalCancelText}
                maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
              >
                Close
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

/* =========================================================
   SMALL UI COMPONENTS
========================================================= */

interface FilterDropdownProps {
  label: string;
  value: string;
  placeholder?: string;
  required?: boolean;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

function FilterDropdown({
  label,
  value,
  placeholder,
  required = false,
  loading = false,
  disabled = false,
  onPress,
}: FilterDropdownProps) {
  const hasValue =
    value !== 'Select' && value !== 'Select Date';

  return (
    <View style={styles.field}>
      <Text
        style={styles.fieldLabel}
        maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
      >
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>

      <TouchableOpacity
        style={[
          styles.dropdown,
          hasValue && styles.dropdownValue,
          disabled && styles.dropdownDisabled,
        ]}
        onPress={onPress}
        disabled={disabled}
        activeOpacity={0.75}
      >
        {loading ? (
          <Skeleton width="45%" height={14} variant="rounded" />
        ) : (
          <Text
            style={[
              styles.dropdownText,
              hasValue && styles.dropdownTextValue,
              disabled && styles.dropdownTextDisabled,
            ]}
            numberOfLines={1}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {hasValue ? value : placeholder ?? value}
          </Text>
        )}

        <View style={styles.arrowContainer}>
          <MaterialIcons
            name="keyboard-arrow-down"
            size={20}
            color={disabled ? '#C3CACE' : '#4F5A60'}
          />
        </View>
      </TouchableOpacity>
    </View>
  );
}

interface OperatorAndDropdownProps {
  operatorLabel: string;
  operatorValue: string;
  operators: Option[];
  onOperatorPress: () => void;
  value: string;
  onValuePress: () => void;
}

function OperatorAndDropdown({
  operatorLabel,
  operatorValue,
  onOperatorPress,
  value,
  onValuePress,
}: OperatorAndDropdownProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{operatorLabel}</Text>

      <View style={styles.operatorRow}>
        <TouchableOpacity
          style={styles.operatorButton}
          onPress={onOperatorPress}
        >
          <Text style={styles.operatorText} numberOfLines={1}>
            {operatorValue}
          </Text>
          <MaterialIcons
            name="keyboard-arrow-down"
            size={20}
            color="#7A858B"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.operatorValueButton}
          onPress={onValuePress}
        >
          <Text
            style={[
              styles.operatorValueText,
              value !== 'Select' && styles.dropdownTextValue,
            ]}
            numberOfLines={1}
          >
            {value}
          </Text>
          <MaterialIcons
            name="keyboard-arrow-down"
            size={20}
            color="#7A858B"
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8FA' },

  header: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },

  backButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 18,
    fontWeight: '800',
    color: '#172126',
  },

  headerSpacer: { width: 40 },

  content: { padding: 16, paddingBottom: 120 },

  topActions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },

  secondaryButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D7DCE5',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 8,
  },

  secondaryButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#343B45',
  },

  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E6E8ED',
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#172126',
    marginBottom: 18,
  },

  subSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#343B45',
    marginBottom: 12,
  },

  sectionSpacing: { marginTop: 8 },

  rangeLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4F5A60',
    marginBottom: 8,
    marginTop: 4,
  },

  dateRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },

  dateField: { flex: 1 },

  field: { marginBottom: 14 },

  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F5A60',
    marginBottom: 6,
  },

  required: { color: '#E05252' },

  dropdown: {
    minHeight: Platform.OS === 'ios' ? 44 : 42,
    backgroundColor: '#F8FAFB',
    borderWidth: 1,
    borderColor: '#E3E8EA',
    borderRadius: 10,
    paddingLeft: 12,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  dropdownValue: {
    backgroundColor: '#FFFFFF',
    borderColor: '#DCE5E3',
  },

  dropdownText: {
    flex: 1,
    color: '#A0A9AE',
    fontSize: 13,
  },

  dropdownTextValue: {
    color: '#172126',
    fontWeight: '600',
  },

  dropdownDisabled: {
    backgroundColor: '#F3F5F6',
    borderColor: '#ECEFF1',
  },

  dropdownTextDisabled: {
    color: '#C3CACE',
  },

  arrowContainer: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },

  basicTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#172126',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },

  fieldRow: {
    flexDirection: 'column',
  },

  fieldCol: {
    width: '100%',
  },

  operatorRow: { flexDirection: 'row', gap: 8 },

  operatorButton: {
    flex: 0.9,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E3E8EA',
    backgroundColor: '#F8FAFB',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  operatorValueButton: {
    flex: 1.2,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E3E8EA',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  operatorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#343B45',
  },

  operatorValueText: {
    flex: 1,
    fontSize: 12,
    color: '#A0A9AE',
  },

  saveFilterInput: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#E3E8EA',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 14,
    color: '#172126',
    marginBottom: 14,
  },

  bottomActions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },

  resetButton: {
    flex: 1,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D7DCE5',
    backgroundColor: '#FFFFFF',
  },

  resetText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#343B45',
  },

  applyButton: {
    flex: 1.5,
    height: 48,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#596AF0',
  },

  applyText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  modalKeyboardAvoid: {
    flex: 1,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    padding: 20,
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
    color: '#343B45',
    fontSize: 14,
  },

  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    maxHeight: '82%',
    padding: 16,
  },

  calendarModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
  },

  iosCalendarModalCard: {
    maxHeight: '88%',
  },

  iosModalShadow: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
  },

  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#172126',
    marginBottom: 14,
  },

  modalOption: {
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },

  modalOptionSelected: {
    backgroundColor: '#F4F5FF',
    borderRadius: 8,
  },

  modalOptionText: { fontSize: 14, color: '#343B45' },

  modalOptionTextSelected: {
    color: '#596AF0',
    fontWeight: '700',
  },

  multiOption: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F2',
  },

  checkbox: {
    width: 21,
    height: 21,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#C9D0D5',
    alignItems: 'center',
    justifyContent: 'center',
  },

  checkboxChecked: {
    backgroundColor: '#596AF0',
    borderColor: '#596AF0',
  },

  multiOptionText: {
    flex: 1,
    fontSize: 14,
    color: '#343B45',
  },

  modalPrimaryButton: {
    marginTop: 14,
    minHeight: 46,
    borderRadius: 10,
    backgroundColor: '#596AF0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalPrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },

  modalCancel: {
    marginTop: 10,
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#F4F5F7',
    alignItems: 'center',
    justifyContent: 'center',
  },

  modalCancelText: {
    color: '#343B45',
    fontSize: 14,
    fontWeight: '700',
  },

  emptyText: {
    textAlign: 'center',
    paddingVertical: 24,
    color: '#7A858B',
    fontSize: 13,
  },

  savedFilterItem: {
    minHeight: 62,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F2',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },

  savedFilterIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#F1F2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  savedFilterInfo: { flex: 1 },

  savedFilterName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#172126',
  },

  savedFilterMeta: {
    marginTop: 3,
    fontSize: 11,
    color: '#8A9399',
  },

  monthRow: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },

  navButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },

  monthTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#20232B',
  },

  weekRow: {
    flexDirection: 'row',
    marginTop: 4,
  },

  weekDay: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 10,
    color: '#8A8F9A',
    fontWeight: '500',
  },

  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 5,
  },

  dayCell: {
    width: `${100 / 7}%`,
    height: Platform.OS === 'ios' ? 40 : 36,
    alignItems: 'center',
    justifyContent: 'center',
  },

  dayCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },

  selectedCircle: { backgroundColor: '#596AF0' },

  dayText: { fontSize: 11, color: '#3E4350' },

  selectedText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  otherMonth: { color: '#C7CAD2' },
});
