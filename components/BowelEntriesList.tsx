import React from 'react';
import { View } from 'react-native';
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
  totalCount?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

export default function BowelEntriesList({
  bowelEntries,
  totalCount,
  hasMore,
  loadingMore,
  onLoadMore,
}: BowelEntriesListProps) {
  if (bowelEntries.length === 0) {
    return null;
  }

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
            <ThemedText type="defaultSemiBold" style={bowelStyles.entryCardType}>
              {entry.falseAlarm
                ? 'Sensation only — no movement'
                : entry.bristolType != null
                  ? BRISTOL_DESCRIPTIONS[entry.bristolType]
                  : 'Unknown type'}
            </ThemedText>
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
