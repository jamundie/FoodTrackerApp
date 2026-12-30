import { useState, useCallback } from 'react';
import { Alert } from 'react-native';
import { useTracking } from './TrackingContext';
import { BowelEntry, BristolType, BowelUrgency, BowelVolume } from '@/types/tracking';
import { generateId, createTimestamp, getCurrentTimeSlot } from '@/utils/dateUtils';
import { useDefaultDateTime } from './useDefaultDateTime';

export type BowelFormState = {
  selectedDate: Date;
  selectedTime: { hours: number; minutes: number };
  falseAlarm: boolean;
  bristolType: BristolType;
  volume: BowelVolume | undefined;
  urgency: BowelUrgency;
  hasBlood: boolean;
  painLevel: number;
  notes: string;
};

const entryToFormState = (entry: BowelEntry): BowelFormState => {
  const ts = new Date(entry.timestamp);
  return {
    selectedDate: ts,
    selectedTime: { hours: ts.getHours(), minutes: ts.getMinutes() },
    falseAlarm: entry.falseAlarm,
    bristolType: entry.bristolType ?? 4,
    volume: entry.volume,
    urgency: entry.urgency,
    hasBlood: entry.hasBlood,
    painLevel: entry.painLevel,
    notes: entry.notes ?? '',
  };
};

const defaultFormState = (): BowelFormState => ({
  selectedDate: new Date(),
  selectedTime: getCurrentTimeSlot(),
  falseAlarm: false,
  bristolType: 4,
  volume: undefined,
  urgency: 'none',
  hasBlood: false,
  painLevel: 0,
  notes: '',
});

export const useBowelEntryForm = (initialEntry?: BowelEntry, onSuccess?: () => void) => {
  const { addBowelEntry, updateBowelEntry } = useTracking();
  const isEditing = !!initialEntry;
  const [form, setForm] = useState<BowelFormState>(
    initialEntry ? entryToFormState(initialEntry) : defaultFormState(),
  );
  const { markTouched, reset: resetDefaultDateTime } = useDefaultDateTime(
    !isEditing,
    useCallback((selectedDate, selectedTime) => {
      setForm((prev) => ({ ...prev, selectedDate, selectedTime }));
    }, []),
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | undefined>(initialEntry?.photoUri);
  const [submitting, setSubmitting] = useState(false);

  const handlePhotoSelect = useCallback((uri: string) => {
    setPhotoUri(uri);
  }, []);

  const handlePhotoRemove = useCallback(() => {
    setPhotoUri(undefined);
  }, []);

  const handleDateSelect = useCallback(
    (date: Date) => {
      markTouched();
      setForm((prev) => ({ ...prev, selectedDate: date }));
      setShowDatePicker(false);
    },
    [markTouched],
  );

  const handleTimeSelect = useCallback(
    (hours: number, minutes: number) => {
      markTouched();
      setForm((prev) => ({ ...prev, selectedTime: { hours, minutes } }));
      setShowTimePicker(false);
    },
    [markTouched],
  );

  const toggleFalseAlarm = useCallback(() => {
    setForm((prev) => ({
      ...prev,
      falseAlarm: !prev.falseAlarm,
      // clear stool-specific fields when switching to false alarm
      ...(prev.falseAlarm ? {} : { hasBlood: false, volume: undefined }),
    }));
  }, []);

  const setBristolType = useCallback((type: BristolType) => {
    setForm((prev) => ({ ...prev, bristolType: type }));
  }, []);

  const toggleVolume = useCallback((volume: BowelVolume) => {
    setForm((prev) => ({ ...prev, volume: prev.volume === volume ? undefined : volume }));
  }, []);

  const setUrgency = useCallback((urgency: BowelUrgency) => {
    setForm((prev) => ({ ...prev, urgency }));
  }, []);

  const toggleBlood = useCallback(() => {
    setForm((prev) => ({ ...prev, hasBlood: !prev.hasBlood }));
  }, []);

  const setPainLevel = useCallback((level: number) => {
    setForm((prev) => ({ ...prev, painLevel: level }));
  }, []);

  const setNotes = useCallback((notes: string) => {
    setForm((prev) => ({ ...prev, notes }));
  }, []);

  const resetForm = useCallback(() => {
    setForm(defaultFormState());
    resetDefaultDateTime();
    setPhotoUri(undefined);
  }, [resetDefaultDateTime]);

  const handleSubmit = useCallback(async () => {
    if (submitting) return;

    const entry: BowelEntry = {
      id: initialEntry?.id ?? generateId(),
      timestamp: createTimestamp(form.selectedDate, form.selectedTime),
      falseAlarm: form.falseAlarm,
      bristolType: form.falseAlarm ? undefined : form.bristolType,
      volume: form.falseAlarm ? undefined : form.volume,
      urgency: form.urgency,
      hasBlood: form.falseAlarm ? false : form.hasBlood,
      painLevel: form.painLevel,
      notes: form.notes.trim() || undefined,
      photoUri,
    };

    setSubmitting(true);
    try {
      if (isEditing) {
        await updateBowelEntry(entry);
        Alert.alert('Success', 'Bowel entry updated successfully!');
      } else {
        await addBowelEntry(entry);
        resetForm();
        Alert.alert('Logged', 'Bowel movement recorded.');
      }
      onSuccess?.();
    } catch (err) {
      console.error('[useBowelEntryForm] handleSubmit:', err);
      Alert.alert('Error', 'Failed to save entry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [
    submitting,
    form,
    photoUri,
    isEditing,
    initialEntry,
    addBowelEntry,
    updateBowelEntry,
    resetForm,
    onSuccess,
  ]);

  return {
    form,
    photoUri,
    submitting,
    showDatePicker,
    showTimePicker,
    setShowDatePicker,
    setShowTimePicker,
    handleDateSelect,
    handleTimeSelect,
    toggleFalseAlarm,
    setBristolType,
    toggleVolume,
    setUrgency,
    toggleBlood,
    setPainLevel,
    setNotes,
    handlePhotoSelect,
    handlePhotoRemove,
    handleSubmit,
  };
};
