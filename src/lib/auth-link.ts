// Посилання від Supabase (підтвердження пошти, вхід через Google/Facebook) і сесія з них.
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// Токени приходять після «#», помилки — у «#» або «?».
export function readLinkParams(url: string) {
  const out = new URLSearchParams();
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.split('?')[1] ?? '';
  for (const part of [query, hash]) new URLSearchParams(part).forEach((v, k) => out.set(k, v));
  return out;
}

// Адреса, куди Supabase повертає після листа чи входу (в Expo Go — exp://…, в APK — itcollegestudent://…).
export const authCallbackUrl = () => Linking.createURL('auth-callback');

export type LinkResult = { status: 'none' } | { status: 'ok'; isNew: boolean } | { status: 'error'; message: string };

export async function sessionFromUrl(url: string): Promise<LinkResult> {
  const p = readLinkParams(url);
  const error = p.get('error_description') ?? p.get('error');
  if (error) {
    const text = error.replace(/\+/g, ' ');
    return { status: 'error', message: /expired|invalid/i.test(text) ? 'Посилання застаріло або вже використане. Спробуй увійти — можливо, пошту вже підтверджено.' : text };
  }
  const access = p.get('access_token');
  const refresh = p.get('refresh_token');
  const code = p.get('code');
  if (code) {
    const { data, error: e } = await supabase.auth.exchangeCodeForSession(code);
    if (e) return { status: 'error', message: e.message };
    return { status: 'ok', isNew: isFresh(data.user?.created_at) };
  }
  if (!access || !refresh) return { status: 'none' };
  const { data, error: e } = await supabase.auth.setSession({ access_token: access, refresh_token: refresh });
  if (e) return { status: 'error', message: 'Не вдалося увійти за посиланням. Спробуй ще раз.' };
  return { status: 'ok', isNew: isFresh(data.user?.created_at) };
}

const isFresh = (created?: string) => !!created && Date.now() - new Date(created).getTime() < 10 * 60 * 1000;

export const goAfterLogin = (isNew: boolean) => router.replace(isNew ? '/heroes' : '/(tabs)');

export type OAuthProvider = 'google' | 'facebook';

// Вхід через Google/Facebook: відкриваємо сторінку входу, ловимо повернення в застосунок.
export async function signInWithProvider(provider: OAuthProvider): Promise<LinkResult> {
  const redirectTo = authCallbackUrl();
  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) return { status: 'error', message: error.message };
    return { status: 'none' }; // браузер сам перейде на сторінку входу
  }
  const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data.url) return { status: 'error', message: error?.message ?? 'Вхід тимчасово недоступний' };
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return { status: 'none' }; // користувач закрив вікно
  return sessionFromUrl(result.url);
}

// Переклад типових помилок Supabase Auth.
export function authErrorText(message: string) {
  if (/rate limit|too many/i.test(message)) return 'Забагато спроб. Зачекай кілька хвилин і спробуй знову.';
  if (/already registered|already exists/i.test(message)) return 'Акаунт з цією поштою вже є. Спробуй увійти.';
  if (/error sending|confirmation email/i.test(message)) return 'Не вдалося надіслати лист підтвердження. Спробуй пізніше.';
  if (/provider is not enabled|unsupported provider/i.test(message)) return 'Цей спосіб входу ще не увімкнено в Supabase.';
  if (/weak|password should/i.test(message)) return 'Пароль занадто простий. Додай цифри й літери.';
  if (/invalid login credentials/i.test(message)) return 'Неправильна пошта або пароль. Перевір дані.';
  if (/email not confirmed/i.test(message)) return 'Підтверди електронну пошту за посиланням у листі.';
  if (/network|fetch/i.test(message)) return 'Немає з’єднання з сервером. Перевір інтернет.';
  return message;
}
