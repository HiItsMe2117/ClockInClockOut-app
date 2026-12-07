import { useState } from 'react';
import { Text, StyleSheet, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../src/context';
import { colors } from '../../src/theme';
import { fmtTime, fmtDate } from '../../src/format';
import { Card, Label, Button, ui } from '../../src/components/ui';

export default function AccountScreen() {
  const { session, state, syncStatus, sync, signOut } = useApp();
  const [busy, setBusy] = useState(false);
  const unsynced = state.places.filter((p) => p.dirty).length + state.punches.filter((p) => p.dirty).length;

  const confirmSignOut = () =>
    Alert.alert(
      'Sign out?',
      'Automatic clock-in stops and your data is removed from this phone. It stays in your account. Sign back in to get it back.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: signOut },
      ]
    );

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={[ui.heading, { marginBottom: 16 }]}>Account</Text>

        <Card>
          <Label>Signed in as</Label>
          <Text style={ui.text}>{session?.user?.email}</Text>
        </Card>

        <Card>
          <Label>Backup</Label>
          <Text style={[ui.text, { marginBottom: 4 }]}>
            {syncStatus.busy ? 'Syncing…'
              : syncStatus.error ? 'Not synced (no signal?). Saved on this phone; will retry.'
              : unsynced ? `${unsynced} change${unsynced === 1 ? '' : 's'} waiting to upload`
              : 'Everything is backed up'}
          </Text>
          {state.lastSyncAt ? (
            <Text style={[ui.sub, { marginBottom: 12 }]}>Last synced {fmtDate(state.lastSyncAt)} at {fmtTime(state.lastSyncAt)}</Text>
          ) : null}
          <Button
            title="Sync now"
            kind="ghost"
            busy={busy}
            onPress={async () => {
              setBusy(true);
              const res = await sync();
              setBusy(false);
              if (!res.ok) Alert.alert("Couldn't sync", res.reason);
            }}
          />
        </Card>

        <Card>
          <Label>Privacy</Label>
          <Text style={s.p}>• Only you can see your places and times. Not coworkers, not the boss. The database only returns rows that belong to the signed-in account.</Text>
          <Text style={s.p}>• The app doesn't record a GPS trail. It only notes when you cross into or out of a place you saved.</Text>
          <Text style={s.p}>• Signing out wipes this phone's copy.</Text>
        </Card>

        <Button title="Sign out" kind="danger" onPress={confirmSignOut} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  p: { fontSize: 14, color: colors.text, lineHeight: 21, marginBottom: 6 },
});
