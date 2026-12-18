// Кнопки «Увійти через Google / Facebook» (Supabase OAuth).
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { authErrorText, goAfterLogin, signInWithProvider, type OAuthProvider } from '../../lib/auth-link';
import { C } from './theme';
import { PixelButton, T } from './ui';

export function SocialLogin() {
  const [busy, setBusy] = useState<OAuthProvider | null>(null);

  const go = async (provider: OAuthProvider) => {
    if (busy) return;
    setBusy(provider);
    try {
      const result = await signInWithProvider(provider);
      if (result.status === 'ok') goAfterLogin(result.isNew);
      else if (result.status === 'error') Alert.alert('Не вдалося увійти', authErrorText(result.message));
    } catch (e) {
      Alert.alert('Не вдалося увійти', authErrorText(e instanceof Error ? e.message : 'network'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.divider}>
        <View style={styles.line} />
        <T v="tiny">АБО</T>
        <View style={styles.line} />
      </View>
      <View style={styles.row}>
        <PixelButton small title="GOOGLE" variant="outline" color={C.yellow} style={{ flex: 1 }} loading={busy === 'google'} disabled={!!busy}
          onPress={() => void go('google')} accessibilityLabel="Увійти через Google" />
        <PixelButton small title="FACEBOOK" variant="outline" color={C.cyan} style={{ flex: 1 }} loading={busy === 'facebook'} disabled={!!busy}
          onPress={() => void go('facebook')} accessibilityLabel="Увійти через Facebook" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14, marginTop: 4 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 2, backgroundColor: C.blue },
  row: { flexDirection: 'row', gap: 10 },
});
