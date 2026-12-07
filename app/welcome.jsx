import { useState } from 'react';
import { Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';
import { useApp } from '../src/context';
import { colors } from '../src/theme';
import { Button, ui } from '../src/components/ui';

export default function WelcomeScreen() {
  const { state, setName } = useApp();
  const [name, setNameInput] = useState('');

  if (state.name) return <Redirect href="/" />;

  const go = () => name.trim() && setName(name);

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap}>
        <Text style={s.title}>Backpunch</Text>
        <Text style={s.tagline}>
          Logs when you get to the shop and when you get back, so you always have the real times for your timesheet. Everything stays on this phone. No account, no server, nobody else can see it.
        </Text>

        <Text style={s.label}>What's your name?</Text>
        <TextInput
          style={[ui.input, s.gap]}
          placeholder="Your name"
          placeholderTextColor={colors.muted}
          autoCapitalize="words"
          autoComplete="name"
          value={name}
          onChangeText={setNameInput}
          onSubmitEditing={go}
          returnKeyType="done"
        />
        <Text style={[ui.sub, s.gap]}>Only used to label the hours you share, so whoever gets them knows they're yours.</Text>
        <Button title="Get started" onPress={go} disabled={!name.trim()} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  wrap: { flex: 1, justifyContent: 'center', padding: 24 },
  title: { fontSize: 40, fontWeight: '900', color: colors.text, marginBottom: 8 },
  tagline: { fontSize: 15, color: colors.muted, lineHeight: 22, marginBottom: 32 },
  label: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 8 },
  gap: { marginBottom: 12 },
});
