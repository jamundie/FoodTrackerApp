import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  StyleSheet,
} from 'react-native';
import { BowelEntry } from '@/types/tracking';
import { useBowelEntryForm } from '@/hooks/useBowelEntryForm';
import BowelEntryForm from './BowelEntryForm';
import DatePickerModal from './DatePickerModal';
import TimePickerModal from './TimePickerModal';
import { styles as foodStyles } from '@/styles/food.styles';

type Props = {
  entry: BowelEntry;
  visible: boolean;
  onClose: () => void;
};

export default function EditBowelEntryModal({ entry, visible, onClose }: Props) {
  const {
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
  } = useBowelEntryForm(entry, onClose);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={localStyles.safeArea}>
        <View style={localStyles.header}>
          <TouchableOpacity onPress={onClose} testID="edit-bowel-modal-cancel">
            <Text style={localStyles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={localStyles.headerTitle}>Edit Bowel Entry</Text>
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={submitting}
            testID="edit-bowel-modal-save"
          >
            <Text style={[localStyles.saveText, submitting && localStyles.saveTextDisabled]}>
              {submitting ? 'Saving…' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={localStyles.scroll}>
          <View style={foodStyles.content}>
            <BowelEntryForm
              form={form}
              photoUri={photoUri}
              onShowDatePicker={() => setShowDatePicker(true)}
              onShowTimePicker={() => setShowTimePicker(true)}
              onToggleFalseAlarm={toggleFalseAlarm}
              onBristolType={setBristolType}
              onVolume={toggleVolume}
              onUrgency={setUrgency}
              onToggleBlood={toggleBlood}
              onPainLevel={setPainLevel}
              onNotes={setNotes}
              onPhotoSelect={handlePhotoSelect}
              onPhotoRemove={handlePhotoRemove}
            />
          </View>
        </ScrollView>

        <DatePickerModal
          visible={showDatePicker}
          selectedDate={form.selectedDate}
          onDateSelect={handleDateSelect}
          onClose={() => setShowDatePicker(false)}
        />
        <TimePickerModal
          visible={showTimePicker}
          onTimeSelect={handleTimeSelect}
          onClose={() => setShowTimePicker(false)}
        />
      </SafeAreaView>
    </Modal>
  );
}

const localStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#ddd',
    backgroundColor: '#fff',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  cancelText: {
    fontSize: 16,
    color: '#007AFF',
  },
  saveText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  saveTextDisabled: {
    opacity: 0.5,
  },
  scroll: {
    flex: 1,
  },
});
