import React, { useRef } from "react";
import { View, Text, ScrollView, TouchableOpacity, Modal, LayoutChangeEvent } from "react-native";
import { styles } from "../styles/food.styles";
import { getCurrentTimeSlot } from "../utils/dateUtils";

const ROWS_ABOVE_TARGET = 2;

interface TimePickerModalProps {
  visible: boolean;
  onTimeSelect: (hours: number, minutes: number) => void;
  onClose: () => void;
}

export default function TimePickerModal({
  visible,
  onTimeSelect,
  onClose,
}: TimePickerModalProps) {
  const scrollRef = useRef<ScrollView>(null);
  const currentSlot = getCurrentTimeSlot();

  const handleTimeSelect = (hours: number, minutes: number) => {
    onTimeSelect(hours, minutes);
  };

  const scrollToCurrentSlot = (event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - height * ROWS_ABOVE_TARGET), animated: false });
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.dropdownModal}>
          <Text style={styles.dropdownHeader}>Select Time</Text>
          <ScrollView ref={scrollRef} testID="time-picker-scroll">
            {Array.from({ length: 24 }, (_, hour) =>
              [0, 15, 30, 45].map((minute) => (
                <TouchableOpacity
                  key={`${hour}-${minute}`}
                  style={styles.categoryOption}
                  onPress={() => handleTimeSelect(hour, minute)}
                  onLayout={
                    hour === currentSlot.hours && minute === currentSlot.minutes
                      ? scrollToCurrentSlot
                      : undefined
                  }
                  testID={`time-${hour}-${minute}`}
                >
                  <Text style={styles.categoryOptionText}>
                    {String(hour).padStart(2, '0')}:{String(minute).padStart(2, '0')}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
          >
            <Text style={styles.closeButtonText}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
