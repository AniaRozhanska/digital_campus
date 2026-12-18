import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { C } from '../components/arcade/theme';
import { Empty, PixelButton, T } from '../components/arcade/ui';
import { goAfterLogin, sessionFromUrl } from '../lib/auth-link';
import { supabase } from '../lib/supabase';

// Сюди повертає Supabase після підтвердження пошти або входу через Google/Facebook.
export default function AuthCallbackScreen() {
  const url = Linking.useLinkingURL();
  const [error, setError] = useState('');
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!url || handled.current === url) return;
    handled.current = url;
    void (async () => {
      const result = await sessionFromUrl(url);
      if (result.status === 'ok') { goAfterLogin(result.isNew); return; }
      if (result.status === 'error') { setError(result.message); return; }
      // У посиланні немає токенів (наприклад, лише підтвердження пошти) — перевіряємо, чи є сесія.
      const { data } = await supabase.auth.getSession();
      if (data.session) goAfterLogin(false);
      else setError('Пошту підтверджено! Тепер увійди зі своєю поштою й паролем.');
    })();
  }, [url]);

  if (!error) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <ActivityIndicator color={C.yellow} size="large" />
        <T v="label">ВХОДИМО…</T>
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', paddingHorizontal: 24 }}>
      <Empty icon={/підтверджено/.test(error) ? 'check' : 'close'} title={/підтверджено/.test(error) ? 'МАЙЖЕ ГОТОВО' : 'НЕ ВИЙШЛО'} text={error}>
        <PixelButton title="УВІЙТИ" icon="play" onPress={() => router.replace('/login')} />
      </Empty>
    </View>
  );
}
