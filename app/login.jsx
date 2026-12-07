import { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';
import { useApp } from '../src/context';
import { supabaseConfigured } from '../src/supabase';
import { colors } from '../src/theme';
import { Button, ui } from '../src/components/ui';

export default function LoginScreen() {
  const { session, signIn, signUp } = useApp();
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (session) return <Redirect href="/" />;

  const submit = async () => {
    const e = email.trim().toLowerCase();
    if (!e.includes('@')) return Alert.alert('Email', 'Enter your email address.');
    if (password.length < 8) return Alert.alert('Password', 'Use at least 8 characters.');
    setBusy(true);
    const res = mode === 'signin' ? await signIn(e, password) : await signUp(e, password);
    setBusy(false);
    if (res.error) Alert.alert(mode === 'signin' ? "Couldn't sign in" : "Couldn't create account", res.error);
    else if (res.needsConfirm) {
      Alert.alert('Check your email', 'Tap the confirmation link we sent you, then come back and sign in.');
      setMode('signin');
    }
  };

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.wrap}>
        <Text style={s.title}>ClockIn</Text>
        <Text style={s.tagline}>Logs when you get to the shop and when you get back. Your times are private to your account.</Text>

        {!supabaseConfigured ? (
          <View style={ui.card}>
            <Text style={ui.text}>
              This build isn't connected to a server yet. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (see README) and rebuild.
            </Text>
          </View>
        ) : (
          <>
            <TextInput
              style={[ui.input, s.gap]}
              placeholder="Email"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={[ui.input, s.gap]}
              placeholder="Password (8+ characters)"
              placeholderTextColor={colors.muted}
              secureTextEntry
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={submit}
            />
            <Button title={mode === 'signin' ? 'Sign in' : 'Create account'} onPress={submit} busy={busy} style={s.gap} />
            <Button
              kind="quiet"
              title={mode === 'signin' ? 'New here? Create an account' : 'Have an account? Sign in'}
              onPress={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            />
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  wrap: { flex: 1, justifyContent: 'center', padding: 24 },
  title: { fontSize: 40, fontWeight: '900', color: colors.text, marginBottom: 8 },
  tagline: { fontSize: 15, color: colors.muted, lineHeight: 22, marginBottom: 28 },
  gap: { marginBottom: 12 },
});
