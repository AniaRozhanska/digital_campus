// QR-код з квадратиків (без нативних бібліотек): матрицю рахує пакет qrcode.
import QRCode from 'qrcode';
import { useMemo } from 'react';
import { View } from 'react-native';

export function QrCode({ value, size = 220, color = '#07071A', background = '#FFFFFF' }: { value: string; size?: number; color?: string; background?: string }) {
  const { rows, count } = useMemo(() => {
    const matrix = QRCode.create(value, { errorCorrectionLevel: 'M' }).modules;
    const n = matrix.size;
    // Рядок за рядком: сусідні темні клітинки зливаємо в один прямокутник, щоб було менше View.
    const result: { x: number; w: number }[][] = [];
    for (let y = 0; y < n; y++) {
      const runs: { x: number; w: number }[] = [];
      let start = -1;
      for (let x = 0; x <= n; x++) {
        const dark = x < n && matrix.get(y, x);
        if (dark && start < 0) start = x;
        if (!dark && start >= 0) { runs.push({ x: start, w: x - start }); start = -1; }
      }
      result.push(runs);
    }
    return { rows: result, count: n };
  }, [value]);

  const quiet = 4;
  const cell = Math.floor(size / (count + quiet * 2));
  const full = cell * (count + quiet * 2);
  return (
    <View style={{ width: full, height: full, backgroundColor: background, padding: cell * quiet }} accessible accessibilityLabel="QR-код">
      {rows.map((runs, y) => (
        <View key={y} style={{ height: cell, flexDirection: 'row' }}>
          {runs.map((r, i) => (
            <View key={i} style={{ position: 'absolute', left: r.x * cell, width: r.w * cell, height: cell, backgroundColor: color }} />
          ))}
        </View>
      ))}
    </View>
  );
}

// Що зашиваємо в QR: посилання, яке відкриває профіль студента в застосунку.
export const studentQrValue = (id: string) => `itcollegestudent://student/${id}`;

// Дістає ID студента з відсканованого тексту (посилання або просто UUID).
export function studentIdFromQr(data: string): string | null {
  const m = data.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return m ? m[1].toLowerCase() : null;
}
