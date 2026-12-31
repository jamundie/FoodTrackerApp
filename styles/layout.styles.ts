import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  banner: {
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#E8618CFF',
  },
  bannerText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  tabBarLocked: {
    opacity: 0.4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#fee2e2',
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#991b1b',
  },
  errorBannerAction: {
    marginLeft: 12,
    fontSize: 13,
    fontWeight: 'bold',
    color: '#991b1b',
  },
});
