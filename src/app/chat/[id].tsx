import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AudioModule, RecordingPresets, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, Dimensions, Image, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon } from '../../components/arcade/pixel';
import { ReportSheet, type ReportTarget } from '../../components/arcade/report-sheet';
import { accentFor, C, F } from '../../components/arcade/theme';
import { Avatar, Empty, Girder, IconButton, PixelButton, T } from '../../components/arcade/ui';
import { friendlyError } from '../../lib/friends';
import {
  deleteMessage as deleteMessageApi, getMyId, isInConversation, loadConversation, loadPartner,
  markConversationRead, mediaUrl, messagePreview, sendMessage, setReaction, subscribeToMessages, uploadMedia,
  type ChatMessage, type ChatPartner,
} from '../../lib/messages';
import { blockStateFor, blockUser, loadBlocksSafe, type BlockState } from '../../lib/safety';

// Ідентифікатори тем збережені з попередньої версії, щоб вибір користувачів не губився.
type ChatTheme = 'default' | 'lavender' | 'ocean' | 'sunset' | 'forest';

const THEMES: { id: ChatTheme; label: string; background: string; mine: string; theirs: string }[] = [
  { id: 'default', label: 'Аркада', background: C.bg, mine: C.yellow, theirs: C.cyan },
  { id: 'lavender', label: 'Неон', background: '#120A26', mine: C.pink, theirs: C.cyan },
  { id: 'ocean', label: 'Океан', background: '#061428', mine: C.cyan, theirs: C.blueSoft },
  { id: 'sunset', label: 'Захід', background: '#1E0A14', mine: C.orange, theirs: C.pink },
  { id: 'forest', label: 'Ліс', background: '#06180F', mine: C.green, theirs: C.yellow },
];

// Голосові: до 2 хвилин, моно 64 кбіт/с (~0,5 МБ за хвилину) — щоб не забивати сховище.
const MAX_VOICE_MS = 2 * 60 * 1000;
const VOICE_PRESET = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 };

const formatDuration = (ms: number) => {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

function dayLabel(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (t === today) return 'СЬОГОДНІ';
  if (t === today - 86_400_000) return 'ВЧОРА';
  return d.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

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
  if (failed) return <View style={[styles.photo, styles.photoPlaceholder]}><PixelIcon name="image" color={C.dim} size={27} /></View>;
  if (!url) return <View style={[styles.photo, styles.photoPlaceholder]}><ActivityIndicator color={C.yellow} /></View>;
  return (
    <Pressable onPress={() => onOpen(url)} accessibilityRole="imagebutton" accessibilityLabel="Переглянути фотографію">
      <Image source={{ uri: url }} style={styles.photo} resizeMode="cover" />
    </Pressable>
  );
}

// «Хвиля» голосового: стовпчики різної висоти, стабільні для одного повідомлення.
function Waveform({ seed, color }: { seed: string; color: string }) {
  const bars = Array.from({ length: 14 }, (_, i) => 6 + ((seed.charCodeAt(i % seed.length) * (i + 3)) % 16));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 24 }}>
      {bars.map((h, i) => <View key={i} style={{ width: 3, height: h, backgroundColor: color }} />)}
    </View>
  );
}

// 08 ЧАТ: текстові, голосові повідомлення, фото й оформлення чату.
export default function ChatDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const themeKey = `@digital_campus_chat_theme_${id}`;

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
  const [blockState, setBlockState] = useState<BlockState>('none');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const recorder = useAudioRecorder(VOICE_PRESET);
  const recorderState = useAudioRecorderState(recorder);
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);
  const theme = THEMES.find(t => t.id === chatTheme) ?? THEMES[0];

  // Завантажуємо співрозмовника, історію та тему чату.
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        if (!id) throw new Error('Студента не знайдено');
        const [myId, other, history, savedTheme, blocks] = await Promise.all([
          getMyId(), loadPartner(id), loadConversation(id), AsyncStorage.getItem(themeKey).catch(() => null), loadBlocksSafe(),
        ]);
        if (!active) return;
        setMe(myId);
        setBlockState(blockStateFor(blocks, id));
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

  const canSend = loaded && !!partner && !!me && me !== id && blockState === 'none';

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
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 0.8, selectionLimit: 1 });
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
        const duration = Math.min(recorderState.durationMillis, MAX_VOICE_MS);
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

  // Досягли ліміту — зупиняємо й надсилаємо автоматично (один раз за запис).
  const autoStopped = useRef(false);
  useEffect(() => {
    if (!recorderState.isRecording) { autoStopped.current = false; return; }
    if (recorderState.durationMillis >= MAX_VOICE_MS && !autoStopped.current) {
      autoStopped.current = true;
      void toggleRecording();
    }
  }, [recorderState.isRecording, recorderState.durationMillis, toggleRecording]);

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
      {
        text: 'Видалити', style: 'destructive', onPress: () => {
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
        },
      },
    ]);
  }, [selectedMessage, replyTo]);

  const reportMessage = useCallback(() => {
    if (!selectedMessage || !partner) return;
    setReportTarget({ userId: partner.id, name: partner.name, messageId: selectedMessage.id, messageText: messagePreview(selectedMessage) });
    setSelectedMessage(null);
  }, [selectedMessage, partner]);

  const blockPartner = useCallback(() => {
    if (!partner) return;
    Alert.alert(`Заблокувати ${partner.name}?`, 'Ви не зможете писати одне одному, а дружба й запити в друзі видаляться. Людина не отримає сповіщення.', [
      { text: 'Скасувати', style: 'cancel' },
      {
        text: 'Заблокувати', style: 'destructive', onPress: () => {
          void (async () => {
            try { await blockUser(partner.id); setBlockState('blocked-by-me'); }
            catch (error) { Alert.alert('Не вдалося заблокувати', friendlyError(error)); }
          })();
        },
      },
    ]);
  }, [partner]);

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
      Alert.alert('Помилка', 'Не вдалося зберегти оформлення чату.');
    }
  }, [themeKey]);

  if (!loaded) {
    return <View style={styles.center}><ActivityIndicator color={C.yellow} size="large" /><T v="label">ЗАВАНТАЖЕННЯ ЧАТУ…</T></View>;
  }

  if (!partner) {
    return (
      <View style={[styles.center, { paddingHorizontal: 24 }]}>
        <Empty icon="close" title="ЧАТ НЕДОСТУПНИЙ" text={loadError || 'Студента не знайдено'}>
          <PixelButton title="НАЗАД" icon="back" variant="outline" onPress={() => router.back()} />
        </Empty>
      </View>
    );
  }

  const byId = new Map(messages.map(m => [m.id, m]));
  const isMine = (m: ChatMessage) => m.sender_id === me;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <IconButton icon="back" label="Назад" onPress={() => router.back()} />
        <Pressable style={styles.headerPerson} onPress={() => router.push({ pathname: '/student/[id]', params: { id: partner.id } })} accessibilityRole="button" accessibilityLabel={`Профіль ${partner.name}`}>
          <Avatar name={partner.name} url={partner.avatar_url} color={accentFor(partner.id)} size={42} />
          <View style={{ flex: 1 }}>
            <T v="h" numberOfLines={1} style={{ fontSize: 15 }}>{partner.name}</T>
            {!!partner.university && <T v="small" numberOfLines={1}>{partner.university}</T>}
          </View>
        </Pressable>
        {blockState === 'none' && <IconButton icon="block" label="Заблокувати" color={C.red} onPress={blockPartner} />}
        <IconButton icon="gear" label="Оформлення чату" color={C.cyan} onPress={() => setThemePickerOpen(true)} />
      </View>
      <Girder />

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {!!loadError && <T v="small" color={C.red} style={{ textAlign: 'center', marginBottom: 12 }}>{loadError}</T>}
        {messages.length === 0 && <Empty icon="chat" title="ПОЧНИ РОЗМОВУ" text="Напиши перше повідомлення — це +15 монет у завданнях дня." />}

        {messages.map((message, i) => {
          const mine = isMine(message);
          const quoted = message.reply_to ? byId.get(message.reply_to) : undefined;
          const showDay = i === 0 || dayLabel(messages[i - 1].created_at) !== dayLabel(message.created_at);
          const ink = mine ? C.black : C.text;
          return (
            <View key={message.id}>
              {showDay && (
                <View style={styles.dayRow}>
                  <View style={styles.dayLine} />
                  <T v="tiny">{dayLabel(message.created_at)}</T>
                  <View style={styles.dayLine} />
                </View>
              )}
              <Pressable
                onLongPress={() => setSelectedMessage(message)}
                delayLongPress={350}
                accessibilityHint="Утримуй, щоб відповісти, поставити реакцію або видалити"
                style={[
                  styles.bubble,
                  mine
                    ? { alignSelf: 'flex-end', backgroundColor: theme.mine, borderRightWidth: 5, borderBottomWidth: 5, borderColor: '#00000066' }
                    : { alignSelf: 'flex-start', backgroundColor: C.panelDeep, borderColor: theme.theirs, borderWidth: 3 },
                ]}
              >
                {message.reply_to ? (
                  <View style={[styles.quote, { borderLeftColor: mine ? C.black : theme.theirs }]}>
                    <Text style={[styles.quoteText, { color: ink }]} numberOfLines={2}>{quoted ? messagePreview(quoted) : 'Повідомлення видалено'}</Text>
                  </View>
                ) : null}
                {message.image_path ? <ChatImage path={message.image_path} onOpen={setPreviewImage} /> : null}
                {message.audio_path ? (
                  <Pressable onPress={() => void playVoice(message)} style={styles.voice} accessibilityRole="button" accessibilityLabel="Відтворити голосове повідомлення">
                    <View style={[styles.voicePlay, { backgroundColor: mine ? C.black : theme.theirs }]}>
                      <PixelIcon name={playingId === message.id && playerStatus.playing ? 'pause' : 'play'} color={mine ? theme.mine : C.black} size={14} />
                    </View>
                    <Waveform seed={message.id} color={ink} />
                    <Text style={[styles.duration, { color: ink }]}>{formatDuration(message.audio_duration ?? 0)}</Text>
                  </Pressable>
                ) : null}
                {message.body ? <Text style={[styles.body, { color: ink }]}>{message.body}</Text> : null}
                <Text style={[styles.time, { color: mine ? '#000000AA' : C.dim }]}>
                  {new Date(message.created_at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })}
                </Text>
                {message.reaction ? <View style={styles.reaction}><Text style={{ fontSize: 16 }}>{message.reaction}</Text></View> : null}
              </Pressable>
            </View>
          );
        })}
      </ScrollView>

      {recorderState.isRecording && (
        <View style={styles.banner}>
          <View style={{ width: 12, height: 12, backgroundColor: C.red }} />
          <T v="bold" style={{ flex: 1 }}>Запис · {formatDuration(recorderState.durationMillis)} / {formatDuration(MAX_VOICE_MS)}</T>
          {MAX_VOICE_MS - recorderState.durationMillis <= 10000
            ? <T v="small" color={C.red}>Ще {Math.max(0, Math.ceil((MAX_VOICE_MS - recorderState.durationMillis) / 1000))} с</T>
            : <T v="small">Натисни ■, щоб надіслати</T>}
        </View>
      )}
      {sending && (
        <View style={styles.banner}>
          <ActivityIndicator color={C.yellow} />
          <T v="small" style={{ flex: 1 }}>Надсилання…</T>
        </View>
      )}
      {replyTo && (
        <View style={styles.banner}>
          <PixelIcon name="reply" color={C.cyan} size={18} />
          <T v="small" color={C.text} numberOfLines={1} style={{ flex: 1 }}>Відповідь: {messagePreview(replyTo)}</T>
          <Pressable onPress={() => setReplyTo(null)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Скасувати відповідь">
            <PixelIcon name="close" color={C.muted} size={14} />
          </Pressable>
        </View>
      )}

      {blockState !== 'none' ? (
        <View style={[styles.blockedBar, { paddingBottom: Math.max(14, insets.bottom) }]}>
          <PixelIcon name="block" color={C.red} size={18} />
          <T v="small" color={C.text} style={{ flex: 1 }}>
            {blockState === 'blocked-by-me' ? 'Ти заблокувала цього студента. Розблокувати можна в його профілі.' : 'Ти не можеш писати в цей чат.'}
          </T>
        </View>
      ) : (
        <View style={[styles.composer, { paddingBottom: Math.max(12, insets.bottom) }]}>
          <IconButton icon="camera" label="Додати фотографію" color={C.cyan} onPress={() => void sendPhoto()} />
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Написати повідомлення…"
            placeholderTextColor={C.dim}
            multiline
            maxLength={2000}
            editable={!recorderState.isRecording}
            style={styles.input}
          />
          {draft.trim() ? (
            <Pressable onPress={() => void send()} disabled={!canSend || sending} style={[styles.send, (!canSend || sending) && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel="Надіслати повідомлення">
              <PixelIcon name="play" color={C.black} size={18} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => void toggleRecording()}
              disabled={!canSend || sending}
              style={[styles.send, recorderState.isRecording && { backgroundColor: C.red, borderColor: '#8A1020' }]}
              accessibilityRole="button"
              accessibilityLabel={recorderState.isRecording ? 'Завершити й надіслати запис' : 'Записати голосове повідомлення'}
            >
              <PixelIcon name={recorderState.isRecording ? 'stop' : 'mic'} color={C.black} size={18} />
            </Pressable>
          )}
        </View>
      )}

      <Modal visible={!!selectedMessage} transparent animationType="fade" onRequestClose={() => setSelectedMessage(null)}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSelectedMessage(null)} accessibilityLabel="Закрити" />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
            <T v="h" color={C.yellow} style={{ marginBottom: 16 }}>ДІЇ</T>
            <View style={styles.reactions}>
              {['❤️', '😂', '👍', '🔥', '😮'].map(emoji => (
                <Pressable key={emoji} onPress={() => void addReaction(emoji)} style={[styles.reactionButton, selectedMessage?.reaction === emoji && { borderColor: C.yellow }]} accessibilityRole="button" accessibilityLabel={`Реакція ${emoji}`}>
                  <Text style={{ fontSize: 24 }}>{emoji}</Text>
                </Pressable>
              ))}
            </View>
            {blockState === 'none' && <PixelButton small title="ВІДПОВІСТИ" icon="reply" variant="outline" onPress={startReply} style={{ marginTop: 8 }} />}
            {selectedMessage && !isMine(selectedMessage) && (
              <PixelButton small title="ПОСКАРЖИТИСЯ" icon="flag" variant="outline" color={C.orange} onPress={reportMessage} style={{ marginTop: 10 }} />
            )}
            {selectedMessage && isMine(selectedMessage) && (
              <PixelButton small title="ВИДАЛИТИ" icon="trash" variant="danger" onPress={deleteMessage} style={{ marginTop: 10 }} />
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={themePickerOpen} transparent animationType="slide" onRequestClose={() => setThemePickerOpen(false)}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setThemePickerOpen(false)} accessibilityLabel="Закрити вибір теми" />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 24 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <T v="h" color={C.yellow}>ОФОРМЛЕННЯ</T>
              <IconButton icon="close" label="Закрити" color={C.muted} size={40} onPress={() => setThemePickerOpen(false)} />
            </View>
            <T v="small" style={{ marginTop: 8, marginBottom: 18 }}>Обери фон і кольори повідомлень для цієї переписки</T>
            <View style={styles.themeGrid}>
              {THEMES.map(t => (
                <Pressable key={t.id} onPress={() => void changeTheme(t.id)} style={[styles.themeOption, { borderColor: chatTheme === t.id ? C.yellow : C.blue }]} accessibilityRole="button" accessibilityState={{ selected: chatTheme === t.id }} accessibilityLabel={`Тема ${t.label}`}>
                  <View style={[styles.swatch, { backgroundColor: t.background }]}>
                    <View style={{ width: '70%', height: 14, borderWidth: 2, borderColor: t.theirs }} />
                    <View style={{ width: '60%', height: 14, backgroundColor: t.mine, alignSelf: 'flex-end' }} />
                  </View>
                  <T v="tiny" color={C.text} style={{ marginTop: 8 }}>{t.label.toUpperCase()}</T>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={!!previewImage} transparent animationType="fade" onRequestClose={() => setPreviewImage(null)}>
        <View style={styles.imageOverlay}>
          <View style={[styles.previewClose, { top: insets.top + 16 }]}>
            <IconButton icon="close" label="Закрити фото" color={C.white} onPress={() => setPreviewImage(null)} />
          </View>
          {previewImage ? <Image source={{ uri: previewImage }} style={{ width: '100%', height: '80%' }} resizeMode="contain" /> : null}
        </View>
      </Modal>
      <ReportSheet target={reportTarget} onClose={() => setReportTarget(null)} onBlock={blockState === 'none' ? blockPartner : undefined} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 12, backgroundColor: C.bg },
  headerPerson: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  messages: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 24, flexGrow: 1 },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginVertical: 14 },
  dayLine: { width: 40, height: 3, backgroundColor: C.blue },
  bubble: { maxWidth: '84%', paddingHorizontal: 12, paddingVertical: 10, marginBottom: 14, borderRadius: 3 },
  body: { fontFamily: F.body, fontSize: 14, lineHeight: 19 },
  time: { fontFamily: F.bodyBold, fontSize: 10, marginTop: 6, textAlign: 'right' },
  quote: { borderLeftWidth: 3, paddingLeft: 8, marginBottom: 8 },
  quoteText: { fontFamily: F.body, fontSize: 12, opacity: 0.85 },
  photo: { width: Math.min(Dimensions.get('window').width * 0.6, 260), height: 200, marginBottom: 4 },
  photoPlaceholder: { backgroundColor: '#FFFFFF14', alignItems: 'center', justifyContent: 'center' },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 200, minHeight: 44 },
  voicePlay: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  duration: { fontFamily: F.bodyBold, fontSize: 12 },
  reaction: { position: 'absolute', bottom: -12, left: -6, backgroundColor: C.panel, borderWidth: 2, borderColor: C.blue, paddingHorizontal: 3 },
  blockedBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 14, backgroundColor: C.panel, borderTopWidth: 3, borderTopColor: C.red },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.panel, borderTopWidth: 2, borderTopColor: C.blue },
  composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 12, paddingTop: 12, backgroundColor: C.bg, borderTopWidth: 3, borderTopColor: C.blue },
  input: {
    flex: 1, minHeight: 44, maxHeight: 120, borderWidth: 3, borderColor: C.blue, backgroundColor: C.panelDeep,
    color: C.text, fontFamily: F.body, fontSize: 14, paddingHorizontal: 12, paddingVertical: 10,
  },
  send: { width: 50, height: 46, backgroundColor: C.yellow, alignItems: 'center', justifyContent: 'center', borderRightWidth: 4, borderBottomWidth: 5, borderColor: '#9C7F00' },
  overlay: { flex: 1, backgroundColor: '#000000AA', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.panel, borderTopWidth: 3, borderColor: C.blue, padding: 20 },
  reactions: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  reactionButton: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: C.blue },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  themeOption: { width: '30%', flexGrow: 1, borderWidth: 3, padding: 6, alignItems: 'center' },
  swatch: { width: '100%', height: 70, padding: 8, justifyContent: 'space-between' },
  imageOverlay: { flex: 1, backgroundColor: '#000000F0', justifyContent: 'center', alignItems: 'center' },
  previewClose: { position: 'absolute', right: 20, zIndex: 2 },
});
