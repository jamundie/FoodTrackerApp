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

export const useBowelEntryForm = () => {
  const { addBowelEntry } = useTracking();
  const [form, setForm] = useState<BowelFormState>(defaultFormState());
  const { markTouched, reset: resetDefaultDateTime } = useDefaultDateTime(
    true,
    useCallback((selectedDate, selectedTime) => {
      setForm((prev) => ({ ...prev, selectedDate, selectedTime }));
    }, []),
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);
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
      id: generateId(),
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
      await addBowelEntry(entry);
      resetForm();
      Alert.alert('Logged', 'Bowel movement recorded.');
    } catch (err) {
      console.error('[useBowelEntryForm] handleSubmit:', err);
      Alert.alert('Error', 'Failed to save entry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [submitting, form, photoUri, addBowelEntry, resetForm]);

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
