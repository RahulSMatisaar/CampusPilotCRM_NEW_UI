// ======================================================
// Calendar Event Types
// ======================================================
export type CalendarEventType =
  | 'followup'
  | 'call'
  | 'meeting'
  | 'whatsapp'
  | 'email'
  | 'admission'
  | 'document'
  | 'task'
  | 'reminder'
  | 'other';
// ======================================================
// Calendar Selection Mode
// ======================================================
export type CalendarSelectionMode =
  | 'start'
  | 'end';
// ======================================================
// Calendar Event
// ======================================================
export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  eventType: CalendarEventType;
  startDate: Date;
  endDate?: Date;
  allDay?: boolean;
  color?: string;
  userName?: string;
  leadId?: string;
  leadName?: string;
  location?: string;
}
// ======================================================
// Date Range
// ======================================================
export interface DateRange {
  startDate?: Date;
  endDate?: Date;
}
// ======================================================
// Calendar Day
// ======================================================
export interface CalendarDay {
  date: Date;
  day: number;
  month: number;
  year: number;
  isToday: boolean;
  isCurrentMonth: boolean;
  isDisabled: boolean;
  hasEvents: boolean;
  isSelected: boolean;
  isRangeStart: boolean;
  isRangeEnd: boolean;
  isInRange: boolean;
}
// ======================================================
// Quick Date Range
// ======================================================
export interface QuickDateRange {
  id: string;
  label: string;
  getRange: () => DateRange;
}
// ======================================================
// Calendar Picker
// ======================================================
export interface CalendarPickerProps {
  value?: Date;
  placeholder?: string;
  events?: CalendarEvent[];
  disabled?: boolean;
  onChange: (date: Date) => void;
}
// ======================================================
// Date Range Picker
// ======================================================
export interface DateRangePickerProps {
  value?: DateRange;
  placeholder?: string;
  events?: CalendarEvent[];
  disabled?: boolean;
  onChange: (range: DateRange) => void;
}
// ======================================================
// Calendar Header
// ======================================================
export interface CalendarHeaderProps {
  currentMonth: Date;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
  onToday?: () => void;
}
// ======================================================
// Calendar Grid
// ======================================================
export interface CalendarGridProps {
  currentMonth: Date;
  selectedDate?: Date | null;
  selectedRange?: DateRange;
  events?: CalendarEvent[];
  onSelectDate: (date: Date) => void;
}
// ======================================================
// Calendar Day
// ======================================================
export interface CalendarDayProps {
  day: CalendarDay;
  onPress: (date: Date) => void;
}
// ======================================================
// Event Card
// ======================================================
export interface EventCardProps {
  event: CalendarEvent;
  onPress?: (
    event: CalendarEvent,
  ) => void;
}
// ======================================================
// Agenda List
// ======================================================
export interface AgendaListProps {
  events: CalendarEvent[];
  onEventPress?: (
    event: CalendarEvent,
  ) => void;
  emptyMessage?: string;
  scrollEnabled?: boolean;
}
// ======================================================
// Quick Date Ranges
// ======================================================
export interface QuickDateRangesProps {
  selectedRangeId?: string;
  onSelectRange: (
    id: string,
    range: DateRange,
  ) => void;
}
// ======================================================
// Bottom Sheet
// ======================================================
export interface CalendarBottomSheetProps {
  visible: boolean;
  currentMonth: Date;
  selectedDate?: Date | null;
  selectedRange?: DateRange;
  selectedRangeId?: string;
  events?: CalendarEvent[];
  onClose: () => void;
  onApply: () => void;
  onSelectDate: (date: Date) => void;
  onSelectRange: (
    id: string,
    range: DateRange,
  ) => void;
  onPreviousMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
}
// ======================================================
// Calendar Legend
// ======================================================
export interface CalendarLegendItem {
  id: string;
  label: string;
  color: string;
}
export interface CalendarLegendProps {
  items?: CalendarLegendItem[];
}