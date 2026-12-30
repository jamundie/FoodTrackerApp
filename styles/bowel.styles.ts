import { StyleSheet } from 'react-native';

export const bowelStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f0ff', // Soft purple tint for the bowel theme
  },

  // Bristol type selector
  bristolHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bristolGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  bristolButton: {
    width: '13%',
    aspectRatio: 1,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bristolButtonSelected: {
    borderColor: '#7c3aed',
    backgroundColor: '#ede9fe',
  },
  bristolButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#555',
  },
  bristolButtonTextSelected: {
    color: '#7c3aed',
  },
  bristolDescription: {
    marginTop: 8,
    fontSize: 13,
    color: '#666',
    fontStyle: 'italic',
  },

  // Urgency selector
  urgencyRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  urgencyButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  urgencyButtonSelected: {
    borderColor: '#7c3aed',
    backgroundColor: '#ede9fe',
  },
  urgencyButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#555',
  },
  urgencyButtonTextSelected: {
    color: '#7c3aed',
  },

  // Volume selector (five options, so it wraps instead of sharing one row like urgency)
  volumeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  volumeButton: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    alignItems: 'center',
  },

  // Pain level slider row
  painRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  painLabel: {
    fontSize: 14,
    color: '#333',
    width: 24,
    textAlign: 'center',
    fontWeight: '600',
  },
  painButtonsRow: {
    flexDirection: 'row',
    flex: 1,
    gap: 4,
  },
  painButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  painButtonSelected: {
    borderColor: '#7c3aed',
    backgroundColor: '#7c3aed',
  },
  painButtonText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#555',
  },
  painButtonTextSelected: {
    color: '#fff',
  },

  // Blood toggle
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  toggleLabel: {
    fontSize: 16,
    color: '#333',
  },
  toggleSubLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  toggleButton: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#ddd',
    backgroundColor: '#fff',
  },
  toggleButtonActive: {
    borderColor: '#dc2626',
    backgroundColor: '#fee2e2',
  },
  toggleButtonFalseAlarm: {
    borderColor: '#d97706',
    backgroundColor: '#fef3c7',
  },
  toggleButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#888',
  },
  toggleButtonTextActive: {
    color: '#dc2626',
  },
  toggleButtonTextFalseAlarm: {
    color: '#d97706',
  },

  // Entry cards in the list
  entryCardType: {
    fontSize: 13,
    fontWeight: '700',
    color: '#7c3aed',
  },
  entryCardBlood: {
    fontSize: 12,
    color: '#dc2626',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#7c3aed',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 16,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },

  // Bristol chart modal
  chartModalContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  chartModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#1a1a1a',
  },
  chartModalTitle: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '600',
  },
  chartModalCloseButton: {
    padding: 4,
  },
  chartModalImage: {
    flex: 1,
    width: '100%',
    resizeMode: 'contain',
  },
  dateTimeRow: {
    marginTop: 8,
  },
  dateTimeButton: {
    flex: 1,
  },
  notesInput: {
    height: 80,
    textAlignVertical: 'top',
  },
});
