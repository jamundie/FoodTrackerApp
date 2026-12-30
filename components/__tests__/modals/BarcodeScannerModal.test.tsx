import React from 'react';
import { Alert } from 'react-native';
import { render, act, fireEvent } from '@testing-library/react-native';
import BarcodeScannerModal from '@/components/BarcodeScannerModal';
import { searchFoodByBarcode } from '@/lib/openFoodFactsService';

jest.mock('@/lib/openFoodFactsService');
const mockPermission: { current: { granted: boolean } | null } = { current: { granted: true } };
const mockRequestPermission = jest.fn();
jest.mock('expo-camera', () => {
  const { View } = require('react-native');
  return {
    useCameraPermissions: () => [mockPermission.current, mockRequestPermission],
    CameraView: (props: { onBarcodeScanned?: (e: { data: string }) => void }) => (
      <View testID="camera" onBarcodeScanned={props.onBarcodeScanned} />
    ),
  };
});

const mockLookup = searchFoodByBarcode as jest.Mock;
const product = { productName: 'Beans', nutritionData: { caloriesPer100g: 80 } };

const scan = async (api: ReturnType<typeof render>, data = '5012345678900') => {
  await act(async () => {
    await api.getByTestId('camera').props.onBarcodeScanned({ data });
  });
};

describe('BarcodeScannerModal', () => {
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    mockPermission.current = { granted: true };
    mockRequestPermission.mockReset();
    mockLookup.mockReset();
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });
  afterEach(() => alertSpy.mockRestore());

  it('returns the product and closes when the barcode is found', async () => {
    mockLookup.mockResolvedValue(product);
    const onResult = jest.fn();
    const onClose = jest.fn();
    const api = render(<BarcodeScannerModal visible onResult={onResult} onClose={onClose} />);

    await scan(api);

    expect(mockLookup).toHaveBeenCalledWith('5012345678900');
    expect(onResult).toHaveBeenCalledWith(product);
    expect(onClose).toHaveBeenCalled();
  });

  it('tells the user when no product matches and keeps the modal open', async () => {
    mockLookup.mockResolvedValue(null);
    const onResult = jest.fn();
    const onClose = jest.fn();
    const api = render(<BarcodeScannerModal visible onResult={onResult} onClose={onClose} />);

    await scan(api);

    expect(alertSpy).toHaveBeenCalledWith('Not Found', expect.any(String), expect.any(Array));
    expect(onResult).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('alerts and keeps the modal open when the lookup fails', async () => {
    mockLookup.mockRejectedValue(new Error('offline'));
    const onResult = jest.fn();
    const onClose = jest.fn();
    const api = render(<BarcodeScannerModal visible onResult={onResult} onClose={onClose} />);

    await scan(api);

    expect(alertSpy).toHaveBeenCalledWith('Error', expect.any(String), expect.any(Array));
    expect(onResult).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores further scans while a lookup is already running', async () => {
    let finish: (value: unknown) => void = () => {};
    mockLookup.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const api = render(<BarcodeScannerModal visible onResult={jest.fn()} onClose={jest.fn()} />);

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = api.getByTestId('camera').props.onBarcodeScanned({ data: '1' });
    });
    expect(api.getByTestId('camera').props.onBarcodeScanned).toBeUndefined();

    await act(async () => {
      finish(product);
      await first;
    });
    expect(mockLookup).toHaveBeenCalledTimes(1);
  });

  it('scans again after being closed and reopened mid-lookup', async () => {
    mockLookup.mockResolvedValue(null);
    const props = { onResult: jest.fn(), onClose: jest.fn() };
    const api = render(<BarcodeScannerModal visible {...props} />);

    await scan(api);
    expect(api.getByTestId('camera').props.onBarcodeScanned).toBeUndefined();

    api.rerender(<BarcodeScannerModal visible={false} {...props} />);
    api.rerender(<BarcodeScannerModal visible {...props} />);

    expect(api.getByTestId('camera').props.onBarcodeScanned).toBeDefined();
  });

  it.each([
    ['not found', null, undefined],
    ['a failed lookup', undefined, new Error('offline')],
  ])('scans again after the user dismisses the %s alert', async (_name, found, failure) => {
    if (failure) mockLookup.mockRejectedValue(failure);
    else mockLookup.mockResolvedValue(found);
    const api = render(<BarcodeScannerModal visible onResult={jest.fn()} onClose={jest.fn()} />);
    await scan(api);
    expect(api.getByTestId('camera').props.onBarcodeScanned).toBeUndefined();

    const buttons = alertSpy.mock.calls[0][2] as { text: string; onPress: () => void }[];
    act(() => buttons[0].onPress());

    expect(api.getByTestId('camera').props.onBarcodeScanned).toBeDefined();
  });

  it('closes from the Cancel button', () => {
    const onClose = jest.fn();
    const api = render(<BarcodeScannerModal visible onResult={jest.fn()} onClose={onClose} />);

    fireEvent.press(api.getByTestId('close-scanner'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders nothing until the permission state is known', () => {
    mockPermission.current = null;
    const api = render(<BarcodeScannerModal visible onResult={jest.fn()} onClose={jest.fn()} />);

    expect(api.queryByTestId('barcode-scanner-modal')).toBeNull();
    expect(api.queryByTestId('camera')).toBeNull();
  });

  describe('without camera permission', () => {
    beforeEach(() => {
      mockPermission.current = { granted: false };
    });

    it('explains why and offers to grant it instead of showing the camera', () => {
      const api = render(<BarcodeScannerModal visible onResult={jest.fn()} onClose={jest.fn()} />);

      expect(api.getByText('Camera permission is required to scan barcodes.')).toBeTruthy();
      expect(api.queryByTestId('camera')).toBeNull();
    });

    it('requests permission when asked', () => {
      const api = render(<BarcodeScannerModal visible onResult={jest.fn()} onClose={jest.fn()} />);

      fireEvent.press(api.getByText('Grant Permission'));

      expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    });

    it('can be cancelled', () => {
      const onClose = jest.fn();
      const api = render(<BarcodeScannerModal visible onResult={jest.fn()} onClose={onClose} />);

      fireEvent.press(api.getByText('Cancel'));

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
