import { Alert, type AlertButton } from 'react-native';

export function lastAlertButtons(): AlertButton[] {
  const calls = (Alert.alert as jest.Mock<void, Parameters<typeof Alert.alert>>).mock.calls;
  const lastCall = calls[calls.length - 1];
  return lastCall?.[2] ?? [];
}

export function firstAlertButtons(): AlertButton[] {
  const calls = (Alert.alert as jest.Mock<void, Parameters<typeof Alert.alert>>).mock.calls;
  return calls[0]?.[2] ?? [];
}

export function findAlertButton(buttons: AlertButton[], text: string): AlertButton {
  const button = buttons.find((b) => b.text === text);
  if (!button) throw new Error(`No "${text}" button in alert; got ${buttons.map((b) => b.text)}`);
  return button;
}
