import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { ChatApi, MatchApi, MediaApi, PaymentsApi, resolveMediaUrl, SafetyApi } from '../api/client';
import { useAppSession } from '../app-context';
import { ChatMessage } from '../types';
import { ActionButton, AppShell, Card, ConfirmSheet, ReportSheet, TopBar } from '../ui/primitives';
import { decodeError, getPalette, haptic, inputStyle, maskedMatchLabel } from '../ui/tokens';

type MessageRetention = 'never' | 'after_read' | '1d' | '7d';

const QUICK_EMOJIS = ['😀', '😍', '🔥', '🥰', '😉', '🎉', '👋', '✨'];
const RETENTION_OPTIONS: { key: MessageRetention; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'never', label: 'Keep', icon: 'bookmark-outline' },
  { key: 'after_read', label: 'After read', icon: 'eye-off-outline' },
  { key: '1d', label: '1 day', icon: 'time-outline' },
  { key: '7d', label: '7 days', icon: 'calendar-outline' },
];

function buildAiSuggestions(counterpartyName: string, messages: ChatMessage[]): string[] {
  const name = counterpartyName || 'there';
  const lastText = [...messages].reverse().find((m) => Boolean(m.text?.trim()))?.text?.trim();
  if (!lastText) {
    return [
      `Hey ${name}, what kind of vibe are you in today?`,
      `I saw we have shared interests — want to swap top 3 favorites?`,
      `Coffee date, walk, or activity date this week?`,
    ];
  }
  return [
    `That sounds interesting — tell me more about "${lastText.slice(0, 36)}"...`,
    `I like that. What made you get into it?`,
    `If we planned a mini date around that, what would it look like?`,
  ];
}

export function ChatScreen() {
  const route = useRoute<any>();
  const routeMatchId = route.params?.matchId as string | undefined;
  const { isDark, session } = useAppSession();
  const palette = getPalette(isDark);
  const qc = useQueryClient();
  const scrollRef = useRef<ScrollView>(null);

  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(routeMatchId || null);
  const [messageText, setMessageText] = useState('');
  const [retentionMode, setRetentionMode] = useState<MessageRetention>('never');
  const [gifModalVisible, setGifModalVisible] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [blockConfirmVisible, setBlockConfirmVisible] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);

  const matchesQuery = useQuery({ queryKey: ['matches'], queryFn: MatchApi.list, refetchInterval: 5000 });
  const matches = useMemo(() => matchesQuery.data || [], [matchesQuery.data]);

  useEffect(() => { if (routeMatchId) setSelectedMatchId(routeMatchId); }, [routeMatchId]);

  useEffect(() => {
    if (matches.length === 0) { setSelectedMatchId(null); return; }
    if (selectedMatchId && matches.some((m) => m._id === selectedMatchId)) return;
    const preferred = matches.find((m) => m.canChatNow) || matches[0];
    setSelectedMatchId(preferred._id);
  }, [matches, selectedMatchId]);

  const selected = matches.find((m) => m._id === selectedMatchId) || null;

  useFocusEffect(useCallback(() => {
    void qc.invalidateQueries({ queryKey: ['matches'] });
    if (selectedMatchId) void qc.invalidateQueries({ queryKey: ['messages', selectedMatchId] });
  }, [qc, selectedMatchId]));

  const messagesQuery = useQuery({
    queryKey: ['messages', selectedMatchId],
    queryFn: () => ChatApi.listMessages(selectedMatchId as string),
    enabled: Boolean(selectedMatchId && selected?.canChatNow),
    refetchInterval: selected?.canChatNow ? 3500 : false,
  });

  const messages = useMemo(() => messagesQuery.data || [], [messagesQuery.data]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [messages.length]);

  const unlockMutation = useMutation({
    mutationFn: (method: 'credit') => MatchApi.unlock(selectedMatchId as string, method),
    onSuccess: async () => {
      haptic.success();
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['wallet'] });
    },
    onError: (e) => Alert.alert('Unlock', decodeError(e, 'Unlock failed')),
  });

  const paymentMutation = useMutation({
    mutationFn: () => PaymentsApi.createMatchUnlockLink({ matchId: selectedMatchId as string }),
    onSuccess: async (payment) => {
      if (!payment.paymentUrl) { Alert.alert('Payment', 'Unable to open payment link.'); return; }
      await Linking.openURL(payment.paymentUrl);
      Alert.alert('Payment opened', 'Complete payment and return. Status refreshes automatically.');
      await qc.invalidateQueries({ queryKey: ['matches'] });
    },
    onError: (e) => Alert.alert('Payment', decodeError(e, 'Unable to create payment link')),
  });

  const blockMutation = useMutation({
    mutationFn: () => MatchApi.block(selectedMatchId as string, 'blocked_from_chat_screen'),
    onSuccess: async () => {
      haptic.medium();
      setBlockConfirmVisible(false);
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
    },
    onError: (e) => Alert.alert('Block', decodeError(e, 'Block failed')),
  });

  const reportMutation = useMutation({
    mutationFn: (reason: string) => SafetyApi.report({
      targetUserId: selected?.counterparty.userId as string,
      matchId: selectedMatchId as string,
      source: 'chat',
      reasonCategory: reason as any,
      detail: 'Reported from chat.',
    }),
    onSuccess: () => { setReportVisible(false); Alert.alert('Reported', 'Sent for moderation review.'); },
    onError: (e) => Alert.alert('Report', decodeError(e, 'Report failed')),
  });

  const sendMutation = useMutation({
    mutationFn: () => ChatApi.sendMessage({ matchId: selectedMatchId as string, text: messageText.trim(), retentionMode }),
    onSuccess: async () => {
      haptic.light();
      setMessageText('');
      await qc.invalidateQueries({ queryKey: ['messages', selectedMatchId] });
    },
    onError: (e) => Alert.alert('Chat', decodeError(e, 'Failed to send message')),
  });

  const attachmentMutation = useMutation({
    mutationFn: async (kind: 'chat_image' | 'chat_video' | 'chat_audio') => {
      if (!selectedMatchId) throw new Error('Select a match first');
      if (kind === 'chat_image') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) throw new Error('Media permission required.');
        const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.9 });
        if (picked.canceled || !picked.assets.length) return null;
        const asset = picked.assets[0];
        const uploaded = await MediaApi.upload({ kind, matchId: selectedMatchId, file: { uri: asset.uri, name: asset.fileName || `img-${Date.now()}.jpg`, type: asset.mimeType || 'image/jpeg' } });
        return ChatApi.sendMessage({ matchId: selectedMatchId, attachmentAssetId: uploaded.assetId, retentionMode });
      }
      const picked = await DocumentPicker.getDocumentAsync({ type: kind === 'chat_video' ? 'video/*' : 'audio/*', copyToCacheDirectory: true, multiple: false });
      if (picked.canceled || !picked.assets.length) return null;
      const asset = picked.assets[0];
      const uploaded = await MediaApi.upload({ kind, matchId: selectedMatchId, file: { uri: asset.uri, name: asset.name || `${kind}-${Date.now()}`, type: asset.mimeType || (kind === 'chat_video' ? 'video/mp4' : 'audio/mpeg') } });
      return ChatApi.sendMessage({ matchId: selectedMatchId, attachmentAssetId: uploaded.assetId, retentionMode });
    },
    onSuccess: async () => {
      haptic.light();
      await qc.invalidateQueries({ queryKey: ['messages', selectedMatchId] });
    },
    onError: (e) => Alert.alert('Upload', decodeError(e, 'Unable to upload')),
  });

  const canSend = Boolean(messageText.trim()) && !sendMutation.isPending;
  const pendingAnySend = sendMutation.isPending || attachmentMutation.isPending;
  const aiSuggestions = useMemo(() => buildAiSuggestions(selected?.counterparty.displayName || '', messages), [messages, selected?.counterparty.displayName]);

  return (
    <AppShell isDark={isDark} noScroll>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
      >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 12 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
      <TopBar isDark={isDark} title="Chats" badge={`${matches.filter((m) => m.chatUnlocked).length} unlocked`} />

      {/* Thread rail */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.threadRail}>
        {matches.map((match) => {
          const isSelected = selectedMatchId === match._id;
          const photo = resolveMediaUrl(match.counterparty.photoUrl || '');
          return (
            <Pressable key={match._id} onPress={() => { haptic.selection(); setSelectedMatchId(match._id); }} style={styles.threadPill}>
              <View style={[styles.threadAvatarWrap, { borderColor: isSelected ? palette.accent2 : palette.line, backgroundColor: isSelected ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}>
                {photo ? <Image source={{ uri: photo }} style={styles.threadAvatar} /> : (
                  <View style={[styles.threadAvatar, styles.threadAvatarFallback]}>
                    <Text style={styles.threadAvatarFallbackText}>{match.counterparty.displayName?.slice(0, 1) || 'Z'}</Text>
                  </View>
                )}
                <View style={[styles.threadStatusDot, { backgroundColor: match.chatUnlocked ? '#3BA37B' : '#879C44' }]} />
              </View>
              <Text style={[styles.threadName, { color: isSelected ? palette.accent2 : palette.text }]} numberOfLines={1}>
                {match.counterparty.displayName || maskedMatchLabel(match)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* No match selected */}
      {!selected ? (
        <Card isDark={isDark} soft>
          <Text style={[styles.meta, { color: palette.muted, textAlign: 'center', paddingVertical: 16 }]}>Select a match above to start chatting.</Text>
        </Card>
      ) : !selected.canChatNow ? (
        /* Locked state */
        <Card isDark={isDark} soft>
          <View style={styles.lockedHeader}>
            <Ionicons name="lock-closed" size={28} color={palette.warning} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.text }]}>Chat locked</Text>
              <Text style={[styles.meta, { color: palette.muted }]}>Either person can unlock for ₹20 or 1 credit.</Text>
            </View>
          </View>
          <View style={styles.row}>
            <ActionButton isDark={isDark} label="Pay ₹20" onPress={() => paymentMutation.mutate()} compact icon="card-outline" />
            <ActionButton isDark={isDark} variant="secondary" label="1 credit" onPress={() => unlockMutation.mutate('credit')} compact icon="star-outline" />
          </View>
          <ActionButton isDark={isDark} variant="ghost" label="Refresh status" onPress={() => qc.invalidateQueries({ queryKey: ['matches'] })} icon="refresh-outline" />
          <View style={styles.row}>
            <ActionButton isDark={isDark} variant="ghost" label="Report" onPress={() => setReportVisible(true)} compact />
            <ActionButton isDark={isDark} variant="danger" label="Block" onPress={() => setBlockConfirmVisible(true)} compact />
          </View>
        </Card>
      ) : (
        /* Active chat */
        <Card isDark={isDark}>
          {/* Chat header */}
          <View style={styles.chatHeader}>
            <View style={styles.chatAvatarWrap}>
              {resolveMediaUrl(selected.counterparty.photoUrl || '') ? (
                <Image source={{ uri: resolveMediaUrl(selected.counterparty.photoUrl || '') }} style={styles.chatAvatar} />
              ) : (
                <View style={[styles.chatAvatar, styles.threadAvatarFallback]}>
                  <Text style={styles.threadAvatarFallbackText}>{selected.counterparty.displayName?.slice(0, 1) || 'Z'}</Text>
                </View>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.text }]}>{selected.counterparty.displayName}</Text>
              <Text style={[styles.meta, { color: selected.chatUnlocked ? palette.success : palette.muted }]}>
                {selected.chatUnlocked ? 'Unlocked' : `${selected.freeMessagesRemaining} free messages left`}
              </Text>
            </View>
            <Pressable onPress={() => setMenuVisible(true)} hitSlop={12} style={[styles.menuBtn, { backgroundColor: isDark ? '#172A21' : '#EEF5EA' }]}>
              <Ionicons name="ellipsis-vertical" size={18} color={palette.text} />
            </Pressable>
          </View>

          {/* Retention mode */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.retentionRow}>
            {RETENTION_OPTIONS.map((opt) => (
              <Pressable
                key={opt.key}
                onPress={() => { haptic.selection(); setRetentionMode(opt.key); }}
                style={[styles.retentionPill, { borderColor: retentionMode === opt.key ? palette.accent2 : palette.line, backgroundColor: retentionMode === opt.key ? (isDark ? '#203A2E' : '#EEF5EA') : palette.surface }]}
              >
                <Ionicons name={opt.icon} size={12} color={retentionMode === opt.key ? palette.accent2 : palette.muted} />
                <Text style={{ color: retentionMode === opt.key ? palette.accent2 : palette.text, fontSize: 12, fontWeight: '700' }}>{opt.label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Opening move suggestion */}
          {selected.counterparty.openingMove && messages.length === 0 ? (
            <Pressable
              onPress={() => setMessageText(selected.counterparty.openingMove || '')}
              style={[styles.openerBox, { backgroundColor: isDark ? '#173127' : '#EEF5EA' }]}
            >
              <Ionicons name="sparkles-outline" size={14} color={palette.accent2} />
              <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700', flex: 1 }}>{selected.counterparty.openingMove}</Text>
              <Text style={{ color: palette.accent2, fontSize: 12, fontWeight: '800' }}>Use</Text>
            </Pressable>
          ) : null}

          {/* Quick replies */}
          {aiSuggestions.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickReplyRow}>
              {aiSuggestions.slice(0, 3).map((s) => (
                <Pressable key={s} onPress={() => { haptic.selection(); setMessageText(s); }} style={[styles.quickReplyPill, { borderColor: palette.line, backgroundColor: palette.surface }]}>
                  <Text style={{ color: palette.text, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>{s}</Text>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          {/* Messages */}
          <ScrollView
            ref={scrollRef}
            style={styles.messages}
            contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
          >
            {messages.length === 0 ? (
              <Text style={[styles.meta, { color: palette.muted, textAlign: 'center', paddingVertical: 24 }]}>
                No messages yet. Start with an opener or send a GIF.
              </Text>
            ) : (
              messages.map((msg: ChatMessage) => {
                const isMe = msg.senderUserId === session.user.id;
                return (
                  <View key={msg._id} style={[styles.msgWrap, isMe ? styles.msgWrapOut : styles.msgWrapIn]}>
                    <View style={[styles.msg, isMe ? styles.msgOut : { backgroundColor: isDark ? '#1E3328' : '#F0F6ED' }]}>
                      {msg.attachment?.url ? (
                        msg.messageType === 'image' ? (
                          <Image source={{ uri: resolveMediaUrl(msg.attachment.url) }} style={styles.attachmentImage} />
                        ) : (
                          <Pressable onPress={() => Linking.openURL(resolveMediaUrl(msg.attachment!.url))}>
                            <Text style={{ color: isMe ? '#FFFFFF' : palette.accent2, fontSize: 13, fontWeight: '700', textDecorationLine: 'underline' }}>
                              Open {msg.messageType}
                            </Text>
                          </Pressable>
                        )
                      ) : null}
                      {msg.text ? <Text style={{ color: isMe ? '#FFFFFF' : palette.text, fontSize: 14, lineHeight: 20 }}>{msg.text}</Text> : null}
                      <Text style={{ color: isMe ? 'rgba(255,255,255,0.6)' : palette.muted, fontSize: 10, fontWeight: '700', marginTop: 4, alignSelf: 'flex-end' }}>
                        {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {msg.readByRecipientAt ? '  ✓✓' : ''}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* Emoji bar */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.emojiRow}>
            {QUICK_EMOJIS.map((e) => (
              <Pressable key={e} onPress={() => setMessageText((p) => `${p}${e}`)} style={[styles.emojiPill, { borderColor: palette.line, backgroundColor: palette.surface }]}>
                <Text style={{ fontSize: 18 }}>{e}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Attachment row */}
          <View style={styles.row}>
            <Pressable onPress={() => attachmentMutation.mutate('chat_image')} disabled={pendingAnySend} style={[styles.attachBtn, { borderColor: palette.line, backgroundColor: palette.surface }]}>
              <Ionicons name="image-outline" size={20} color={palette.accent2} />
            </Pressable>
            <Pressable onPress={() => attachmentMutation.mutate('chat_video')} disabled={pendingAnySend} style={[styles.attachBtn, { borderColor: palette.line, backgroundColor: palette.surface }]}>
              <Ionicons name="videocam-outline" size={20} color={palette.accent2} />
            </Pressable>
            <Pressable onPress={() => attachmentMutation.mutate('chat_audio')} disabled={pendingAnySend} style={[styles.attachBtn, { borderColor: palette.line, backgroundColor: palette.surface }]}>
              <Ionicons name="mic-outline" size={20} color={palette.accent2} />
            </Pressable>
            <Pressable onPress={() => setGifModalVisible(true)} disabled={pendingAnySend} style={[styles.attachBtn, { borderColor: palette.line, backgroundColor: palette.surface }]}>
              <Text style={{ color: palette.accent2, fontSize: 12, fontWeight: '900' }}>GIF</Text>
            </Pressable>
          </View>

          {/* Input row */}
          <View style={styles.inputRow}>
            <TextInput
              style={[styles.input, inputStyle(isDark), { flex: 1 }]}
              value={messageText}
              onChangeText={setMessageText}
              placeholder="Type a message..."
              placeholderTextColor={palette.muted}
              multiline
              maxLength={1000}
            />
            <Pressable
              onPress={() => { if (canSend) sendMutation.mutate(); }}
              disabled={!canSend}
              style={[styles.sendBtn, { backgroundColor: canSend ? palette.accent2 : palette.line }]}
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        </Card>
      )}

      {/* GIF modal */}
      <Modal visible={gifModalVisible} transparent animationType="fade">
        <View style={styles.gifBackdrop}>
          <View style={[styles.gifModal, { backgroundColor: isDark ? '#112019' : '#FFFFFF', borderColor: palette.line }]}>
            <Text style={[styles.title, { color: palette.text }]}>Send a GIF</Text>
            <Text style={[styles.meta, { color: palette.muted }]}>GIF search coming soon. For now, share a link or image.</Text>
            <ActionButton isDark={isDark} variant="ghost" label="Close" onPress={() => setGifModalVisible(false)} />
          </View>
        </View>
      </Modal>

      {/* Chat menu sheet */}
      <Modal visible={menuVisible} transparent animationType="slide">
        <Pressable style={styles.sheetBackdrop} onPress={() => setMenuVisible(false)}>
          <View style={[styles.menuSheet, { backgroundColor: isDark ? '#172A21' : '#FFFFFF', borderColor: palette.line }]}>
            <View style={[styles.sheetHandle, { backgroundColor: palette.line }]} />
            <ActionButton isDark={isDark} variant="ghost" label="Report user" onPress={() => { setMenuVisible(false); setReportVisible(true); }} icon="flag-outline" />
            <ActionButton isDark={isDark} variant="danger" label="Block user" onPress={() => { setMenuVisible(false); setBlockConfirmVisible(true); }} icon="ban-outline" />
            <ActionButton isDark={isDark} variant="ghost" label="Cancel" onPress={() => setMenuVisible(false)} />
          </View>
        </Pressable>
      </Modal>

      {/* Block confirm */}
      <ConfirmSheet
        isDark={isDark}
        visible={blockConfirmVisible}
        title="Block this user?"
        message="They'll be removed from your chats and won't appear in discover."
        confirmLabel="Block"
        onConfirm={() => blockMutation.mutate()}
        onCancel={() => setBlockConfirmVisible(false)}
        danger
      />

      {/* Report sheet */}
      <ReportSheet
        isDark={isDark}
        visible={reportVisible}
        onClose={() => setReportVisible(false)}
        onReport={(reason) => reportMutation.mutate(reason)}
        isPending={reportMutation.isPending}
      />
      </ScrollView>
      </KeyboardAvoidingView>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  meta: { fontSize: 14, fontWeight: '600' },
  threadRail: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  threadPill: { width: 72, alignItems: 'center', gap: 5 },
  threadAvatarWrap: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  threadAvatar: { width: 52, height: 52, borderRadius: 26 },
  threadAvatarFallback: { backgroundColor: '#244235', alignItems: 'center', justifyContent: 'center' },
  threadAvatarFallbackText: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  threadStatusDot: { position: 'absolute', right: 0, bottom: 2, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: '#FFFFFF' },
  threadName: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  lockedHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chatHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chatAvatarWrap: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden' },
  chatAvatar: { width: 48, height: 48, borderRadius: 24 },
  menuBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  retentionRow: { flexDirection: 'row', gap: 6 },
  retentionPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  openerBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 10 },
  quickReplyRow: { flexDirection: 'row', gap: 8 },
  quickReplyPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, maxWidth: 220 },
  messages: { minHeight: 200 },
  msgWrap: { flexDirection: 'row' },
  msgWrapIn: { justifyContent: 'flex-start' },
  msgWrapOut: { justifyContent: 'flex-end' },
  msg: { maxWidth: '82%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10 },
  msgOut: { backgroundColor: '#2F8A69' },
  attachmentImage: { width: 180, height: 180, borderRadius: 10, marginBottom: 4 },
  emojiRow: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  emojiPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 5 },
  row: { flexDirection: 'row', gap: 8 },
  attachBtn: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  inputRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, fontWeight: '600', minHeight: 48, maxHeight: 120 },
  sendBtn: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  gifBackdrop: { flex: 1, backgroundColor: 'rgba(6,12,22,0.6)', alignItems: 'center', justifyContent: 'center', padding: 18 },
  gifModal: { width: '100%', borderRadius: 16, borderWidth: 1, padding: 16, gap: 10 },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(4,10,7,0.65)', justifyContent: 'flex-end' },
  menuSheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, padding: 16, gap: 10, paddingBottom: 32 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 6 },
});
