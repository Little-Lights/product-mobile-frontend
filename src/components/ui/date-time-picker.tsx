import NativeDateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { createElement } from 'react';
import { Platform, View } from 'react-native';

import { parent } from '@/theme/tokens';

type Mode = 'date' | 'time' | 'datetime' | 'countdown';

type Props = {
  value: Date;
  mode?: Mode;
  display?: 'default' | 'spinner' | 'calendar' | 'clock' | 'compact' | 'inline';
  maximumDate?: Date;
  minimumDate?: Date;
  onChange?: (event: DateTimePickerEvent, date?: Date) => void;
};

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function dateValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function timeValue(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function dateTimeValue(date: Date): string {
  return `${dateValue(date)}T${timeValue(date)}`;
}

function fromDateInput(raw: string, previous: Date): Date | undefined {
  const [year, month, day] = raw.split('-').map(Number);
  if (!year || !month || !day) return undefined;
  const next = new Date(previous);
  next.setFullYear(year, month - 1, day);
  return next;
}

function fromTimeInput(raw: string, previous: Date): Date | undefined {
  const [hours, minutes] = raw.split(':').map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return undefined;
  const next = new Date(previous);
  next.setHours(hours, minutes, 0, 0);
  return next;
}

function fromDateTimeInput(raw: string): Date | undefined {
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function webEvent(): DateTimePickerEvent {
  return { type: 'set', nativeEvent: { timestamp: Date.now(), utcOffset: 0 } };
}

export default function DateTimePicker({
  value,
  mode = 'date',
  display,
  maximumDate,
  minimumDate,
  onChange,
}: Props) {
  if (Platform.OS !== 'web') {
    return (
      <NativeDateTimePicker
        value={value}
        mode={mode as 'date' | 'time'}
        display={display}
        maximumDate={maximumDate}
        minimumDate={minimumDate}
        onChange={onChange}
      />
    );
  }

  const inputType = mode === 'time' ? 'time' : mode === 'datetime' ? 'datetime-local' : 'date';
  const inputValue = mode === 'time' ? timeValue(value) : mode === 'datetime' ? dateTimeValue(value) : dateValue(value);

  return (
    <View style={{ paddingVertical: 8 }}>
      {createElement('input', {
        type: inputType,
        value: inputValue,
        min: mode === 'time' ? undefined : minimumDate ? (mode === 'datetime' ? dateTimeValue(minimumDate) : dateValue(minimumDate)) : undefined,
        max: mode === 'time' ? undefined : maximumDate ? (mode === 'datetime' ? dateTimeValue(maximumDate) : dateValue(maximumDate)) : undefined,
        onChange: (event: { target: { value: string } }) => {
          const raw = event.target.value;
          const selected =
            mode === 'time'
              ? fromTimeInput(raw, value)
              : mode === 'datetime'
                ? fromDateTimeInput(raw)
                : fromDateInput(raw, value);
          if (!selected) return;
          onChange?.(webEvent(), selected);
        },
        style: {
          width: '100%',
          minHeight: 48,
          borderRadius: 14,
          border: `1px solid ${parent.color.border2}`,
          padding: '10px 12px',
          fontSize: 16,
          color: parent.color.ink,
          backgroundColor: parent.color.surface,
        },
      })}
    </View>
  );
}
