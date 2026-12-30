import React, { useState } from 'react';
import { TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from './ThemedText';
import { ThemedView } from './ThemedView';
import { HealthReport } from '@/types/tracking';
import { statsStyles as styles } from '@/styles/stats.styles';

export interface HealthReportsListProps {
  reports: HealthReport[];
}

const MAX_EVIDENCE_LINES = 3;

/** HealthReport.correlations is loosely typed as it's jsonb, so fields are read defensively. */
function formatCorrelation(
  correlation: Record<string, unknown>,
): { line: string; lift: number } | null {
  const { tag, outcomeLabel, windowHours, lift, exposedCount } = correlation;

  if (
    typeof tag !== 'string' ||
    typeof outcomeLabel !== 'string' ||
    typeof windowHours !== 'number' ||
    typeof lift !== 'number' ||
    typeof exposedCount !== 'number'
  ) {
    return null;
  }

  const times = `${exposedCount} time${exposedCount === 1 ? '' : 's'}`;
  return {
    line: `${outcomeLabel} showed up more often within ${windowHours}h of ${tag.replace(/_/g, ' ')} (logged ${times}).`,
    lift,
  };
}

function formatPeriod(report: HealthReport): string {
  return `${report.periodStart} – ${report.periodEnd}`;
}

function ReportCard({
  report,
  defaultExpanded,
}: {
  report: HealthReport;
  defaultExpanded: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const evidenceLines = report.correlations
    .map(formatCorrelation)
    .filter((c): c is { line: string; lift: number } => c !== null)
    .sort((a, b) => b.lift - a.lift)
    .slice(0, MAX_EVIDENCE_LINES)
    .map((c) => c.line);

  return (
    <View style={styles.reportCard}>
      <TouchableOpacity
        style={styles.reportCardHeader}
        onPress={() => setExpanded((value) => !value)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        testID={`report-toggle-${report.id}`}
      >
        <View style={styles.reportCardHeaderText}>
          <ThemedText type="defaultSemiBold" style={styles.reportCardPeriod}>
            {formatPeriod(report)}
          </ThemedText>
          <ThemedText type="default" style={styles.hintText}>
            Generated {new Date(report.generatedAt).toLocaleString()}
          </ThemedText>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color="#666" />
      </TouchableOpacity>

      {expanded && (
        <>
          <ThemedText type="default" style={styles.reportCardText}>
            {report.aiReportText}
          </ThemedText>

          <View style={styles.correlationsBlock}>
            <ThemedText type="defaultSemiBold" style={styles.subsectionLabel}>
              What this is based on
            </ThemedText>
            {evidenceLines.length > 0 ? (
              evidenceLines.map((line, i) => (
                <ThemedText key={i} type="default" style={styles.correlationLine}>
                  • {line}
                </ThemedText>
              ))
            ) : (
              <ThemedText type="default" style={styles.emptyText}>
                Not enough data yet to surface a reliable pattern for this period — keep logging and
                try a longer period next time.
              </ThemedText>
            )}
          </View>
        </>
      )}
    </View>
  );
}

export default function HealthReportsList({ reports }: HealthReportsListProps) {
  if (reports.length === 0) {
    return (
      <ThemedText type="default" style={styles.emptyText}>
        No reports yet — generate one above to see your first health report.
      </ThemedText>
    );
  }

  return (
    <ThemedView style={styles.reportsHistory}>
      <ThemedText type="defaultSemiBold" style={styles.subsectionLabel}>
        Past Reports ({reports.length})
      </ThemedText>
      {reports.map((report, index) => (
        <ReportCard key={report.id} report={report} defaultExpanded={index === 0} />
      ))}
    </ThemedView>
  );
}
