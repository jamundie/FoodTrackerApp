import React from 'react';
import { View, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from './ThemedText';
import {
  BowelEntry,
  BRISTOL_DESCRIPTIONS,
  BOWEL_URGENCY_LABELS,
  BOWEL_VOLUME_LABELS,
} from '@/types/tracking';
import LoadMoreButton from './LoadMoreButton';
import { styles } from '@/styles/food.styles';
import { bowelStyles } from '@/styles/bowel.styles';

export interface BowelEntriesListProps {
  bowelEntries: BowelEntry[];
  onEditEntry?: (entry: BowelEntry) => void;
  onDeleteEntry?: (id: string) => void | Promise<void>;
  totalCount?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

export default function BowelEntriesList({
  bowelEntries,
  onEditEntry,
  onDeleteEntry,
  totalCount,
  hasMore,
  loadingMore,
  onLoadMore,
}: BowelEntriesListProps) {
  if (bowelEntries.length === 0) {
    return null;
  }

  const handleDelete = (entry: BowelEntry) => {
    Alert.alert(
      'Delete Entry',
      `Delete the entry from ${new Date(entry.timestamp).toLocaleString()}?`,
      [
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
      ],
    );
  };

  return (
    <View style={styles.recentSection}>
      <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
        Recent Bowel Entries ({totalCount ?? bowelEntries.length})
      </ThemedText>
      {bowelEntries
        .slice()
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .map((entry) => (
          <View key={entry.id} style={styles.entryCard}>
            <View style={styles.entryCardHeader} testID={`bowel-entry-header-${entry.id}`}>
              <ThemedText
                type="defaultSemiBold"
                style={[styles.entryCardTitle, bowelStyles.entryCardType]}
              >
                {entry.falseAlarm
                  ? 'Sensation only — no movement'
                  : entry.bristolType != null
                    ? BRISTOL_DESCRIPTIONS[entry.bristolType]
                    : 'Unknown type'}
              </ThemedText>
              {(onEditEntry || onDeleteEntry) && (
                <View style={styles.entryCardActions}>
                  {onEditEntry && (
                    <TouchableOpacity
                      style={[styles.entryIconButton, styles.editButton]}
                      onPress={() => onEditEntry(entry)}
                      accessibilityLabel="Edit bowel entry"
                      testID={`edit-bowel-entry-${entry.id}`}
                    >
                      <Ionicons name="pencil" size={16} color="#007AFF" />
                    </TouchableOpacity>
                  )}
                  {onDeleteEntry && (
                    <TouchableOpacity
                      style={[styles.entryIconButton, styles.deleteButton]}
                      onPress={() => handleDelete(entry)}
                      accessibilityLabel="Delete bowel entry"
                      testID={`delete-bowel-entry-${entry.id}`}
                    >
                      <Ionicons name="trash" size={16} color="#ff4444" />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
            <ThemedText type="default" style={styles.hint}>
              {entry.volume ? `Volume: ${BOWEL_VOLUME_LABELS[entry.volume]}  •  ` : ''}Urgency:{' '}
              {BOWEL_URGENCY_LABELS[entry.urgency]}
              {entry.painLevel > 0 ? `  •  Pain: ${entry.painLevel}/10` : ''}
            </ThemedText>
            {entry.hasBlood && (
              <ThemedText type="default" style={bowelStyles.entryCardBlood}>
                Blood present
              </ThemedText>
            )}
            {entry.notes ? (
              <ThemedText type="default" style={styles.hint}>
                {entry.notes}
              </ThemedText>
            ) : null}
            <ThemedText type="default" style={styles.hint}>
              {new Date(entry.timestamp).toLocaleString()}
            </ThemedText>
          </View>
        ))}
      {hasMore && onLoadMore && (
        <LoadMoreButton loading={loadingMore} onPress={onLoadMore} testID="load-more-bowel" />
      )}
    </View>
  );
}
