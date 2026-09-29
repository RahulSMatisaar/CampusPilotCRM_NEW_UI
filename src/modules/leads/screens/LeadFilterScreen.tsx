import React, { useEffect, useMemo, useState } from 'react';

import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  DropdownOption,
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
  { id: 0, name: 'All' },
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
  {
    id: 'Equal To',
    name: 'Equal To',
  },
  {
    id: 'Not Equal To',
    name: 'Not Equal To',
  },
];

const YES_NO_OPTIONS: Option[] = [
  {
    id: 'Yes',
    name: 'Yes',
  },
  {
    id: 'No',
    name: 'No',
  },
];

const WEEK_DAYS = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
];

const startOfMonth = (date: Date) =>
  new Date(
    date.getFullYear(),
    date.getMonth(),
    1,
  );

const buildCalendarDays = (month: Date) => {
  const first = startOfMonth(month);

  const firstDay =
    first.getDay() === 0
      ? 6
      : first.getDay() - 1;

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

  return Array.from(
    { length: 42 },
    (_, index) => {
      const dayOffset =
        index - firstDay;

      const day =
        dayOffset + 1;

      if (dayOffset < 0) {
        const date = new Date(
          month.getFullYear(),
          month.getMonth() - 1,
          previousTotal +
            dayOffset +
            1,
        );

        return {
          date,
          day: date.getDate(),
          current: false,
        };
      }

      if (day > total) {
        const date = new Date(
          month.getFullYear(),
          month.getMonth() + 1,
          day - total,
        );

        return {
          date,
          day: date.getDate(),
          current: false,
        };
      }

      const date = new Date(
        month.getFullYear(),
        month.getMonth(),
        day,
      );

      return {
        date,
        day,
        current: true,
      };
    },
  );
};

const sameDate = (
  a: Date,
  b: Date,
) =>
  a.getFullYear() ===
    b.getFullYear() &&
  a.getMonth() ===
    b.getMonth() &&
  a.getDate() ===
    b.getDate();

export default function LeadFilterScreen({
  onBack,
  onApply,
}: Props) {
  const insets = useSafeAreaInsets();
  const [filters, setFilters] =
    useState<LeadFilterState>({
      ...initialLeadFilterState,
    });

  const [multi, setMulti] =
    useState<MultiState>({
      counselorIds: [],
      currentStatusIds: [],
      channelIds: [],
      uniqueSourceIds: [],
      communicationTypeIds: [],
    });

  const [advanced, setAdvanced] =
    useState<AdvancedState>({
      isTouched: null,

      preferredCourseOperator:
        'Equal To',

      programOperator:
        'Equal To',

      isPrimaryEmailPresent:
        null,

      isPrimaryMobilePresent:
        null,

      isParentMobilePresent:
        null,

      creationFrom: null,
      creationTo: null,
      modificationFrom: null,
      modificationTo: null,
      nextActionFrom: null,
      nextActionTo: null,
    });

  const [dropdowns, setDropdowns] =
    useState<Record<string, Option[]>>(
      {},
    );

  const [programOptions, setProgramOptions] =
    useState<Option[]>([]);

  const [subStatuses, setSubStatuses] =
    useState<Option[]>([]);

  const [openDropdown, setOpenDropdown] =
    useState<string | null>(null);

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
    useState(
      startOfMonth(new Date()),
    );

  const [calendarSelectedDate, setCalendarSelectedDate] =
    useState<Date>(new Date());

  useEffect(() => {
    loadDropdowns();
  }, []);

  useEffect(() => {
    if (!filters.statusId) {
      setSubStatuses([]);
      return;
    }

    getSubStatusesForStatus(
      filters.statusId,
    )
      .then(result => {
        setSubStatuses(result);
      })
      .catch(() => {
        setSubStatuses([]);
      });
  }, [filters.statusId]);

  useEffect(() => {
    if (!filters.preferredCourseId) {
      setProgramOptions([]);
      return;
    }

    getLookupDropdown(
      'Program',
      filters.preferredCourseId,
    )
      .then(result => {
        setProgramOptions(result);
      })
      .catch(() => {
        setProgramOptions([]);
      });
  }, [filters.preferredCourseId]);

  const loadDropdowns = async () => {
    try {
      setLoadingDropdowns(true);

      const result =
        await getLeadDropdowns();

      const normalized: Record<
        string,
        Option[]
      > = {};

      Object.keys(result).forEach(
        key => {
          normalized[key] =
            result[key]?.data ?? [];
        },
      );

      setDropdowns(normalized);

      if (
        normalized.Program &&
        normalized.Program.length
      ) {
        setProgramOptions(
          normalized.Program,
        );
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

  const statusOptions =
    dropdowns['LeadStatus'] ?? [];

  const courseOptions =
    dropdowns['Course'] ?? [];

  const channelOptions =
    dropdowns['Channel'] ?? [];

  const sourceOptions =
    dropdowns['Source'] ?? [];

  const uniqueSourceOptions =
    dropdowns['UniqueSource'] ?? [];

  const ownerOptions =
    dropdowns['Users'] ?? [];

  const communicationOptions =
    COMMUNICATION_TYPE_OPTIONS;

  const counselorOptions =
    dropdowns['Users'] ?? [];

  const currentStatusOptions =
    statusOptions;

  const updateFilter = <
    K extends keyof LeadFilterState
  >(
    key: K,
    value: LeadFilterState[K],
  ) => {
    setFilters(previous => ({
      ...previous,
      [key]: value,
    }));
  };

  const updateAdvanced = <
    K extends keyof AdvancedState
  >(
    key: K,
    value: AdvancedState[K],
  ) => {
    setAdvanced(previous => ({
      ...previous,
      [key]: value,
    }));
  };

  const setMultiValue = (
    key: MultiKey,
    value: number[],
  ) => {
    setMulti(previous => ({
      ...previous,
      [key]: value,
    }));
  };

  const resetFilters = () => {
    setFilters({
      ...initialLeadFilterState,
    });

    setMulti({
      counselorIds: [],
      currentStatusIds: [],
      channelIds: [],
      uniqueSourceIds: [],
      communicationTypeIds: [],
    });

    setAdvanced({
      isTouched: null,

      preferredCourseOperator:
        'Equal To',

      programOperator:
        'Equal To',

      isPrimaryEmailPresent:
        null,

      isPrimaryMobilePresent:
        null,

      isParentMobilePresent:
        null,

      creationFrom: null,
      creationTo: null,
      modificationFrom: null,
      modificationTo: null,
      nextActionFrom: null,
      nextActionTo: null,
    });

    setProgramOptions([]);
    setOpenDropdown(null);
    setMultiModal(null);
    setDateModal(null);
  };

  const convertYesNo = (
    value: YesNoValue,
  ): boolean | null => {
    if (value === 'Yes') return true;
    if (value === 'No') return false;

    return null;
  };

  const getAgeRange = (
    value: number | null,
  ): {
    from: number | null;
    to: number | null;
  } => {
    switch (value) {
      case 1:
        return {
          from: 0,
          to: 0,
        };

      case 2:
        return {
          from: 1,
          to: 7,
        };

      case 3:
        return {
          from: 8,
          to: 15,
        };

      case 4:
        return {
          from: 16,
          to: 30,
        };

      case 5:
        return {
          from: 31,
          to: 60,
        };

      case 6:
        return {
          from: 61,
          to: 90,
        };

      case 7:
        return {
          from: 91,
          to: null,
        };

      default:
        return {
          from: null,
          to: null,
        };
    }
  };

  const buildFilterPayload = () => {
    const ageRange =
      getAgeRange(
        filters.leadAgeFrom,
      );

    return {
      pageNumber: 1,
      pageSize: 10,

      statusId:
        filters.statusId ??
        undefined,

      subStatusId:
        filters.subStatusId ??
        undefined,

      statusIds:
        multi.currentStatusIds.length >
        0
          ? multi.currentStatusIds
          : undefined,

      counselorIds:
        multi.counselorIds.length >
        0
          ? multi.counselorIds
          : undefined,

      assignedTo:
        filters.leadOwnerId ??
        undefined,

      channelIds:
        multi.channelIds.length >
        0
          ? multi.channelIds
          : undefined,

      sourceIds:
        filters.sourceId
          ? [filters.sourceId]
          : undefined,

      uniqueSourceIds:
        multi.uniqueSourceIds.length >
        0
          ? multi.uniqueSourceIds
          : undefined,

      preferredCourseId:
        filters.preferredCourseId ??
        undefined,

      preferredCourseIds:
        filters.preferredCourseId
          ? [filters.preferredCourseId]
          : undefined,

      preferredCourseOperator:
        advanced.preferredCourseOperator,

      programId:
        filters.programId ??
        undefined,

      programIds:
        filters.programId
          ? [filters.programId]
          : undefined,

      programOperator:
        advanced.programOperator,

      communicationTypes:
        multi.communicationTypeIds
          .length > 0
          ? multi.communicationTypeIds
          : undefined,

      isTouched:
        advanced.isTouched,

      isPrimaryEmailPresent:
        advanced.isPrimaryEmailPresent,

      isPrimaryMobilePresent:
        advanced.isPrimaryMobilePresent,

      isParentMobilePresent:
        advanced.isParentMobilePresent,

      leadAgeFrom:
        ageRange.from,

      leadAgeTo:
        ageRange.to,

      fromCreationDate:
        advanced.creationFrom
          ? `${advanced.creationFrom}T00:00:00`
          : undefined,

      toCreationDate:
        advanced.creationTo
          ? `${advanced.creationTo}T23:59:59`
          : undefined,

      fromModificationDate:
        advanced.modificationFrom
          ? `${advanced.modificationFrom}T00:00:00`
          : undefined,

      toModificationDate:
        advanced.modificationTo
          ? `${advanced.modificationTo}T23:59:59`
          : undefined,

      fromNextActionDate:
        advanced.nextActionFrom
          ? `${advanced.nextActionFrom}T00:00:00`
          : undefined,

      toNextActionDate:
        advanced.nextActionTo
          ? `${advanced.nextActionTo}T23:59:59`
          : undefined,
    };
  };

  const handleApply = () => {
    const payload =
      buildFilterPayload();

    onApply(payload);
  };

  const handleSaveFilter = () => {
    setSaveFilterName('');
    setSaveModalVisible(true);
  };

  const handleConfirmSaveFilter = async () => {
    const name = saveFilterName.trim();
    if (!name) return;

    try {
      setSaving(true);

      const filterPayload = buildFilterPayload();

      await createSavedFilter({
        filterName: name,
        visibleUserIds: multi.counselorIds,
        filter: filterPayload,
      });

      setSaveModalVisible(false);

      Alert.alert(
        'Saved',
        'Filter saved successfully.',
      );
    } catch (error) {
      console.error('Save filter failed', error);

      Alert.alert(
        'Save Filter',
        'Unable to save filter.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleOpenSavedFilters =
    async () => {
      try {
        const response =
          await getSavedFilters();

        const data =
          response.data?.data ?? [];

        setSavedFilters(data);
        setSavedModalVisible(true);
      } catch (error) {
        console.error(
          'Load saved filters failed',
          error,
        );

        Alert.alert(
          'Load Filter',
          'Unable to load saved filters.',
        );
      }
    };

  const handleLoadSavedFilter =
    async (id: string) => {
      try {
        const response =
          await getSavedFilterById(id);

        const saved =
          response.data?.data;

        if (!saved?.filter) return;

        const savedFilter =
          saved.filter;

        setFilters(previous => ({
          ...previous,

          statusId:
            savedFilter.statusId ??
            null,

          subStatusId:
            savedFilter.subStatusId ??
            null,

          channelId:
            savedFilter.channelId ??
            null,

          sourceId:
            savedFilter.sourceIds?.[0] ??
            null,

          uniqueSourceId:
            savedFilter.uniqueSourceId ??
            savedFilter.uniqueSourceIds?.[0] ??
            null,

          leadOwnerId:
            savedFilter.assignedTo ??
            null,

          programId:
            savedFilter.programId ??
            savedFilter.programIds?.[0] ??
            null,

          preferredCourseId:
            savedFilter.preferredCourseId ??
            savedFilter.preferredCourseIds?.[0] ??
            null,

          leadAgeFrom:
            savedFilter.leadAgeFrom ??
            null,

          leadAgeTo:
            savedFilter.leadAgeTo ??
            null,

          pageNumber: 1,
        }));

        setMulti({
          counselorIds:
            savedFilter.counselorIds ??
            [],

          currentStatusIds:
            savedFilter.statusIds ??
            [],

          channelIds:
            savedFilter.channelIds ??
            [],

          uniqueSourceIds:
            savedFilter.uniqueSourceIds ??
            [],

          communicationTypeIds:
            savedFilter.communicationTypes ??
            [],
        });

        setAdvanced({
          isTouched:
            savedFilter.isTouched ??
            null,

          preferredCourseOperator:
            savedFilter.preferredCourseOperator ??
            'Equal To',

          programOperator:
            savedFilter.programOperator ??
            'Equal To',

          isPrimaryEmailPresent:
            savedFilter.isPrimaryEmailPresent ??
            null,

          isPrimaryMobilePresent:
            savedFilter.isPrimaryMobilePresent ??
            null,

          isParentMobilePresent:
            savedFilter.isParentMobilePresent ??
            null,

          creationFrom:
            savedFilter.fromCreationDate
              ? savedFilter.fromCreationDate.slice(0, 10)
              : null,

          creationTo:
            savedFilter.toCreationDate
              ? savedFilter.toCreationDate.slice(0, 10)
              : null,

          modificationFrom:
            savedFilter.fromModificationDate
              ? savedFilter.fromModificationDate.slice(0, 10)
              : null,

          modificationTo:
            savedFilter.toModificationDate
              ? savedFilter.toModificationDate.slice(0, 10)
              : null,

          nextActionFrom:
            savedFilter.fromNextActionDate
              ? savedFilter.fromNextActionDate.slice(0, 10)
              : null,

          nextActionTo:
            savedFilter.toNextActionDate
              ? savedFilter.toNextActionDate.slice(0, 10)
              : null,
        });

        setSavedModalVisible(false);
      } catch (error) {
        console.error(
          'Loading saved filter failed',
          error,
        );

        Alert.alert(
          'Load Filter',
          'Unable to load selected filter.',
        );
      }
    };

  const selectedAge =
    useMemo(() => {
      const from =
        filters.leadAgeFrom;

      const to =
        filters.leadAgeTo;

      if (
        from === null &&
        to === null
      ) {
        return 'All';
      }

      if (
        from === 0 &&
        to === 0
      ) {
        return 'Today';
      }

      if (
        from === 1 &&
        to === 7
      ) {
        return '1 - 7 Days';
      }

      if (
        from === 8 &&
        to === 15
      ) {
        return '8 - 15 Days';
      }

      if (
        from === 16 &&
        to === 30
      ) {
        return '16 - 30 Days';
      }

      if (
        from === 31 &&
        to === 60
      ) {
        return '31 - 60 Days';
      }

      if (
        from === 61 &&
        to === 90
      ) {
        return '61 - 90 Days';
      }

      if (
        from === 91 &&
        to === null
      ) {
        return '90+ Days';
      }

      return 'All';
    }, [
      filters.leadAgeFrom,
      filters.leadAgeTo,
    ]);

  const yesNoText = (
    value: boolean | null,
  ) => {
    if (value === true) return 'Yes';
    if (value === false) return 'No';

    return 'Select';
  };

  const optionName = (
    options: Option[],
    value: number | string | null,
  ) => {
    if (
      value === null ||
      value === undefined
    ) {
      return 'Select';
    }

    return (
      options.find(
        item =>
          String(item.id) ===
          String(value),
      )?.name ?? 'Select'
    );
  };

  const multiName = (
    options: Option[],
    ids: number[],
  ) => {
    if (!ids.length) return 'Select';

    const names = ids
      .map(id =>
        options.find(
          item =>
            String(item.id) ===
            String(id),
        )?.name,
      )
      .filter(Boolean);

    if (!names.length) {
      return 'Select';
    }

    if (names.length === 1) {
      return names[0] as string;
    }

    return `${names.length} selected`;
  };

  const setDateValue = (
    date: Date,
  ) => {
    const year =
      date.getFullYear();

    const month = String(
      date.getMonth() + 1,
    ).padStart(2, '0');

    const day = String(
      date.getDate(),
    ).padStart(2, '0');

    const value =
      `${year}-${month}-${day}`;

    if (dateModal === 'creationFrom') {
      updateAdvanced('creationFrom', value);
    }
    if (dateModal === 'creationTo') {
      updateAdvanced('creationTo', value);
    }
    if (dateModal === 'modificationFrom') {
      updateAdvanced('modificationFrom', value);
    }
    if (dateModal === 'modificationTo') {
      updateAdvanced('modificationTo', value);
    }
    if (dateModal === 'nextActionFrom') {
      updateAdvanced('nextActionFrom', value);
    }
    if (dateModal === 'nextActionTo') {
      updateAdvanced('nextActionTo', value);
    }

    setCalendarSelectedDate(date);
    setCalendarMonth(
      startOfMonth(date),
    );
    setDateModal(null);
  };

  const openDatePicker = (
    field: DateField,
  ) => {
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

    setCalendarSelectedDate(
      initialDate,
    );

    setCalendarMonth(
      startOfMonth(initialDate),
    );

    setDateModal(field);
  };

  const renderDropdownModal = (
    key: string,
    title: string,
    options: Option[],
    value: number | string | null,
    onSelect: (
      value: number | string,
    ) => void,
  ) => (
    <Modal
      transparent
      visible={openDropdown === key}
      animationType="fade"
      onRequestClose={() =>
        setOpenDropdown(null)
      }
    >
      <Pressable
        style={styles.modalOverlay}
        onPress={() =>
          setOpenDropdown(null)
        }
      >
        <Pressable
          style={styles.modalCard}
          onPress={event =>
            event.stopPropagation()
          }
        >
          <Text style={styles.modalTitle}>
            {title}
          </Text>

          {options.length === 0 ? (
            <Text style={styles.emptyText}>
              No options available.
            </Text>
          ) : (
            <FlatList
              data={options}
              keyExtractor={item =>
                String(item.id)
              }
              showsVerticalScrollIndicator={
                false
              }
              renderItem={({ item }) => {
                const selected =
                  String(item.id) ===
                  String(value);

                return (
                  <TouchableOpacity
                    style={[
                      styles.modalOption,
                      selected &&
                        styles.modalOptionSelected,
                    ]}
                    onPress={() => {
                      onSelect(item.id);
                      setOpenDropdown(
                        null,
                      );
                    }}
                  >
                    <Text
                      style={[
                        styles.modalOptionText,
                        selected &&
                          styles.modalOptionTextSelected,
                      ]}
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
          )}

          <TouchableOpacity
            style={styles.modalCancel}
            onPress={() =>
              setOpenDropdown(null)
            }
          >
            <Text
              style={
                styles.modalCancelText
              }
            >
              Cancel
            </Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );

  const renderMultiModal = (
    key: MultiKey,
    title: string,
    options: Option[],
  ) => {
    const selected =
      multi[key];

    return (
      <Modal
        transparent
        visible={multiModal === key}
        animationType="fade"
        onRequestClose={() =>
          setMultiModal(null)
        }
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() =>
            setMultiModal(null)
          }
        >
          <Pressable
            style={styles.modalCard}
            onPress={event =>
              event.stopPropagation()
            }
          >
            <Text style={styles.modalTitle}>
              {title}
            </Text>

            {options.length === 0 ? (
              <Text style={styles.emptyText}>
                No options available.
              </Text>
            ) : (
              <FlatList
                data={options}
                keyExtractor={item =>
                  String(item.id)
                }
                showsVerticalScrollIndicator={
                  false
                }
                renderItem={({
                  item,
                }) => {
                  const id = Number(
                    item.id,
                  );

                  const checked =
                    selected.includes(id);

                  return (
                    <TouchableOpacity
                      style={
                        styles.multiOption
                      }
                      onPress={() => {
                        const next =
                          checked
                            ? selected.filter(
                                current =>
                                  current !==
                                  id,
                              )
                            : [
                                ...selected,
                                id,
                              ];

                        setMultiValue(
                          key,
                          next,
                        );
                      }}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          checked &&
                            styles.checkboxChecked,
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
                        style={
                          styles.multiOptionText
                        }
                      >
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                  );
                }}
              />
            )}

            <TouchableOpacity
              style={
                styles.modalPrimaryButton
              }
              onPress={() =>
                setMultiModal(null)
              }
            >
              <Text
                style={
                  styles.modalPrimaryButtonText
                }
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

    const days =
      buildCalendarDays(
        calendarMonth,
      );

    const monthLabel =
      calendarMonth.toLocaleDateString(
        'en-US',
        {
          month: 'long',
          year: 'numeric',
        },
      );

    let title = 'Select Date';
    if (dateModal === 'creationFrom') title = 'Creation Date (From)';
    if (dateModal === 'creationTo') title = 'Creation Date (To)';
    if (dateModal === 'modificationFrom') title = 'Modification Date (From)';
    if (dateModal === 'modificationTo') title = 'Modification Date (To)';
    if (dateModal === 'nextActionFrom') title = 'Next Action Date (From)';
    if (dateModal === 'nextActionTo') title = 'Next Action Date (To)';

    return (
      <Modal
        transparent
        visible={Boolean(dateModal)}
        animationType="fade"
        onRequestClose={() =>
          setDateModal(null)
        }
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() =>
            setDateModal(null)
          }
        >
          <Pressable
            style={styles.calendarModalCard}
            onPress={event =>
              event.stopPropagation()
            }
          >
            <Text style={styles.modalTitle}>
              {title}
            </Text>

            <View
              style={styles.monthRow}
            >
              <Pressable
                hitSlop={8}
                onPress={() =>
                  setCalendarMonth(
                    current =>
                      new Date(
                        current.getFullYear(),
                        current.getMonth() -
                          1,
                        1,
                      ),
                  )
                }
                style={styles.navButton}
              >
                <MaterialIcons
                  name="chevron-left"
                  size={24}
                  color="#374151"
                />
              </Pressable>

              <Text
                style={
                  styles.monthTitle
                }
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
                        current.getMonth() +
                          1,
                        1,
                      ),
                  )
                }
                style={styles.navButton}
              >
                <MaterialIcons
                  name="chevron-right"
                  size={24}
                  color="#374151"
                />
              </Pressable>
            </View>

            <View
              style={styles.weekRow}
            >
              {WEEK_DAYS.map(day => (
                <Text
                  key={day}
                  style={
                    styles.weekDay
                  }
                >
                  {day}
                </Text>
              ))}
            </View>

            <View
              style={styles.calendarGrid}
            >
              {days.map(
                ({
                  date,
                  day,
                  current,
                }) => {
                  const selected =
                    sameDate(
                      date,
                      calendarSelectedDate,
                    );

                  return (
                    <Pressable
                      key={date.toISOString()}
                      onPress={() =>
                        setDateValue(
                          date,
                        )
                      }
                      style={
                        styles.dayCell
                      }
                    >
                      <View
                        style={[
                          styles.dayCircle,
                          selected &&
                            styles.selectedCircle,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            !current &&
                              styles.otherMonth,
                            selected &&
                              styles.selectedText,
                          ]}
                        >
                          {day}
                        </Text>
                      </View>
                    </Pressable>
                  );
                },
              )}
            </View>

            <TouchableOpacity
              style={
                styles.modalCancel
              }
              onPress={() =>
                setDateModal(null)
              }
            >
              <Text
                style={
                  styles.modalCancelText
                }
              >
                Cancel
              </Text>
            </TouchableOpacity>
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
        >
          <MaterialIcons
            name="arrow-back"
            size={24}
            color="#172126"
          />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>
          Lead Filters
        </Text>

        <View
          style={styles.headerSpacer}
        />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={
          false
        }
        contentContainerStyle={
          styles.content
        }
      >
        {/* SAVE / LOAD */}
        <View style={styles.topActions}>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={
              handleOpenSavedFilters
            }
          >
            <MaterialIcons
              name="folder-open"
              size={18}
              color="#343B45"
            />

            <Text
              style={
                styles.secondaryButtonText
              }
            >
              Load Saved Filter
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleSaveFilter}
            disabled={saving}
          >
            <MaterialIcons
              name="save"
              size={18}
              color="#343B45"
            />

            <Text
              style={
                styles.secondaryButtonText
              }
            >
              {saving
                ? 'Saving...'
                : 'Save Filter'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* BASIC */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Basic Filters
          </Text>

          <FilterDropdown
            label="Status"
            value={optionName(
              statusOptions,
              filters.statusId,
            )}
            loading={loadingDropdowns}
            onPress={() =>
              setOpenDropdown(
                'status',
              )
            }
          />

          <FilterDropdown
            label="Preferred Course"
            value={optionName(
              courseOptions,
              filters.preferredCourseId,
            )}
            loading={loadingDropdowns}
            onPress={() =>
              setOpenDropdown(
                'preferredCourse',
              )
            }
          />

          <FilterDropdown
            label="Program"
            value={optionName(
              programOptions,
              filters.programId,
            )}
            loading={loadingDropdowns}
            onPress={() =>
              setOpenDropdown(
                'program',
              )
            }
          />

          <FilterDropdown
            label="Source"
            value={optionName(
              sourceOptions,
              filters.sourceId,
            )}
            loading={loadingDropdowns}
            onPress={() =>
              setOpenDropdown(
                'source',
              )
            }
          />

          <FilterDropdown
            label="Lead Age"
            value={selectedAge}
            onPress={() =>
              setOpenDropdown(
                'leadAge',
              )
            }
          />

          <FilterDropdown
            label="Lead Owner"
            value={optionName(
              ownerOptions,
              filters.leadOwnerId,
            )}
            loading={loadingDropdowns}
            onPress={() =>
              setOpenDropdown(
                'leadOwner',
              )
            }
          />
        </View>

        {/* ADVANCED */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>
            Advanced Filters
          </Text>

          {/* LEAD DETAILS */}
          <Text
            style={styles.subSectionTitle}
          >
            Lead Details
          </Text>

          <FilterDropdown
            label="Is Touched"
            value={yesNoText(
              advanced.isTouched,
            )}
            onPress={() =>
              setOpenDropdown(
                'isTouched',
              )
            }
          />

          <FilterDropdown
            label="Select Counselor / Grouping"
            value={multiName(
              counselorOptions,
              multi.counselorIds,
            )}
            onPress={() =>
              setMultiModal(
                'counselorIds',
              )
            }
          />

          <FilterDropdown
            label="Current Status"
            value={multiName(
              currentStatusOptions,
              multi.currentStatusIds,
            )}
            onPress={() =>
              setMultiModal(
                'currentStatusIds',
              )
            }
          />

          {/* SOURCE DETAILS */}
          <Text
            style={[
              styles.subSectionTitle,
              styles.sectionSpacing,
            ]}
          >
            Source Details
          </Text>

          <FilterDropdown
            label="Channel"
            value={multiName(
              channelOptions,
              multi.channelIds,
            )}
            onPress={() =>
              setMultiModal(
                'channelIds',
              )
            }
          />

          <FilterDropdown
            label="Unique Source"
            value={multiName(
              uniqueSourceOptions,
              multi.uniqueSourceIds,
            )}
            onPress={() =>
              setMultiModal(
                'uniqueSourceIds',
              )
            }
          />

          <OperatorAndDropdown
            operatorLabel="Preferred Course"
            operatorValue={
              advanced.preferredCourseOperator
            }
            operators={
              OPERATOR_OPTIONS
            }
            onOperatorPress={() =>
              setOpenDropdown(
                'preferredCourseOperator',
              )
            }
            value={optionName(
              courseOptions,
              filters.preferredCourseId,
            )}
            onValuePress={() =>
              setOpenDropdown(
                'preferredCourseAdvanced',
              )
            }
          />

          <OperatorAndDropdown
            operatorLabel="Program"
            operatorValue={
              advanced.programOperator
            }
            operators={
              OPERATOR_OPTIONS
            }
            onOperatorPress={() =>
              setOpenDropdown(
                'programOperator',
              )
            }
            value={optionName(
              programOptions,
              filters.programId,
            )}
            onValuePress={() =>
              setOpenDropdown(
                'programAdvanced',
              )
            }
          />

          {/* COMMUNICATION */}
          <Text
            style={[
              styles.subSectionTitle,
              styles.sectionSpacing,
            ]}
          >
            Communication Details
          </Text>

          <FilterDropdown
            label="Communication Type"
            value={multiName(
              communicationOptions,
              multi.communicationTypeIds,
            )}
            onPress={() =>
              setMultiModal(
                'communicationTypeIds',
              )
            }
          />

          <FilterDropdown
            label="Is Primary Email Present"
            value={yesNoText(
              advanced.isPrimaryEmailPresent,
            )}
            onPress={() =>
              setOpenDropdown(
                'primaryEmail',
              )
            }
          />

          <FilterDropdown
            label="Is Primary Mobile Present"
            value={yesNoText(
              advanced.isPrimaryMobilePresent,
            )}
            onPress={() =>
              setOpenDropdown(
                'primaryMobile',
              )
            }
          />

          <FilterDropdown
            label="Is Parent Mobile Present"
            value={yesNoText(
              advanced.isParentMobilePresent,
            )}
            onPress={() =>
              setOpenDropdown(
                'parentMobile',
              )
            }
          />

          {/* CALENDAR */}
          <Text
            style={[
              styles.subSectionTitle,
              styles.sectionSpacing,
            ]}
          >
            Calendar Date
          </Text>

          {/* CREATION DATE RANGE */}
          <Text style={styles.rangeLabel}>
            Creation Date Range
          </Text>

          <View style={styles.dateRow}>
            <View style={styles.dateField}>
              <FilterDropdown
                label="From"
                value={
                  advanced.creationFrom ??
                  'Select Date'
                }
                onPress={() =>
                  openDatePicker('creationFrom')
                }
              />
            </View>

            <View style={styles.dateField}>
              <FilterDropdown
                label="To"
                value={
                  advanced.creationTo ??
                  'Select Date'
                }
                onPress={() =>
                  openDatePicker('creationTo')
                }
              />
            </View>
          </View>

          {/* MODIFICATION DATE RANGE */}
          <Text style={styles.rangeLabel}>
            Modification Date Range
          </Text>

          <View style={styles.dateRow}>
            <View style={styles.dateField}>
              <FilterDropdown
                label="From"
                value={
                  advanced.modificationFrom ??
                  'Select Date'
                }
                onPress={() =>
                  openDatePicker('modificationFrom')
                }
              />
            </View>

            <View style={styles.dateField}>
              <FilterDropdown
                label="To"
                value={
                  advanced.modificationTo ??
                  'Select Date'
                }
                onPress={() =>
                  openDatePicker('modificationTo')
                }
              />
            </View>
          </View>

          {/* NEXT ACTION DATE RANGE */}
          <Text style={styles.rangeLabel}>
            Next Action Date Range
          </Text>

          <View style={styles.dateRow}>
            <View style={styles.dateField}>
              <FilterDropdown
                label="From"
                value={
                  advanced.nextActionFrom ??
                  'Select Date'
                }
                onPress={() =>
                  openDatePicker('nextActionFrom')
                }
              />
            </View>

            <View style={styles.dateField}>
              <FilterDropdown
                label="To"
                value={
                  advanced.nextActionTo ??
                  'Select Date'
                }
                onPress={() =>
                  openDatePicker('nextActionTo')
                }
              />
            </View>
          </View>
        </View>
      </ScrollView>

      {/* BOTTOM ACTIONS */}
      <View
  style={[
    styles.bottomActions,
    { paddingBottom: Math.max(insets.bottom, 16) },
  ]}
>
        <TouchableOpacity
          style={styles.resetButton}
          onPress={resetFilters}
        >
          <Text style={styles.resetText}>
            Reset
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.applyButton}
          onPress={handleApply}
        >
          <Text style={styles.applyText}>
            Apply Filters
          </Text>
        </TouchableOpacity>
      </View>

      {/* NORMAL DROPDOWNS */}

      {renderDropdownModal(
        'status',
        'Status',
        statusOptions,
        filters.statusId,
        value =>
          updateFilter(
            'statusId',
            Number(value),
          ),
      )}

      {renderDropdownModal(
        'preferredCourse',
        'Preferred Course',
        courseOptions,
        filters.preferredCourseId,
        value =>
          updateFilter(
            'preferredCourseId',
            Number(value),
          ),
      )}

      {renderDropdownModal(
        'program',
        'Program',
        programOptions,
        filters.programId,
        value =>
          updateFilter(
            'programId',
            Number(value),
          ),
      )}

      {renderDropdownModal(
        'source',
        'Source',
        sourceOptions,
        filters.sourceId,
        value =>
          updateFilter(
            'sourceId',
            Number(value),
          ),
      )}

      {renderDropdownModal(
        'leadOwner',
        'Lead Owner',
        ownerOptions,
        filters.leadOwnerId,
        value =>
          updateFilter(
            'leadOwnerId',
            Number(value),
          ),
      )}

      {renderDropdownModal(
        'leadAge',
        'Lead Age',
        AGE_OPTIONS,
        filters.leadAgeFrom,
        value => {
          const range =
            getAgeRange(
              Number(value),
            );

          setFilters(previous => ({
            ...previous,
            leadAgeFrom:
              range.from,
            leadAgeTo:
              range.to,
          }));

          setOpenDropdown(null);
        },
      )}

      {/* YES / NO */}

      {renderDropdownModal(
        'isTouched',
        'Is Touched',
        YES_NO_OPTIONS,
        advanced.isTouched ===
          null
          ? null
          : advanced.isTouched
          ? 'Yes'
          : 'No',
        value =>
          updateAdvanced(
            'isTouched',
            convertYesNo(
              String(value) as YesNoValue,
            ),
          ),
      )}

      {renderDropdownModal(
        'preferredCourseAdvanced',
        'Select Course',
        courseOptions,
        filters.preferredCourseId,
        value =>
          updateFilter(
            'preferredCourseId',
            Number(value),
          ),
      )}

      {renderDropdownModal(
        'programAdvanced',
        'Select Program',
        programOptions,
        filters.programId,
        value =>
          updateFilter(
            'programId',
            Number(value),
          ),
      )}

      {renderDropdownModal(
        'preferredCourseOperator',
        'Preferred Course Operator',
        OPERATOR_OPTIONS,
        advanced.preferredCourseOperator,
        value =>
          updateAdvanced(
            'preferredCourseOperator',
            String(value),
          ),
      )}

      {renderDropdownModal(
        'programOperator',
        'Program Operator',
        OPERATOR_OPTIONS,
        advanced.programOperator,
        value =>
          updateAdvanced(
            'programOperator',
            String(value),
          ),
      )}

      {renderDropdownModal(
        'primaryEmail',
        'Is Primary Email Present',
        YES_NO_OPTIONS,
        advanced.isPrimaryEmailPresent ===
          null
          ? null
          : advanced.isPrimaryEmailPresent
          ? 'Yes'
          : 'No',
        value =>
          updateAdvanced(
            'isPrimaryEmailPresent',
            convertYesNo(
              String(value) as YesNoValue,
            ),
          ),
      )}

      {renderDropdownModal(
        'primaryMobile',
        'Is Primary Mobile Present',
        YES_NO_OPTIONS,
        advanced.isPrimaryMobilePresent ===
          null
          ? null
          : advanced.isPrimaryMobilePresent
          ? 'Yes'
          : 'No',
        value =>
          updateAdvanced(
            'isPrimaryMobilePresent',
            convertYesNo(
              String(value) as YesNoValue,
            ),
          ),
      )}

      {renderDropdownModal(
        'parentMobile',
        'Is Parent Mobile Present',
        YES_NO_OPTIONS,
        advanced.isParentMobilePresent ===
          null
          ? null
          : advanced.isParentMobilePresent
          ? 'Yes'
          : 'No',
        value =>
          updateAdvanced(
            'isParentMobilePresent',
            convertYesNo(
              String(value) as YesNoValue,
            ),
          ),
      )}

      {/* MULTI SELECT */}

      {renderMultiModal(
        'counselorIds',
        'Select Counselor / Grouping',
        counselorOptions,
      )}

      {renderMultiModal(
        'currentStatusIds',
        'Current Status',
        currentStatusOptions,
      )}

      {renderMultiModal(
        'channelIds',
        'Channel',
        channelOptions,
      )}

      {renderMultiModal(
        'uniqueSourceIds',
        'Unique Source',
        uniqueSourceOptions,
      )}

      {renderMultiModal(
        'communicationTypeIds',
        'Communication Type',
        communicationOptions,
      )}

      {/* CALENDAR */}

      {renderDateModal()}

      {/* SAVE FILTER NAME MODAL */}

      <Modal
        transparent
        visible={saveModalVisible}
        animationType="fade"
        onRequestClose={() =>
          setSaveModalVisible(false)
        }
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() =>
            setSaveModalVisible(false)
          }
        >
          <Pressable
            style={styles.modalCard}
            onPress={event =>
              event.stopPropagation()
            }
          >
            <Text style={styles.modalTitle}>
              Save Filter
            </Text>

            <TextInput
              style={styles.saveFilterInput}
              value={saveFilterName}
              onChangeText={setSaveFilterName}
              placeholder="Enter filter name"
              placeholderTextColor="#A0A9AE"
              autoFocus
            />

            <TouchableOpacity
              style={styles.modalPrimaryButton}
              onPress={handleConfirmSaveFilter}
              disabled={
                saving || !saveFilterName.trim()
              }
            >
              <Text
                style={
                  styles.modalPrimaryButtonText
                }
              >
                {saving ? 'Saving...' : 'Save'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() =>
                setSaveModalVisible(false)
              }
            >
              <Text
                style={
                  styles.modalCancelText
                }
              >
                Cancel
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* SAVED FILTERS */}

      <Modal
        transparent
        visible={savedModalVisible}
        animationType="fade"
        onRequestClose={() =>
          setSavedModalVisible(false)
        }
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() =>
            setSavedModalVisible(false)
          }
        >
          <Pressable
            style={styles.modalCard}
            onPress={event =>
              event.stopPropagation()
            }
          >
            <Text
              style={styles.modalTitle}
            >
              Load Saved Filter
            </Text>

            {savedFilters.length ===
            0 ? (
              <Text
                style={styles.emptyText}
              >
                No saved filters found.
              </Text>
            ) : (
              <FlatList
                data={savedFilters}
                keyExtractor={item =>
                  String(item.id)
                }
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={
                      styles.savedFilterItem
                    }
                    onPress={() =>
                      handleLoadSavedFilter(
                        String(item.id),
                      )
                    }
                  >
                    <View
                      style={
                        styles.savedFilterIcon
                      }
                    >
                      <MaterialIcons
                        name="filter-list"
                        size={20}
                        color="#596AF0"
                      />
                    </View>

                    <View
                      style={
                        styles.savedFilterInfo
                      }
                    >
                      <Text
                        style={
                          styles.savedFilterName
                        }
                      >
                        {item.filterName}
                      </Text>

                      <Text
                        style={
                          styles.savedFilterMeta
                        }
                      >
                        {item.createdAt
                          ? new Date(
                              item.createdAt,
                            ).toLocaleDateString()
                          : ''}
                      </Text>
                    </View>
                  </TouchableOpacity>
                )}
              />
            )}

            <TouchableOpacity
              style={
                styles.modalCancel
              }
              onPress={() =>
                setSavedModalVisible(
                  false,
                )
              }
            >
              <Text
                style={
                  styles.modalCancelText
                }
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
  required?: boolean;
  loading?: boolean;
  onPress: () => void;
}

function FilterDropdown({
  label,
  value,
  required = false,
  loading = false,
  onPress,
}: FilterDropdownProps) {
  const hasValue =
    value !== 'Select' &&
    value !== 'Select Date';

  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}

        {required && (
          <Text
            style={styles.required}
          >
            {' '}*
          </Text>
        )}
      </Text>

      <TouchableOpacity
        style={[
          styles.dropdown,
          hasValue &&
            styles.dropdownValue,
        ]}
        onPress={onPress}
        activeOpacity={0.75}
      >
        <Text
          style={[
            styles.dropdownText,
            hasValue &&
              styles.dropdownTextValue,
          ]}
          numberOfLines={1}
        >
          {loading
            ? 'Loading...'
            : value}
        </Text>

        <View
          style={styles.arrowContainer}
        >
          <MaterialIcons
            name="keyboard-arrow-down"
            size={20}
            color={
              hasValue
                ? '#596AF0'
                : '#7A858B'
            }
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
      <Text style={styles.fieldLabel}>
        {operatorLabel}
      </Text>

      <View
        style={styles.operatorRow}
      >
        <TouchableOpacity
          style={styles.operatorButton}
          onPress={onOperatorPress}
        >
          <Text
            style={styles.operatorText}
            numberOfLines={1}
          >
            {operatorValue}
          </Text>

          <MaterialIcons
            name="keyboard-arrow-down"
            size={20}
            color="#7A858B"
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={
            styles.operatorValueButton
          }
          onPress={onValuePress}
        >
          <Text
            style={[
              styles.operatorValueText,
              value !== 'Select' &&
                styles.dropdownTextValue,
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
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
  },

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

  headerSpacer: {
    width: 40,
  },

  content: {
    padding: 16,
    paddingBottom: 120,
  },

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

  sectionSpacing: {
    marginTop: 8,
  },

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

  dateField: {
    flex: 1,
  },

  field: {
    marginBottom: 14,
  },

  fieldLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#4F5A60',
    marginBottom: 6,
  },

  required: {
    color: '#E05252',
  },

  dropdown: {
    minHeight: 46,
    backgroundColor: '#F8FAFB',
    borderWidth: 1,
    borderColor: '#E3E8EA',
    borderRadius: 12,
    paddingLeft: 12,
    paddingRight: 7,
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

  arrowContainer: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F0F4F3',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  operatorRow: {
    flexDirection: 'row',
    gap: 8,
  },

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

  modalOverlay: {
    flex: 1,
    backgroundColor:
      'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    padding: 20,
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

  modalOptionText: {
    fontSize: 14,
    color: '#343B45',
  },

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

  savedFilterInfo: {
    flex: 1,
  },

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
    height: 36,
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

  selectedCircle: {
    backgroundColor: '#596AF0',
  },

  dayText: {
    fontSize: 11,
    color: '#3E4350',
  },

  selectedText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  otherMonth: {
    color: '#C7CAD2',
  },
});