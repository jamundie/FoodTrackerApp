import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTracking } from '@/hooks/TrackingContext';
import { styles } from '@/styles/layout.styles';

export default function LoadErrorBanner() {
  const { loadError, retryLoad } = useTracking();
  if (!loadError) return null;

  return (
    <View style={styles.errorBanner} testID="load-error-banner">
      <Text style={styles.errorBannerText}>Could not load your data: {loadError}</Text>
      <TouchableOpacity onPress={retryLoad} testID="load-error-retry">
        <Text style={styles.errorBannerAction}>Retry</Text>
      </TouchableOpacity>
    </View>
  );
}
