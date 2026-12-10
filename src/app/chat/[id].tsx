import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AudioModule, RecordingPresets,
  useAudioPlayer, useAudioPlayerStatus,
  useAudioRecorder, useAudioRecorderState,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text, TextInput,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { friendlyError } from '../../lib/friends';
import {
  deleteMessage as deleteMessageApi, getMyId, isInConversation, loadConversation, loadPartner,
  markConversationRead, mediaUrl, messagePreview, sendMessage, setReaction, subscribeToMessages, uploadMedia,
  type ChatMessage, type ChatPartner,
} from '../../lib/messages';

type ChatTheme = 'default' | 'lavender' | 'ocean' | 'sunset' | 'forest';

const THEMES: { id: ChatTheme; label: string; background: string; bubble: string; icon: string }[] = [
  { id: 'default', label: 'Класична', background: '#101827', bubble: '#8265F5', icon: '💜' },
  { id: 'lavender', label: 'Лаванда', background: '#30264B', bubble: '#9C78EA', icon: '🪻' },
  { id: 'ocean', label: 'Океан', background: '#102F45', bubble: '#238CC8', icon: '🌊' },
  { id: 'sunset', label: 'Захід сонця', background: '#49304A', bubble: '#DB7790', icon: '🌅' },
  { id: 'forest', label: 'Ліс', background: '#193B33', bubble: '#3C9C79', icon: '🌿' },
];

const formatDuration = (ms: number) => {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

// Додає або оновлює повідомлення, зберігаючи порядок за часом.
function upsert(list: ChatMessage[], message: ChatMessage) {
  const index = list.findIndex(m => m.id === message.id);
  if (index >= 0) {
    const next = [...list];
    next[index] = message;
    return next;
  }
  return [...list, message].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

// Фото з приватного сховища: спершу отримуємо тимчасове посилання.
function ChatImage({ path, onOpen }: { path: string; onOpen: (url: string) => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    mediaUrl(path).then(u => { if (active) setUrl(u); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [path]);
  if (failed) return <View style={[styles.photoMessage, styles.photoPlaceholder]}><Ionicons name="image-outline" size={30} color="#9693A8" /></View>;
  if (!url) return <View style={[styles.photoMessage, styles.photoPlaceholder]}><ActivityIndicator color="#8265F5" /></View>;
  return (
    <Pressable onPress={() => onOpen(url)} accessibilityLabel="Переглянути фотографію">
      <Image source={{ uri: url }} style={styles.photoMessage} resizeMode="cover" />
    </Pressable>
  );
}

export default function ChatDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const themeKey = `@digital_campus_chat_theme_${id}`;
  const dark = useColorScheme() === 'dark';
  const bg = dark ? '#101827' : '#F5F7FC';
  const surface = dark ? '#1D2A40' : '#FFFFFF';
  const fg = dark ? '#FFFFFF' : '#252047';
  const muted = dark ? '#C8D3E5' : '#686184';

  const [me, setMe] = useState<string | null>(null);
  const [partner, setPartner] = useState<ChatPartner | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [sending, setSending] = useState(false);
  const [chatTheme, setChatTheme] = useState<ChatTheme>('default');
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<ChatMessage | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);
  const chosenTheme = THEMES.find(t => t.id === chatTheme) ?? THEMES[0];
  const chatBackground = chatTheme === 'default' ? bg : chosenTheme.background;
  const outgoingColor = chosenTheme.bubble;

  // Завантажуємо співрозмовника, історію та тему чату.
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (!id) throw new Error('Студента не знайдено');
        const [myId, other, history, savedTheme] = await Promise.all([
          getMyId(), loadPartner(id), loadConversation(id), AsyncStorage.getItem(themeKey).catch(() => null),
        ]);
        if (!active) return;
        setMe(myId);
        setPartner(other);
        setMessages(history);
        // Відкрили чат — усі повідомлення від співрозмовника тепер прочитані.
        markConversationRead(id).catch(() => {});
        if (THEMES.some(t => t.id === savedTheme)) setChatTheme(savedTheme as ChatTheme);
      } catch (error) {
        if (active) setLoadError(friendlyError(error));
      } finally {
        if (active) setLoaded(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [id, themeKey]);

  // Живі оновлення від співрозмовника: нові повідомлення, реакції, видалення.
  useEffect(() => {
    if (!me || !id) return;
    return subscribeToMessages(change => {
      if (change.type === 'delete') {
        setMessages(list => list.filter(m => m.id !== change.id));
      } else if (isInConversation(change.message, me, id)) {
        setMessages(list => upsert(list, change.message));
        // Чат відкритий — нове повідомлення одразу вважаємо прочитаним.
        if (change.type === 'insert' && change.message.sender_id === id) {
          markConversationRead(id).catch(() => {});
        }
      }
    });
  }, [me, id]);

  const canSend = loaded && !!partner && !!me && me !== id;

  const post = useCallback(async (create: () => Promise<ChatMessage>) => {
    if (!canSend || sending) return false;
    setSending(true);
    try {
      const saved = await create();
      setMessages(list => upsert(list, saved));
      return true;
    } catch (error) {
      Alert.alert('Не вдалося надіслати', friendlyError(error));
      return false;
    } finally {
      setSending(false);
    }
  }, [canSend, sending]);

  const send = useCallback(async () => {
    const text = draft.trim();
    if (!text || !id) return;
    const ok = await post(() => sendMessage(id, { body: text, replyTo: replyTo?.id ?? null }));
    if (ok) { setDraft(''); setReplyTo(null); }
  }, [draft, id, post, replyTo]);

  const sendPhoto = useCallback(async () => {
    if (!canSend || sending || !id || recorderState.isRecording) return;
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Доступ до фото', 'Дозволь доступ до фотографій у налаштуваннях телефону.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsEditing: false, quality: 0.8, selectionLimit: 1,
      });
      if (result.canceled || !result.assets[0]?.uri) return;
      const asset = result.assets[0];
      const png = asset.mimeType === 'image/png';
      const reply = replyTo?.id ?? null;
      const ok = await post(async () => {
        const path = await uploadMedia(id, asset.uri, png ? 'png' : 'jpg', png ? 'image/png' : 'image/jpeg');
        return sendMessage(id, { imagePath: path, replyTo: reply });
      });
      if (ok) setReplyTo(null);
    } catch (error) {
      Alert.alert('Помилка', friendlyError(error));
    }
  }, [canSend, sending, id, post, recorderState.isRecording, replyTo]);

  const toggleRecording = useCallback(async () => {
    if (!canSend || sending || !id) return;
    if (recorderState.isRecording) {
      try {
        const duration = recorderState.durationMillis;
        await recorder.stop();
        const uri = recorder.uri;
        if (!uri) throw new Error('Файл запису не знайдено');
        const reply = replyTo?.id ?? null;
        const ok = await post(async () => {
          const path = await uploadMedia(id, uri, 'm4a', 'audio/mp4');
          return sendMessage(id, { audioPath: path, audioDuration: duration, replyTo: reply });
        });
        if (ok) setReplyTo(null);
      } catch {
        Alert.alert('Помилка', 'Не вдалося надіслати голосове повідомлення.');
      }
      return;
    }
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Доступ до мікрофона', 'Дозволь доступ до мікрофона в налаштуваннях телефону.');
        return;
      }
      await AudioModule.setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch {
      Alert.alert('Помилка', 'Не вдалося почати запис. Перевір дозвіл на мікрофон.');
    }
  }, [canSend, sending, id, recorder, recorderState.durationMillis, recorderState.isRecording, post, replyTo]);

  const playVoice = useCallback(async (message: ChatMessage) => {
    if (!message.audio_path || recorderState.isRecording) return;
    try {
      if (playingId === message.id && playerStatus.playing) {
        player.pause();
        return;
      }
      if (playingId === message.id) {
        if (playerStatus.didJustFinish) await player.seekTo(0);
        player.play();
        return;
      }
      player.pause();
      const url = await mediaUrl(message.audio_path);
      await AudioModule.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      player.replace({ uri: url });
      setPlayingId(message.id);
      player.play();
    } catch {
      Alert.alert('Помилка', 'Не вдалося відтворити голосове повідомлення.');
    }
  }, [player, playerStatus.playing, playerStatus.didJustFinish, playingId, recorderState.isRecording]);

  const addReaction = useCallback(async (emoji: string) => {
    if (!selectedMessage) return;
    const target = selectedMessage;
    setSelectedMessage(null);
    try {
      const updated = await setReaction(target.id, target.reaction === emoji ? null : emoji);
      setMessages(list => upsert(list, updated));
    } catch (error) {
      Alert.alert('Помилка', friendlyError(error));
    }
  }, [selectedMessage]);

  const deleteMessage = useCallback(() => {
    if (!selectedMessage) return;
    const target = selectedMessage;
    Alert.alert('Видалити повідомлення?', 'Повідомлення зникне для вас обох.', [
      { text: 'Скасувати', style: 'cancel' },
      { text: 'Видалити', style: 'destructive', onPress: () => {
        void (async () => {
          try {
            await deleteMessageApi(target);
            setMessages(list => list.filter(m => m.id !== target.id));
            setSelectedMessage(null);
            if (replyTo?.id === target.id) setReplyTo(null);
          } catch (error) {
            Alert.alert('Помилка', friendlyError(error));
          }
        })();
      } },
    ]);
  }, [selectedMessage, replyTo]);

  const startReply = useCallback(() => {
    if (!selectedMessage) return;
    setReplyTo(selectedMessage);
    setSelectedMessage(null);
  }, [selectedMessage]);

  const changeTheme = useCallback(async (value: ChatTheme) => {
    try {
      await AsyncStorage.setItem(themeKey, value);
      setChatTheme(value);
      setThemePickerOpen(false);
    } catch {
      Alert.alert('Помилка', 'Не вдалося зберегти фон чату.');
    }
  }, [themeKey]);

  if (!loaded) return (
    <View style={[styles.center, { backgroundColor: bg }]}>
      <ActivityIndicator color="#8265F5" size="large" />
      <Text style={{ color: fg }}>Завантаження чату...</Text>
    </View>
  );

  if (!partner) return (
    <View style={[styles.center, { backgroundColor: bg }]}>
      <Text style={{ color: fg, textAlign: 'center', paddingHorizontal: 30 }}>{loadError || 'Студента не знайдено'}</Text>
      <Pressable onPress={() => router.back()}><Text style={{ color: '#8265F5' }}>Назад</Text></Pressable>
    </View>
  );

  const onBackground = chatTheme === 'default' ? muted : '#FFFFFF';
  const byId = new Map(messages.map(m => [m.id, m]));
  const isMine = (m: ChatMessage) => m.sender_id === me;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: chatBackground }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
      <View style={[styles.header, { backgroundColor: surface, paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel="Назад"><Ionicons name="arrow-back" size={24} color={fg} /></Pressable>
        <View style={styles.avatar}>
          {partner.avatar_url
            ? <Image source={{ uri: partner.avatar_url }} style={styles.avatarImage} />
            : <Text style={styles.avatarLetter}>{partner.name.charAt(0).toUpperCase()}</Text>}
        </View>
        <Pressable style={{ flex: 1 }} onPress={() => router.push({ pathname: '/student/[id]', params: { id: partner.id } })}>
          <Text style={[styles.name, { color: fg }]} numberOfLines={1}>{partner.name}</Text>
          <Text style={[styles.sub, { color: muted }]} numberOfLines={1}>{partner.university}</Text>
        </Pressable>
        <Pressable onPress={() => setThemePickerOpen(true)} hitSlop={12} style={styles.themeButton} accessibilityLabel="Змінити тему чату">
          <Ionicons name="color-palette" size={23} color="#FFFFFF" />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {!!loadError && <Text style={[styles.notice, { color: '#ED5571' }]}>{loadError}</Text>}
        {messages.length === 0 && <Text style={[styles.empty, { color: onBackground }]}>Напиши перше повідомлення 👋</Text>}

        {messages.map(message => {
          const mine = isMine(message);
          const quoted = message.reply_to ? byId.get(message.reply_to) : undefined;
          return (
            <Pressable key={message.id} onLongPress={() => setSelectedMessage(message)} delayLongPress={350} style={[styles.bubble, mine ? { backgroundColor: outgoingColor, alignSelf: 'flex-end', borderBottomRightRadius: 5 } : { backgroundColor: surface, alignSelf: 'flex-start', borderBottomLeftRadius: 5 }]}>
              {message.reply_to ? (
                <View style={styles.quotedMessage}>
                  <Text style={{ color: mine ? '#FFFFFF' : fg, fontSize: 12 }} numberOfLines={2}>↪ {quoted ? messagePreview(quoted) : 'Повідомлення видалено'}</Text>
                </View>
              ) : null}
              {message.image_path ? <ChatImage path={message.image_path} onOpen={setPreviewImage} /> : null}
              {message.audio_path ? (
                <Pressable onPress={() => void playVoice(message)} style={styles.voiceRow} accessibilityLabel="Відтворити голосове повідомлення">
                  <Ionicons name={playingId === message.id && playerStatus.playing ? 'pause-circle' : 'play-circle'} size={35} color={mine ? '#FFFFFF' : '#8265F5'} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: mine ? '#FFFFFF' : fg, fontWeight: '700' }}>Голосове повідомлення</Text>
                    <Text style={{ color: mine ? '#EEE6FF' : muted, fontSize: 12 }}>{formatDuration(message.audio_duration ?? 0)}</Text>
                  </View>
                </Pressable>
              ) : null}
              {message.body ? <Text style={{ color: mine ? '#FFFFFF' : fg, fontSize: 15, lineHeight: 21 }}>{message.body}</Text> : null}
              <Text style={{ color: mine ? '#F4EFFF' : muted, fontSize: 10, marginTop: 5, textAlign: 'right' }}>
                {new Date(message.created_at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}
              </Text>
              {message.reaction ? <Text style={styles.reactionChip}>{message.reaction}</Text> : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {recorderState.isRecording && (
        <View style={[styles.recordingBanner, { backgroundColor: surface }]}>
          <Ionicons name="radio-button-on" size={19} color="#ED5571" />
          <Text style={{ color: fg, flex: 1 }}>Запис триває · {formatDuration(recorderState.durationMillis)}</Text>
          <Text style={{ color: muted, fontSize: 12 }}>Натисни мікрофон для надсилання</Text>
        </View>
      )}

      {sending && (
        <View style={[styles.recordingBanner, { backgroundColor: surface }]}>
          <ActivityIndicator color="#8265F5" />
          <Text style={{ color: muted, flex: 1 }}>Надсилання...</Text>
        </View>
      )}

      {replyTo && (
        <View style={[styles.replyBanner, { backgroundColor: surface }]}>
          <Ionicons name="return-up-back" size={20} color="#8265F5" />
          <Text style={{ flex: 1, color: fg }} numberOfLines={1}>Відповідь: {messagePreview(replyTo)}</Text>
          <Pressable onPress={() => setReplyTo(null)} accessibilityLabel="Скасувати відповідь"><Ionicons name="close" size={22} color={muted} /></Pressable>
        </View>
      )}

      <View style={[styles.composer, { backgroundColor: surface, paddingBottom: Math.max(12, insets.bottom) }]}>
        <Pressable onPress={() => void sendPhoto()} disabled={!canSend || sending || recorderState.isRecording} style={styles.photoButton} accessibilityLabel="Додати фотографію">
          <Ionicons name="image-outline" size={25} color="#8265F5" />
        </Pressable>
        <TextInput value={draft} onChangeText={setDraft} placeholder="Написати повідомлення..." placeholderTextColor="#9693A8" multiline style={[styles.input, { color: fg, backgroundColor: bg }]} maxLength={2000} editable={!recorderState.isRecording} />
        {draft.trim() ? (
          <Pressable onPress={() => void send()} disabled={!canSend || sending || recorderState.isRecording} style={[styles.send, (!canSend || sending) && { opacity: 0.5 }]} accessibilityLabel="Надіслати повідомлення">
            <Ionicons name="send" size={20} color="#FFFFFF" />
          </Pressable>
        ) : (
          <Pressable onPress={() => void toggleRecording()} disabled={!canSend || sending} style={[styles.send, recorderState.isRecording && styles.recordingButton]} accessibilityLabel={recorderState.isRecording ? 'Завершити й надіслати запис' : 'Записати голосове повідомлення'}>
            <Ionicons name={recorderState.isRecording ? 'stop' : 'mic'} size={22} color="#FFFFFF" />
          </Pressable>
        )}
      </View>

      <Modal visible={!!selectedMessage} transparent animationType="fade" onRequestClose={() => setSelectedMessage(null)}>
        <View style={styles.actionOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedMessage(null)} />
          <View style={[styles.actionPanel, { backgroundColor: surface }]}>
            <Text style={[styles.modalTitle, { color: fg, marginBottom: 15 }]}>Дії з повідомленням</Text>
            <View style={styles.reactionsRow}>
              {['❤️', '😂', '👍', '🔥', '😮'].map(emoji => (
                <Pressable key={emoji} onPress={() => void addReaction(emoji)} style={styles.reactionButton}><Text style={{ fontSize: 26 }}>{emoji}</Text></Pressable>
              ))}
            </View>
            <Pressable style={styles.actionRow} onPress={startReply}><Ionicons name="return-up-back" size={22} color="#8265F5" /><Text style={{ color: fg, fontSize: 16 }}>Відповісти</Text></Pressable>
            {selectedMessage && isMine(selectedMessage) && (
              <Pressable style={styles.actionRow} onPress={deleteMessage}><Ionicons name="trash-outline" size={22} color="#ED5571" /><Text style={{ color: '#ED5571', fontSize: 16 }}>Видалити</Text></Pressable>
            )}
            <Pressable style={styles.actionRow} onPress={() => setSelectedMessage(null)}><Text style={{ color: muted, fontSize: 16 }}>Скасувати</Text></Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={themePickerOpen} transparent animationType="slide" onRequestClose={() => setThemePickerOpen(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setThemePickerOpen(false)} accessibilityLabel="Закрити вибір теми" />
          <View style={[styles.themePanel, { backgroundColor: surface }]}>
            <View style={styles.modalHeading}>
              <Text style={[styles.modalTitle, { color: fg }]}>Оформлення чату 🎨</Text>
              <Pressable onPress={() => setThemePickerOpen(false)} accessibilityLabel="Закрити"><Ionicons name="close" size={24} color={fg} /></Pressable>
            </View>
            <Text style={[styles.modalHint, { color: muted }]}>Вибери фон і колір повідомлень для цієї переписки</Text>
            <View style={styles.themeGrid}>
              {THEMES.map(theme => (
                <Pressable key={theme.id} onPress={() => void changeTheme(theme.id)} style={[styles.themeOption, { borderColor: chatTheme === theme.id ? '#8265F5' : 'transparent' }]}>
                  <View style={[styles.themeSwatch, { backgroundColor: theme.background }]}>
                    <View style={[styles.swatchBubble, { backgroundColor: theme.bubble }]} />
                    <Text style={styles.swatchEmoji}>{theme.icon}</Text>
                  </View>
                  <Text style={[styles.themeLabel, { color: fg }]}>{theme.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!previewImage} transparent animationType="fade" onRequestClose={() => setPreviewImage(null)}>
        <View style={styles.imageOverlay}>
          <Pressable style={styles.previewClose} onPress={() => setPreviewImage(null)} accessibilityLabel="Закрити фото"><Ionicons name="close" size={29} color="#FFFFFF" /></Pressable>
          {previewImage ? <Image source={{ uri: previewImage }} style={styles.fullImage} resizeMode="contain" /> : null}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 15 },
  header: { paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 45, height: 45, borderRadius: 15, backgroundColor: '#EEE9FF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarLetter: { fontSize: 20, fontWeight: '800', color: '#654AC6' },
  name: { fontSize: 16, fontWeight: '800' },
  sub: { fontSize: 11, marginTop: 3 },
  themeButton: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#8265F5', justifyContent: 'center', alignItems: 'center' },
  messages: { paddingHorizontal: 18, paddingTop: 20, paddingBottom: 25, flexGrow: 1 },
  notice: { fontSize: 11, textAlign: 'center', lineHeight: 17, marginBottom: 20 },
  empty: { fontSize: 15, textAlign: 'center', marginTop: 35 },
  bubble: { maxWidth: '85%', paddingHorizontal: 10, paddingVertical: 9, borderRadius: 18, marginBottom: 10 },
  photoMessage: { width: Math.min(Dimensions.get('window').width * 0.61, 260), height: 210, borderRadius: 12 },
  photoPlaceholder: { backgroundColor: '#00000022', alignItems: 'center', justifyContent: 'center' },
  voiceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 190, paddingVertical: 3 },
  recordingBanner: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 16, paddingVertical: 10 },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 14, paddingTop: 12 },
  photoButton: { width: 35, height: 45, justifyContent: 'center', alignItems: 'center' },
  input: { flex: 1, borderRadius: 20, paddingHorizontal: 15, paddingVertical: 12, fontSize: 14, maxHeight: 115, minHeight: 45 },
  send: { width: 45, height: 45, borderRadius: 16, backgroundColor: '#8265F5', alignItems: 'center', justifyContent: 'center' },
  recordingButton: { backgroundColor: '#ED5571' },
  replyBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10 },
  quotedMessage: { paddingLeft: 9, borderLeftWidth: 3, borderLeftColor: '#D7C8FF', marginBottom: 6 },
  reactionChip: { fontSize: 17, alignSelf: 'flex-end', marginTop: 4 },
  actionOverlay: { flex: 1, backgroundColor: '#00000099', justifyContent: 'flex-end' },
  actionPanel: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 40, borderTopLeftRadius: 25, borderTopRightRadius: 25 },
  reactionsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  reactionButton: { padding: 7 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  modalOverlay: { flex: 1, backgroundColor: '#00000099', justifyContent: 'flex-end' },
  themePanel: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 42, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  modalHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 21, fontWeight: '800' },
  modalHint: { fontSize: 13, marginTop: 8, marginBottom: 22 },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  themeOption: { width: '30%', padding: 5, borderWidth: 2, borderRadius: 17, alignItems: 'center' },
  themeSwatch: { width: '100%', height: 86, borderRadius: 12, padding: 10, justifyContent: 'space-between', alignItems: 'flex-end' },
  swatchBubble: { width: '70%', height: 23, borderRadius: 10 },
  swatchEmoji: { fontSize: 19, alignSelf: 'flex-start' },
  themeLabel: { fontSize: 11, fontWeight: '700', marginTop: 7, textAlign: 'center' },
  imageOverlay: { flex: 1, backgroundColor: '#08080B', justifyContent: 'center', alignItems: 'center' },
  previewClose: { position: 'absolute', top: 60, right: 24, zIndex: 2 },
  fullImage: { width: '100%', height: '80%' },
});