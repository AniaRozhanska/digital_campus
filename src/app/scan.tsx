import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { studentIdFromQr } from '../components/arcade/qr-code';
import { C } from '../components/arcade/theme';
import { Empty, IconButton, PixelButton, T } from '../components/arcade/ui';

// Сканер QR-карток: знаходить ID студента й відкриває його профіль.
export default function ScanScreen() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [hint, setHint] = useState('Наведи камеру на QR-картку друга');
  const handled = useRef(false);

  const onScan = ({ data }: { data: string }) => {
    if (handled.current) return;
    const id = studentIdFromQr(data);
    if (!id) { setHint('Це не картка Digital Campus. Спробуй інший код.'); return; }
    handled.current = true;
    router.replace({ pathname: '/student/[id]', params: { id } });
  };

  if (!permission) return <View style={styles.page} />;

  if (!permission.granted) {
    return (
      <View style={[styles.page, { paddingTop: insets.top + 24, paddingHorizontal: 24 }]}>
        <Empty icon="camera" title="ПОТРІБНА КАМЕРА" text="Дозволь доступ до камери, щоб сканувати QR-картки студентів.">
          {permission.canAskAgain
            ? <PixelButton title="ДОЗВОЛИТИ" icon="check" onPress={() => void requestPermission()} />
            : <T v="small" style={{ textAlign: 'center' }}>Увімкни доступ до камери в налаштуваннях телефону.</T>}
          <PixelButton title="НАЗАД" icon="back" variant="outline" onPress={() => router.back()} />
        </Empty>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScan} />
      <View style={[styles.top, { paddingTop: insets.top + 14 }]}>
        <IconButton icon="back" label="Назад" onPress={() => router.back()} />
        <T v="h" color={C.yellow}>СКАНЕР</T>
      </View>
      <View style={styles.frame} pointerEvents="none" />
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]}>
        <T v="bold" style={{ textAlign: 'center' }}>{hint}</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, backgroundColor: '#07071ACC', paddingBottom: 12 },
  frame: { position: 'absolute', alignSelf: 'center', top: '30%', width: 240, height: 240, borderWidth: 5, borderColor: C.yellow },
  bottom: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 24, paddingTop: 18, backgroundColor: '#07071ACC' },
});
