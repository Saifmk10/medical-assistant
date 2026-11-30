import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChatBubble } from '../../components/ChatBubble';
import { VoiceWave } from '../../components/VoiceWave';
import { useAuth } from '../../context/AuthContext';
import { useVoiceAssistant } from '../../context/VoiceAssistantContext';
import type { VoiceAssistantState } from '../../types';

const ACCESSIBILITY_STATE_LABEL: Record<VoiceAssistantState, string> = {
  idle: 'Voice assistant is idle.',
  listening: 'Listening to you.',
  processing: 'Getting things ready.',
  responding: 'Assistant is responding.',
};

const STATUS_LABEL: Record<VoiceAssistantState, string> = {
  idle: 'Ready',
  listening: 'Listening',
  processing: 'One moment',
  responding: 'Speaking',
};

export function VoiceAssistantScreen() {
  const { state, messages, inputLevel, outputLevel, toggleListening, sendText, awaitingReply } = useVoiceAssistant();
  const { patient } = useAuth();
  const [draft, setDraft] = useState('');
  const listRef = useRef<FlatList>(null);
  const active = state !== 'idle';
  const firstName = patient?.name.trim().split(/\s+/)[0];
  const level = state === 'responding' ? outputLevel : inputLevel;
  const hasConversation = messages.length > 1;
  const canSend = draft.trim().length > 0 && !awaitingReply;

  // 0 = voice mode (chat box hidden, wave shown), 1 = chat mode.
  const [chatAnim] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(chatAnim, {
      toValue: active ? 0 : 1,
      duration: 320,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [active, chatAnim]);
  const voiceAnim = Animated.subtract(1, chatAnim);
  // The button rests at the right edge; slide it left by half the free width to centre it in voice mode.
  const [controlsWidth, setControlsWidth] = useState(0);
  const centerShift = Math.max(0, (controlsWidth - 48 - 56) / 2);

  // Release the mic when the user navigates away from this tab.
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);
  const toggleListeningRef = useRef(toggleListening);
  useEffect(() => { toggleListeningRef.current = toggleListening; }, [toggleListening]);

  useFocusEffect(
    useCallback(() => () => {
      if (stateRef.current !== 'idle') void toggleListeningRef.current();
    }, []),
  );

  const submit = () => {
    if (!canSend) return;
    const text = draft;
    setDraft('');
    void sendText(text);
  };

  return (
    <LinearGradient colors={['#E3EEFF', '#F5F9FC', '#F5F9FC']} locations={[0, 0.42, 1]} style={styles.background}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
        <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <Text accessibilityLiveRegion="polite" style={styles.srOnly}>{ACCESSIBILITY_STATE_LABEL[state]}</Text>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Voice assistant</Text>
            <Text style={styles.subtitle}>Your health, by voice.</Text>
          </View>
        </View>

        {!hasConversation && !active ? (
          <View style={styles.center}>
            <Text style={styles.greeting}>Hello{firstName ? `, ${firstName}` : ''}</Text>
            <Text style={styles.prompt}>How can I help you today?</Text>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            style={styles.list}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <ChatBubble message={item} />}
            contentContainerStyle={styles.transcript}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          />
        )}

        <Animated.View
          pointerEvents="none"
          style={[styles.waveArea, { opacity: voiceAnim, height: Animated.multiply(voiceAnim, 84) }]}
        >
          <VoiceWave state={state} level={level} height={84} />
        </Animated.View>

        <View style={styles.controls} onLayout={(event) => setControlsWidth(event.nativeEvent.layout.width)}>
          <Animated.View
            style={[styles.chatBox, { opacity: chatAnim }]}
            pointerEvents={active ? 'none' : 'auto'}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={submit}
              placeholder="Type a message"
              placeholderTextColor="#8A97A8"
              returnKeyType="send"
              editable={!active}
              style={styles.input}
              accessibilityLabel="Message the assistant"
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              disabled={!canSend}
              onPress={submit}
              style={[styles.sendButton, !canSend && styles.sendDisabled]}
            >
              <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
            </Pressable>
          </Animated.View>
          <Animated.View style={{ transform: [{ translateX: Animated.multiply(voiceAnim, -centerShift) }] }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={active ? 'End voice conversation' : 'Start voice conversation'}
            onPress={() => { void toggleListening(); }}
            style={({ pressed }) => [styles.buttonShadow, pressed && styles.pressed]}
          >
            {active ? (
              <View style={[styles.mainButton, styles.stopButton]}>
                <Ionicons name="stop" size={20} color="#E5504E" />
              </View>
            ) : (
              <LinearGradient colors={['#3B8CF2', '#1F66D0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.mainButton}>
                <Ionicons name="mic" size={24} color="#FFFFFF" />
              </LinearGradient>
            )}
          </Pressable>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  screen: { flex: 1 },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  header: { paddingHorizontal: 24, paddingTop: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#0F2A4A', fontSize: 22, lineHeight: 28, fontWeight: '700' },
  subtitle: { color: '#5B6B7F', fontSize: 14, lineHeight: 18, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  list: { flex: 1 },
  waveArea: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  status: { color: '#2F80ED', fontSize: 13, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 4 },
  greeting: { color: '#5B6B7F', fontSize: 16, marginBottom: 8 },
  prompt: { color: '#0F2A4A', fontSize: 28, lineHeight: 36, fontWeight: '700', textAlign: 'center' },
  transcript: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 0, flexGrow: 1, justifyContent: 'flex-end' },
  controls: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 16, paddingTop: 8 },
  chatBox: {
    flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 12, height: 56, borderRadius: 28, backgroundColor: '#FFFFFF',
    paddingLeft: 22, paddingRight: 8, overflow: 'hidden',
    shadowColor: '#103459', shadowOpacity: 0.1, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  input: { flex: 1, color: '#0F2A4A', fontSize: 15, paddingVertical: 0 },
  sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#2F80ED', alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { backgroundColor: '#B9CDEB' },
  buttonShadow: {
    shadowColor: '#2F80ED', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
  mainButton: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  stopButton: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F6C9C8' },
  pressed: { opacity: 0.8 },
});
