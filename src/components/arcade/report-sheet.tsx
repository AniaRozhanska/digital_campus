// Нижня панель «Поскаржитися»: причина, необов'язковий коментар і надсилання в таблицю reports.
import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { friendlyError } from '../../lib/friends';
import { REPORT_REASONS, sendReport } from '../../lib/safety';
import { PixelIcon } from './pixel';
import { C, F } from './theme';
import { PixelButton, T } from './ui';

export type ReportTarget = { userId: string; name: string; messageId?: string; messageText?: string };

export function ReportSheet({ target, onClose, onBlock }: {
  target: ReportTarget | null;
  onClose: () => void;
  onBlock?: () => void;   // запропонувати ще й заблокувати після скарги
}) {
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => { setReason(null); setDetails(''); onClose(); };

  async function submit() {
    if (!target || !reason || busy) return;
    setBusy(true);
    try {
      await sendReport({ reportedId: target.userId, reason, details, messageId: target.messageId, messageText: target.messageText });
      close();
      Alert.alert('Скаргу надіслано', 'Дякуємо! Ми переглянемо її. Якщо ця людина тобі заважає, її можна заблокувати.',
        onBlock
          ? [{ text: 'Готово', style: 'cancel' }, { text: 'Заблокувати', style: 'destructive', onPress: onBlock }]
          : undefined);
    } catch (e) {
      Alert.alert('Не вдалося надіслати скаргу', friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={!!target} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Закрити" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
          <View style={styles.head}>
            <PixelIcon name="flag" color={C.red} size={20} />
            <T v="h" color={C.yellow} style={{ flex: 1 }}>ПОСКАРЖИТИСЯ</T>
            <Pressable onPress={close} hitSlop={12} accessibilityRole="button" accessibilityLabel="Закрити">
              <PixelIcon name="close" color={C.muted} size={16} />
            </Pressable>
          </View>
          <T v="small" style={{ marginBottom: 14 }}>
            {target?.messageId ? `Скарга на повідомлення від ${target.name}` : `Скарга на профіль ${target?.name ?? ''}`}. Ця людина не дізнається, хто поскаржився.
          </T>
          <View style={styles.reasons}>
            {REPORT_REASONS.map(r => (
              <Pressable key={r} onPress={() => setReason(r)} style={[styles.reason, reason === r && styles.reasonActive]}
                accessibilityRole="radio" accessibilityState={{ selected: reason === r }}>
                <T v="small" color={reason === r ? C.black : C.text}>{r}</T>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder="Що сталося? (необов’язково)"
            placeholderTextColor={C.dim}
            multiline
            maxLength={1000}
            style={styles.input}
          />
          <PixelButton title="НАДІСЛАТИ СКАРГУ" icon="flag" variant="danger" disabled={!reason} loading={busy} onPress={() => void submit()} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#000000AA', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.panel, borderTopWidth: 4, borderColor: C.red, paddingHorizontal: 20, paddingTop: 20 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  reason: { borderWidth: 2, borderColor: C.blue, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: C.panelDeep },
  reasonActive: { backgroundColor: C.yellow, borderColor: C.yellow },
  input: { minHeight: 70, maxHeight: 120, borderWidth: 3, borderColor: C.blue, backgroundColor: C.panelDeep, color: C.text, fontFamily: F.body, fontSize: 13, padding: 12, marginBottom: 16, textAlignVertical: 'top' },
});
