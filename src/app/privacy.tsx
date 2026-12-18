import { router } from 'expo-router';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon } from '../components/arcade/pixel';
import { C } from '../components/arcade/theme';
import { Panel, PixelButton, ScreenHeader, T } from '../components/arcade/ui';

// Пошта для запитів щодо даних. Впиши свою (або пошту проєкту), щоб вона з'явилася в політиці.
const CONTACT_EMAIL = '';
const UPDATED = '14 грудня 2026';

const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: 'ЯКІ ДАНІ МИ ЗБИРАЄМО',
    items: [
      'Пошта й пароль — для входу. Пароль зберігається лише в зашифрованому вигляді.',
      'Профіль: ім’я, навчальний заклад, спеціальність, курс, інтереси й аватар (якщо ти його додаси).',
      'Повідомлення, фото й голосові, які ти надсилаєш у чатах.',
      'Друзі та запити в друзі, блокування і скарги.',
      'Ігрові дані: монети, рівень, серія днів, виконані завдання, обраний герой.',
      'Улюблені місця й тема чату зберігаються лише на твоєму телефоні.',
    ],
  },
  {
    title: 'НАВІЩО',
    items: [
      'Щоб ти могла увійти, знаходити студентів, дружити й листуватися.',
      'Щоб нараховувати монети й показувати прогрес у грі.',
      'Щоб розглядати скарги й захищати користувачів від спаму та образ.',
      'Ми не продаємо дані, не показуємо рекламу й не використовуємо аналітику.',
    ],
  },
  {
    title: 'ХТО БАЧИТЬ ТВОЇ ДАНІ',
    items: [
      'Інші студенти бачать твій профіль: ім’я, заклад, спеціальність, курс, інтереси й аватар.',
      'Повідомлення бачите лише ти й твій співрозмовник.',
      'Скарги бачить лише адміністратор застосунку. Людина, на яку поскаржилися, не дізнається, хто це зробив.',
    ],
  },
  {
    title: 'СТОРОННІ СЕРВІСИ',
    items: [
      'Supabase — зберігає акаунти, профілі, повідомлення й файли.',
      'Google Maps — показує карту; Google отримує адресу місця, яке ти відкриваєш.',
      'Photon (OpenStreetMap) — шукає заклади Львова; сервіс отримує текст пошуку.',
      'Застосунок не просить доступу до твого місцезнаходження.',
    ],
  },
  {
    title: 'ДОЗВОЛИ НА ТЕЛЕФОНІ',
    items: [
      'Фото — щоб поставити аватар або надіслати фото в чат.',
      'Мікрофон — лише коли ти записуєш голосове повідомлення.',
    ],
  },
  {
    title: 'ТВОЇ ПРАВА',
    items: [
      'Змінити профіль можна будь-коли на вкладці «Профіль».',
      'Заблокувати студента або поскаржитися можна в його профілі чи в чаті.',
      'Видалити акаунт: Профіль → «Видалити акаунт». Профіль, повідомлення, файли, друзі й ігрові дані видаляються одразу й назавжди.',
    ],
  },
];

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28 }]}>
      <ScreenHeader back title="ТВОЇ ДАНІ" subtitle={`Політика конфіденційності Digital Campus · оновлено ${UPDATED}`} />
      <T v="body" color={C.muted} style={{ marginBottom: 18 }}>
        Тут коротко й чесно про те, які дані збирає Digital Campus, навіщо й як ними керувати.
      </T>
      {SECTIONS.map(section => (
        <Panel key={section.title} style={{ marginBottom: 14 }} inner={{ gap: 10 }}>
          <T v="label" color={C.yellow}>{section.title}</T>
          {section.items.map(item => (
            <View key={item} style={styles.row}>
              <View style={styles.dot} />
              <T v="small" color={C.text} style={{ flex: 1 }}>{item}</T>
            </View>
          ))}
        </Panel>
      ))}
      {CONTACT_EMAIL ? (
        <Panel color={C.cyan} inner={{ gap: 10 }} onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAIL}`)} accessibilityLabel={`Написати на ${CONTACT_EMAIL}`}>
          <View style={styles.row}>
            <PixelIcon name="chat" color={C.cyan} size={18} />
            <T v="label" color={C.cyan}>ПИТАННЯ ЩОДО ДАНИХ</T>
          </View>
          <T v="small" color={C.text}>{CONTACT_EMAIL}</T>
        </Panel>
      ) : null}
      <PixelButton title="ВИДАЛИТИ АКАУНТ" icon="trash" variant="outline" color={C.red} style={{ marginTop: 18 }} onPress={() => router.push('/delete-account')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 6, height: 6, backgroundColor: C.cyan, marginTop: 7 },
});
