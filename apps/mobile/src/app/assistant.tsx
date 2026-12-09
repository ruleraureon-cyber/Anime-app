import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { confirmAction, notify } from '@/components/confirm';
import { Chip, Header, Txt } from '@/components/ui';
import { limitsFor } from '@/core/entitlements';
import { askForAccount } from '@/components/AuthForm';
import { aiEnabled } from '@/services/config';
import { SUGGESTED_QUESTIONS } from '@/core/guide';
import { respond } from '@/core/orchestrator';
import { today } from '@/core/dates';
import type { ChatAction } from '@/core/types';
import { aiServerCall } from '@/services/ai';
import { isPremium, useData } from '@/state/data';
import { buildAssistantContext } from '@/state/hooks';
import { useSession } from '@/state/session';
import { radius, space, useTheme } from '@/theme/theme';

export default function Assistant() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const chat = useData((s) => s.chat);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const aiUsage = useData((s) => s.aiUsage);
  const isGuest = useSession((s) => s.session?.mode === 'guest');
  const guestCapped = isGuest && aiEnabled() && aiUsage.date === today() && aiUsage.count >= limitsFor(false, true).aiMessagesPerDay;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const send = async (raw: string) => {
    const msg = raw.trim();
    if (!msg || busy) return;
    setText('');
    const st = useData.getState();
    st.addChat({ role: 'user', text: msg });
    setBusy(true);
    try {
      const limit = limitsFor(isPremium(st), useSession.getState().session?.mode === 'guest').aiMessagesPerDay;
      const used = st.aiUsage.date === today() ? st.aiUsage.count : 0;
      const server = used < limit ? aiServerCall(useSession.getState().deviceId) : null;
      const ctx = buildAssistantContext(from ?? 'unknown');
      const personal = st.settings.consents.aiPersonalisation;
      const reply = await respond(msg, personal ? ctx : { ...ctx, plan: null, todayTasks: [], nextWorkout: null }, st.chat, server);
      if (reply.source === 'ai') useData.getState().countAiMessage();
      useData.getState().addChat({ role: 'assistant', text: reply.text, actions: reply.actions, source: reply.source });
    } catch {
      useData.getState().addChat({ role: 'assistant', text: "Sorry, I couldn't answer that just now. Your plan and tracking keep working — try again in a moment.", source: 'offline' });
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    }
  };

  const runAction = (a: ChatAction) => {
    if (a.type === 'navigate') { router.dismissTo ? router.dismissTo(a.route as never) : router.replace(a.route as never); return; }
    confirmAction(a.label, a.confirmText, 'Apply', () => {
      const result = useData.getState().applyChange(a.change);
      useData.getState().addChat({ role: 'assistant', text: result, source: 'offline' });
      notify('Plan updated', result);
    }, false);
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + space(2), paddingHorizontal: space(5) }}>
        <Header title="AURA" subtitle="Your guide — ask anything about the app or your plan" onBack={() => router.back()}
          right={chat.length ? <Pressable accessibilityRole="button" accessibilityLabel="Clear conversation" hitSlop={10} onPress={() => confirmAction('Clear conversation?', 'This removes your chat history on this device.', 'Clear', () => useData.getState().clearChat())}><Ionicons name="trash-outline" size={20} color={t.textMuted} /></Pressable> : undefined} />
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: space(5), gap: space(3) }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {chat.length === 0 ? (
          <View>
            <Txt color="muted">Hi! I can explain any feature, take you to the right screen, or adjust your plan — I'll always ask before changing anything.</Txt>
            <Txt v="tiny" color="faint" style={{ marginTop: space(4) }}>SUGGESTED</Txt>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: space(2) }}>
              {[...SUGGESTED_QUESTIONS, "I missed a few days"].map((q) => <Chip key={q} small label={q} onPress={() => send(q)} />)}
            </View>
          </View>
        ) : chat.map((m) => (
          <View key={m.id} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '88%' }}>
            <View style={{ backgroundColor: m.role === 'user' ? t.primary : t.surfaceStrong, borderRadius: radius.lg, padding: space(3.5), borderWidth: m.role === 'user' ? 0 : 1, borderColor: t.border }}>
              <Txt color={m.role === 'user' ? '#fff' : undefined}>{m.text}</Txt>
            </View>
            {m.actions?.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: space(2) }}>
                {m.actions.map((a, i) => <Chip key={i} small icon={a.type === 'navigate' ? 'arrow-forward' : 'checkmark-circle'} label={a.label} onPress={() => runAction(a)} />)}
              </View>
            ) : null}
            {m.role === 'assistant' && m.source ? <Txt v="tiny" color="faint" style={{ marginTop: 3 }}>{m.source === 'faq' ? 'From AURA help' : m.source === 'ai' ? 'AI-generated · may be imperfect' : m.source === 'safety' ? 'Safety information' : 'From your plan'}</Txt> : null}
          </View>
        ))}
        {busy ? <ActivityIndicator color={t.primary} style={{ alignSelf: 'flex-start' }} /> : null}
      </ScrollView>
      {guestCapped ? (
        <Pressable accessibilityRole="button" onPress={() => askForAccount('coach')} style={{ marginHorizontal: space(4), marginBottom: space(2), padding: space(3), borderRadius: radius.md, borderWidth: 1, borderColor: t.primary, backgroundColor: t.surface }}>
          <Txt v="small">You've used today's guest AI coaching. <Txt v="small" color="primary">Create a free account for more →</Txt></Txt>
        </Pressable>
      ) : null}
      <View style={{ flexDirection: 'row', gap: space(2), padding: space(4), paddingBottom: insets.bottom + space(3), borderTopWidth: 1, borderTopColor: t.border }}>
        <TextInput accessibilityLabel="Message AURA" value={text} onChangeText={setText} placeholder="Ask AURA…" placeholderTextColor={t.textFaint} onSubmitEditing={() => send(text)} returnKeyType="send" maxLength={1000}
          style={{ flex: 1, color: t.text, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderRadius: radius.pill, paddingHorizontal: space(4), paddingVertical: 11, fontSize: 16 }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Send" disabled={!text.trim() || busy} onPress={() => send(text)} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: text.trim() ? t.primary : t.surfaceStrong, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="arrow-up" size={22} color="#fff" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
