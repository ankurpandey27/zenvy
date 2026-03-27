import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import {
  ChatApi,
  MatchApi,
  MediaApi,
  PaymentsApi,
  resolveMediaUrl,
  SafetyApi,
} from '../api/client';
import { useAppSession } from '../app-context';
import { ChatMessage } from '../types';
import { ActionButton, AppShell, Card, TopBar } from '../ui/primitives';
import { decodeError, getPalette, inputStyle, maskedMatchLabel } from '../ui/tokens';

type MessageRetention = 'never' | 'after_read' | '1d' | '7d';

const QUICK_EMOJIS = ['😀', '😍', '🔥', '🥰', '😉', '🎉'];
const GIF_LIBRARY = [
  'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExMWh5dHVuN3B1d2x1eDE2OGN6aHFjZTVndjN2M2g4b2h4Y2c0ODNidCZlcD12MV9naWZzX3NlYXJjaCZjdD1n/3o7aD2saalBwwftBIY/giphy.gif',
  'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExb2dmY3hyaXU3MXBweW4ydzB1eXNiZHFrN2UwM2IwejVwNWFkN3R4ZCZlcD12MV9naWZzX3NlYXJjaCZjdD1n/l0MYt5jPR6QX5pnqM/giphy.gif',
  'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExcnB6b2x2eTNqZm5scWd2aWlxcHlhbjg5NHQ4Y3Q3YjByMTI5aDZyMyZlcD12MV9naWZzX3NlYXJjaCZjdD1n/WQJ2DORvilpEk/giphy.gif',
  'https://media.giphy.com/media/v1.Y2lkPTc5MGI3NjExN2N5cTE0a2ZnbnY5bXVxYms1M2h2ODRzeXB0N2RwN3h3YTFvMXN0NSZlcD12MV9naWZzX3NlYXJjaCZjdD1n/26BRuo6sLetdllPAQ/giphy.gif',
];

const RETENTION_OPTIONS: { key: MessageRetention; label: string }[] = [
  { key: 'never', label: 'Never delete' },
  { key: 'after_read', label: 'Delete after read' },
  { key: '1d', label: 'Delete in 1 day' },
  { key: '7d', label: 'Delete in 7 days' },
];

export function ChatScreen() {
  const route = useRoute<any>();
  const routeMatchId = route.params?.matchId as string | undefined;
  const { isDark, session } = useAppSession();
  const palette = getPalette(isDark);
  const qc = useQueryClient();
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(routeMatchId || null);
  const [messageText, setMessageText] = useState('');
  const [retentionMode, setRetentionMode] = useState<MessageRetention>('never');
  const [gifModalVisible, setGifModalVisible] = useState(false);

  const matchesQuery = useQuery({
    queryKey: ['matches'],
    queryFn: MatchApi.list,
    refetchInterval: 5000,
  });
  const matches = useMemo(() => matchesQuery.data || [], [matchesQuery.data]);

  useEffect(() => {
    if (routeMatchId) setSelectedMatchId(routeMatchId);
  }, [routeMatchId]);

  useEffect(() => {
    if (matches.length === 0) {
      setSelectedMatchId(null);
      return;
    }
    if (selectedMatchId && matches.some((match) => match._id === selectedMatchId)) return;
    const preferred = matches.find((match) => match.canChatNow) || matches[0];
    setSelectedMatchId(preferred._id);
  }, [matches, selectedMatchId]);

  const selected = matches.find((match) => match._id === selectedMatchId) || null;

  useFocusEffect(
    useCallback(() => {
      void qc.invalidateQueries({ queryKey: ['matches'] });
      if (selectedMatchId) {
        void qc.invalidateQueries({ queryKey: ['messages', selectedMatchId] });
      }
    }, [qc, selectedMatchId]),
  );

  const messagesQuery = useQuery({
    queryKey: ['messages', selectedMatchId],
    queryFn: () => ChatApi.listMessages(selectedMatchId as string),
    enabled: Boolean(selectedMatchId && selected?.canChatNow),
    refetchInterval: selected?.canChatNow ? 3500 : false,
  });

  const unlockMutation = useMutation({
    mutationFn: (method: 'credit') => MatchApi.unlock(selectedMatchId as string, method),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['wallet'] });
    },
    onError: (error) => Alert.alert('Unlock', decodeError(error, 'Unlock failed')),
  });

  const paymentMutation = useMutation({
    mutationFn: () => PaymentsApi.createMatchUnlockLink({ matchId: selectedMatchId as string }),
    onSuccess: async (payment) => {
      if (!payment.paymentUrl) {
        Alert.alert('Payment', 'Unable to open payment link. Please try again.');
        return;
      }
      await Linking.openURL(payment.paymentUrl);
      Alert.alert(
        'Payment link opened',
        'Complete payment and return to Zenvy. Unlock status refreshes automatically.',
      );
      await qc.invalidateQueries({ queryKey: ['matches'] });
    },
    onError: (error) =>
      Alert.alert('Payment', decodeError(error, 'Unable to create payment link')),
  });

  const blockMutation = useMutation({
    mutationFn: () =>
      MatchApi.block(selectedMatchId as string, 'blocked_from_chat_screen'),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['matches'] });
      await qc.invalidateQueries({ queryKey: ['discover-cards'] });
      Alert.alert('Blocked', 'User blocked and removed from chat list.');
    },
    onError: (error) => Alert.alert('Block', decodeError(error, 'Block failed')),
  });

  const reportMutation = useMutation({
    mutationFn: () =>
      SafetyApi.report({
        targetUserId: selected?.counterparty.userId as string,
        matchId: selectedMatchId as string,
        source: 'chat',
        reasonCategory: 'abusive_language',
        detail: 'Reported from chat thread.',
      }),
    onSuccess: () => Alert.alert('Reported', 'The chat has been reported for moderator review.'),
    onError: (error) => Alert.alert('Report', decodeError(error, 'Report failed')),
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      ChatApi.sendMessage({
        matchId: selectedMatchId as string,
        text: messageText.trim(),
        retentionMode,
      }),
    onSuccess: async () => {
      setMessageText('');
      await qc.invalidateQueries({ queryKey: ['messages', selectedMatchId] });
    },
    onError: (error) => Alert.alert('Chat', decodeError(error, 'Failed to send message')),
  });

  const sendGifMutation = useMutation({
    mutationFn: (gifUrl: string) =>
      ChatApi.sendMessage({
        matchId: selectedMatchId as string,
        gifUrl,
        retentionMode,
      }),
    onSuccess: async () => {
      setGifModalVisible(false);
      await qc.invalidateQueries({ queryKey: ['messages', selectedMatchId] });
    },
    onError: (error) => Alert.alert('GIF', decodeError(error, 'Unable to send GIF')),
  });

  const attachmentMutation = useMutation({
    mutationFn: async (kind: 'chat_image' | 'chat_video' | 'chat_audio') => {
      if (!selectedMatchId) throw new Error('Select a match first');

      if (kind === 'chat_image') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          throw new Error('Media permission is required for image upload.');
        }
        const picked = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 0.9,
          allowsEditing: false,
        });
        if (picked.canceled || picked.assets.length === 0) return null;
        const asset = picked.assets[0];

        const uploaded = await MediaApi.upload({
          kind,
          matchId: selectedMatchId,
          file: {
            uri: asset.uri,
            name: asset.fileName || `image-${Date.now()}.jpg`,
            type: asset.mimeType || 'image/jpeg',
          },
        });
        return ChatApi.sendMessage({
          matchId: selectedMatchId,
          attachmentAssetId: uploaded.assetId,
          retentionMode,
        });
      }

      const picked = await DocumentPicker.getDocumentAsync({
        type: kind === 'chat_video' ? 'video/*' : 'audio/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || picked.assets.length === 0) return null;
      const asset = picked.assets[0];
      const fallbackType = kind === 'chat_video' ? 'video/mp4' : 'audio/mpeg';
      const uploaded = await MediaApi.upload({
        kind,
        matchId: selectedMatchId,
        file: {
          uri: asset.uri,
          name: asset.name || `${kind}-${Date.now()}`,
          type: asset.mimeType || fallbackType,
        },
      });
      return ChatApi.sendMessage({
        matchId: selectedMatchId,
        attachmentAssetId: uploaded.assetId,
        retentionMode,
      });
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['messages', selectedMatchId] });
      await qc.invalidateQueries({ queryKey: ['matches'] });
    },
    onError: (error) =>
      Alert.alert('Upload', decodeError(error, 'Unable to upload attachment')),
  });

  const canSendText = Boolean(messageText.trim()) && !sendMutation.isPending;
  const pendingAnySend = sendMutation.isPending || attachmentMutation.isPending || sendGifMutation.isPending;

  const groupedMessages = useMemo(() => messagesQuery.data || [], [messagesQuery.data]);
  const aiSuggestions = useMemo(
    () => buildAiSuggestions(selected?.counterparty.displayName || '', groupedMessages),
    [groupedMessages, selected?.counterparty.displayName],
  );
  const quickReplies = useMemo(() => aiSuggestions.slice(0, 3), [aiSuggestions]);

  return (
    <AppShell isDark={isDark}>
      <TopBar
        isDark={isDark}
        title="Chats"
        badge={`${matches.filter((m) => m.chatUnlocked).length} unlocked`}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.threadRail}
      >
        {matches.map((match) => {
          const selectedPill = selectedMatchId === match._id;
          const photo = resolveMediaUrl(match.counterparty.photoUrl || '');
          return (
            <Pressable
              key={match._id}
              onPress={() => setSelectedMatchId(match._id)}
              style={styles.threadPill}
            >
              <View
                style={[
                  styles.threadAvatarWrap,
                  {
                    borderColor: selectedPill ? palette.accent2 : palette.line,
                    backgroundColor: selectedPill
                    ? isDark
                        ? '#203A2E'
                        : '#EEF5EA'
                      : palette.surface,
                  },
                ]}
              >
                {photo ? (
                  <Image source={{ uri: photo }} style={styles.threadAvatar} />
                ) : (
                  <View style={[styles.threadAvatar, styles.threadAvatarFallback]}>
                    <Text style={styles.threadAvatarFallbackText}>
                      {match.counterparty.displayName?.slice(0, 1) || 'Z'}
                    </Text>
                  </View>
                )}
                <View
                  style={[
                    styles.threadStatusDot,
                    { backgroundColor: match.chatUnlocked ? '#3BA37B' : '#879C44' },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.threadName,
                  { color: selectedPill ? palette.accent2 : palette.text },
                ]}
              >
                {match.counterparty.displayName || maskedMatchLabel(match)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {!selected ? (
        <Card isDark={isDark} soft>
          <Text style={[styles.meta, { color: palette.muted }]}>No chat thread yet.</Text>
        </Card>
      ) : !selected.canChatNow ? (
        <Card isDark={isDark} soft>
          <Text style={[styles.title, { color: palette.text }]}>Chat locked</Text>
          <Text style={[styles.meta, { color: palette.muted }]}>
            Either person can unlock this chat with INR 20 or one credit.
          </Text>
          <View style={styles.row}>
            <ActionButton
              isDark={isDark}
              label="Pay INR 20"
              onPress={() => paymentMutation.mutate()}
              compact
            />
            <ActionButton
              isDark={isDark}
              variant="secondary"
              label="Use 1 credit"
              onPress={() => unlockMutation.mutate('credit')}
              compact
            />
          </View>
          <ActionButton
            isDark={isDark}
            variant="ghost"
            label="Refresh unlock status"
            onPress={() => qc.invalidateQueries({ queryKey: ['matches'] })}
          />
          <ActionButton
            isDark={isDark}
            variant="ghost"
            label={reportMutation.isPending ? 'Reporting...' : 'Report user'}
            onPress={() => reportMutation.mutate()}
            disabled={reportMutation.isPending}
          />
          <ActionButton
            isDark={isDark}
            variant="danger"
            label="Block user"
            onPress={() => blockMutation.mutate()}
          />
        </Card>
      ) : (
        <Card isDark={isDark}>
          <View style={styles.headRow}>
            <View style={styles.selectedAvatarWrap}>
              {resolveMediaUrl(selected.counterparty.photoUrl || '') ? (
                <Image
                  source={{ uri: resolveMediaUrl(selected.counterparty.photoUrl || '') }}
                  style={styles.selectedAvatar}
                />
              ) : (
                <View style={[styles.selectedAvatar, styles.threadAvatarFallback]}>
                  <Text style={styles.threadAvatarFallbackText}>
                    {selected.counterparty.displayName?.slice(0, 1) || 'Z'}
                  </Text>
                </View>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.text }]}>
                Chat with {selected.counterparty.displayName}
              </Text>
              <Text style={[styles.meta, { color: palette.muted }]}>
                {selected.chatUnlocked ? 'Chat unlocked' : 'Locked starter chat'}
              </Text>
              {!selected.chatUnlocked ? (
                <Text style={[styles.meta, { color: palette.muted }]}>
                  Starter messages left: {selected.freeMessagesRemaining}
                </Text>
              ) : null}
            </View>
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label={reportMutation.isPending ? 'Reporting...' : 'Report'}
              onPress={() => reportMutation.mutate()}
              compact
              disabled={reportMutation.isPending}
            />
            <ActionButton
              isDark={isDark}
              variant="danger"
              label="Block"
              onPress={() => blockMutation.mutate()}
              compact
            />
          </View>

          <View style={styles.retentionWrap}>
            {RETENTION_OPTIONS.map((option) => (
              <Pressable
                key={option.key}
                onPress={() => setRetentionMode(option.key)}
                style={[
                  styles.retentionPill,
                  {
                    borderColor: palette.line,
                    backgroundColor:
                      retentionMode === option.key
                        ? isDark
                          ? '#203A2E'
                          : '#EEF5EA'
                        : palette.surface,
                  },
                ]}
              >
                <Text
                  style={{
                    color: retentionMode === option.key ? palette.accent2 : palette.text,
                    fontSize: 12,
                    fontWeight: '700',
                  }}
                >
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {selected.counterparty.openingMove &&
          (groupedMessages.length === 0 || !messageText.trim()) ? (
            <View
              style={[
                styles.openingMoveBox,
                { backgroundColor: isDark ? '#173127' : '#EEF5EA' },
              ]}
            >
              <Text style={[styles.openingMoveLabel, { color: palette.muted }]}>
                Suggested opener
              </Text>
              <Text style={[styles.openingMoveText, { color: palette.text }]}>
                {selected.counterparty.openingMove}
              </Text>
              <ActionButton
                isDark={isDark}
                variant="ghost"
                label="Use opener"
                onPress={() => setMessageText(selected.counterparty.openingMove || '')}
                compact
              />
            </View>
          ) : null}

          {quickReplies.length ? (
            <View style={styles.quickReplyWrap}>
              <Text style={[styles.openingMoveLabel, { color: palette.muted }]}>
                Smart quick replies
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickReplyRow}
              >
                {quickReplies.map((reply) => (
                  <Pressable
                    key={reply}
                    onPress={() => setMessageText(reply)}
                    style={[
                      styles.quickReplyPill,
                      { borderColor: palette.line, backgroundColor: palette.surface },
                    ]}
                  >
                    <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
                      {reply}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <ScrollView style={styles.messages} contentContainerStyle={{ gap: 8 }}>
            {groupedMessages.length === 0 ? (
              <Text style={[styles.meta, { color: palette.muted }]}>
                No messages yet. Start with an opener or send a GIF.
              </Text>
            ) : (
              groupedMessages.map((msg: ChatMessage) => (
                <View
                  key={msg._id}
                  style={[
                    styles.msg,
                    msg.senderUserId === session.user.id ? styles.msgOut : styles.msgIn,
                  ]}
                >
                  {msg.attachment?.url ? (
                    msg.messageType === 'image' ? (
                      <Image
                        source={{ uri: resolveMediaUrl(msg.attachment.url) }}
                        style={styles.attachmentImage}
                      />
                    ) : (
                      <Pressable
                        onPress={() => Linking.openURL(resolveMediaUrl(msg.attachment!.url))}
                      >
                        <Text
                          style={[
                            styles.attachmentLink,
                            {
                              color:
                                msg.senderUserId === session.user.id
                                  ? '#FFFFFF'
                                  : palette.accent2,
                            },
                          ]}
                        >
                          Open {msg.messageType} attachment
                        </Text>
                      </Pressable>
                    )
                  ) : null}
                  {msg.text ? (
                    <Text
                      style={{
                        color:
                          msg.senderUserId === session.user.id ? '#FFFFFF' : palette.text,
                        fontSize: 14,
                      }}
                    >
                      {msg.text}
                    </Text>
                  ) : null}
                  <Text
                    style={{
                      color:
                        msg.senderUserId === session.user.id
                          ? 'rgba(255,255,255,0.75)'
                          : palette.muted,
                      fontSize: 10,
                      fontWeight: '700',
                      marginTop: 4,
                    }}
                  >
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              ))
            )}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.emojiRow}>
            {QUICK_EMOJIS.map((emoji) => (
              <Pressable
                key={emoji}
                onPress={() => setMessageText((prev) => `${prev}${emoji}`)}
                style={[styles.emojiPill, { borderColor: palette.line, backgroundColor: palette.surface }]}
              >
                <Text style={{ fontSize: 20 }}>{emoji}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.row}>
            <ActionButton
              isDark={isDark}
              variant="secondary"
              label={attachmentMutation.isPending ? 'Uploading...' : 'Image'}
              onPress={() => attachmentMutation.mutate('chat_image')}
              compact
              disabled={pendingAnySend}
            />
            <ActionButton
              isDark={isDark}
              variant="secondary"
              label="Video"
              onPress={() => attachmentMutation.mutate('chat_video')}
              compact
              disabled={pendingAnySend}
            />
            <ActionButton
              isDark={isDark}
              variant="secondary"
              label="Audio"
              onPress={() => attachmentMutation.mutate('chat_audio')}
              compact
              disabled={pendingAnySend}
            />
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label="GIF"
              onPress={() => setGifModalVisible(true)}
              compact
              disabled={pendingAnySend}
            />
          </View>

          <View style={styles.row}>
            <TextInput
              style={[styles.input, inputStyle(isDark), { flex: 1 }]}
              value={messageText}
              onChangeText={setMessageText}
              placeholder="Type your message"
              placeholderTextColor={palette.muted}
              multiline
            />
            <ActionButton
              isDark={isDark}
              label={sendMutation.isPending ? 'Sending...' : 'Send'}
              onPress={() => sendMutation.mutate()}
              compact
              disabled={!canSendText}
            />
          </View>
        </Card>
      )}

      <Card isDark={isDark} soft>
        <Text style={[styles.title, { color: palette.text }]}>AI message suggestions</Text>
        <Text style={[styles.meta, { color: palette.muted }]}>
          Paid plans unlock deeper context and tone tuning. You can still use quick smart replies now.
        </Text>
        {aiSuggestions.slice(0, 2).map((suggestion) => (
          <Pressable
            key={`ai-${suggestion}`}
            onPress={() => setMessageText(suggestion)}
            style={[
              styles.aiSuggestion,
              { borderColor: palette.line, backgroundColor: palette.surface },
            ]}
          >
            <Text style={{ color: palette.text, fontSize: 13, fontWeight: '700' }}>
              {suggestion}
            </Text>
          </Pressable>
        ))}
      </Card>

      <Modal visible={gifModalVisible} transparent animationType="fade">
        <View style={styles.gifBackdrop}>
          <View
            style={[
              styles.gifModal,
              { backgroundColor: isDark ? '#102338' : '#FFFFFF', borderColor: palette.line },
            ]}
          >
            <Text style={[styles.title, { color: palette.text }]}>Send a GIF</Text>
            <View style={styles.gifGrid}>
              {GIF_LIBRARY.map((gifUrl) => (
                <Pressable
                  key={gifUrl}
                  style={styles.gifItem}
                  onPress={() => sendGifMutation.mutate(gifUrl)}
                >
                  <Image source={{ uri: gifUrl }} style={styles.gifImage} />
                </Pressable>
              ))}
            </View>
            <ActionButton
              isDark={isDark}
              variant="ghost"
              label="Close"
              onPress={() => setGifModalVisible(false)}
            />
          </View>
        </View>
      </Modal>
    </AppShell>
  );
}

function buildAiSuggestions(counterpartyName: string, messages: ChatMessage[]): string[] {
  const safeName = counterpartyName || 'there';
  const lastText = [...messages]
    .reverse()
    .find((message) => Boolean(message.text?.trim()))?.text
    ?.trim();

  if (!lastText) {
    return [
      `Hey ${safeName}, what kind of vibe are you in today?`,
      `I saw we have shared interests. Want to swap top 3 favorites?`,
      `Would you like a quick coffee or a walk date this week?`,
    ];
  }

  return [
    `That sounds interesting. Tell me more about "${lastText.slice(0, 36)}"...`,
    `I like that. What made you get into it in the first place?`,
    `If we plan a mini date around that topic, what would it look like?`,
  ];
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: '800' },
  meta: { fontSize: 14, fontWeight: '600' },
  threadRail: { flexDirection: 'row', gap: 10, paddingVertical: 2 },
  threadPill: { width: 80, alignItems: 'center', gap: 6 },
  threadAvatarWrap: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  threadAvatar: { width: 54, height: 54, borderRadius: 27 },
  threadAvatarFallback: {
    backgroundColor: '#244235',
    alignItems: 'center',
    justifyContent: 'center',
  },
  threadAvatarFallbackText: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  threadStatusDot: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  threadName: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectedAvatarWrap: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden' },
  selectedAvatar: { width: 52, height: 52, borderRadius: 26 },
  row: { flexDirection: 'row', gap: 8 },
  retentionWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  retentionPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  openingMoveBox: {
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  quickReplyWrap: { gap: 6 },
  quickReplyRow: { flexDirection: 'row', gap: 8 },
  quickReplyPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: 260,
  },
  openingMoveLabel: { fontSize: 12, fontWeight: '700' },
  openingMoveText: { fontSize: 14, fontWeight: '700' },
  messages: {
    maxHeight: 320,
    borderRadius: 12,
    padding: 2,
  },
  msg: { maxWidth: '88%', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 9 },
  msgIn: { alignSelf: 'flex-start', backgroundColor: '#F0F6ED' },
  msgOut: { alignSelf: 'flex-end', backgroundColor: '#2F8A69' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: '600',
    minHeight: 48,
  },
  attachmentImage: {
    width: 190,
    height: 190,
    borderRadius: 12,
    marginBottom: 6,
  },
  attachmentLink: {
    fontSize: 13,
    fontWeight: '700',
    textDecorationLine: 'underline',
    marginBottom: 6,
  },
  emojiRow: { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  emojiPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  aiSuggestion: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  gifBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6,12,22,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  gifModal: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  gifGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  gifItem: { width: '48%', borderRadius: 10, overflow: 'hidden' },
  gifImage: { width: '100%', height: 120 },
});
