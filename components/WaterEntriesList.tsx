import React from 'react';
import { View, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from './ThemedText';
import { WaterEntry, VOLUME_PRESETS } from '@/types/tracking';
import LoadMoreButton from './LoadMoreButton';
import { styles } from '@/styles/food.styles';

export interface WaterEntriesListProps {
  waterEntries: WaterEntry[];
  onEditEntry?: (entry: WaterEntry) => void;
  onDeleteEntry?: (id: string) => void | Promise<void>;
  totalCount?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

export default function WaterEntriesList({
  waterEntries,
  onEditEntry,
  onDeleteEntry,
  totalCount,
  hasMore,
  loadingMore,
  onLoadMore,
}: WaterEntriesListProps) {
  if (waterEntries.length === 0) {
    return null;
  }

  const handleDelete = (entry: WaterEntry) => {
    Alert.alert('Delete Entry', `Delete "${entry.entryName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await onDeleteEntry?.(entry.id);
          } catch {
            Alert.alert('Error', 'Failed to delete entry. Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.recentSection}>
      <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
        Recent Water Entries ({totalCount ?? waterEntries.length})
      </ThemedText>
      {waterEntries
        .slice()
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .map((entry) => {
          const preset = VOLUME_PRESETS.find((p) => p.id === entry.volumePresetId);
          const presetLabel = preset ? preset.label : entry.volumePresetId;
          return (
            <View key={entry.id} style={styles.entryCard}>
              <View style={styles.entryCardHeader} testID={`water-entry-header-${entry.id}`}>
                <ThemedText type="defaultSemiBold" style={styles.entryCardTitle}>
                  {entry.entryName}
                </ThemedText>
                {(onEditEntry || onDeleteEntry) && (
                  <View style={styles.entryCardActions}>
                    {onEditEntry && (
                      <TouchableOpacity
                        style={[styles.entryIconButton, styles.editButton]}
                        onPress={() => onEditEntry(entry)}
                        accessibilityLabel={`Edit ${entry.entryName}`}
                        testID={`edit-water-entry-${entry.id}`}
                      >
                        <Ionicons name="pencil" size={16} color="#007AFF" />
                      </TouchableOpacity>
                    )}
                    {onDeleteEntry && (
                      <TouchableOpacity
                        style={[styles.entryIconButton, styles.deleteButton]}
                        onPress={() => handleDelete(entry)}
                        accessibilityLabel={`Delete ${entry.entryName}`}
                        testID={`delete-water-entry-${entry.id}`}
                      >
                        <Ionicons name="trash" size={16} color="#ff4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
              <ThemedText type="default" style={styles.hint}>
                {presetLabel} • {entry.totalVolume ?? entry.volumeMl} ml
              </ThemedText>
              {entry.ingredients.length > 0 && (
                <ThemedText type="default" style={styles.hint}>
                  {entry.ingredients.length} ingredient{entry.ingredients.length > 1 ? 's' : ''}
                </ThemedText>
              )}
              <ThemedText type="default" style={styles.hint}>
                {new Date(entry.timestamp).toLocaleString()}
              </ThemedText>
            </View>
          );
        })}
      {hasMore && onLoadMore && (
        <LoadMoreButton loading={loadingMore} onPress={onLoadMore} testID="load-more-water" />
      )}
    </View>
  );
}
