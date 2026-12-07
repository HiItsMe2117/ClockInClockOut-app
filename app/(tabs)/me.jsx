import { useState } from 'react';
import { Text, TextInput, StyleSheet, ScrollView, Alert, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../src/context';
import { colors } from '../../src/theme';
import { exportCsv } from '../../src/logic';
import { Card, Label, Button, ui } from '../../src/components/ui';

export default function MeScreen() {
  const { state, setName, setTimesheetApp, eraseEverything } = useApp();
  const [name, setNameInput] = useState(state.name);
  const [tsApp, setTsApp] = useState(state.timesheetApp || '');
  const count = state.punches.filter((p) => !p.deleted).length;

  const exportAll = () =>
    Share.share({
      title: 'Backpunch logs',
      message: exportCsv(state),
    });

  const confirmErase = () =>
    Alert.alert(
      'Delete everything?',
      'This erases your name, places and every logged time from this phone and turns off automatic logging. It can\'t be undone. Export first if you want a copy.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete everything', style: 'destructive', onPress: eraseEverything },
      ]
    );

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={[ui.heading, { marginBottom: 16 }]}>Me</Text>

        <Card>
          <Label>Name</Label>
          <TextInput
            style={ui.input}
            value={name}
            onChangeText={setNameInput}
            onEndEditing={() => name.trim() && name.trim() !== state.name && setName(name)}
            autoCapitalize="words"
            placeholder="Your name"
            placeholderTextColor={colors.muted}
            returnKeyType="done"
          />
          <Text style={[ui.sub, { marginTop: 8 }]}>Shown at the top of the hours you share.</Text>
        </Card>

        <Card>
          <Label>Timesheet app</Label>
          <TextInput
            style={ui.input}
            value={tsApp}
            onChangeText={setTsApp}
            onEndEditing={() => tsApp.trim() !== (state.timesheetApp || '') && setTimesheetApp(tsApp)}
            placeholder="e.g. Rippling (optional)"
            placeholderTextColor={colors.muted}
            autoCapitalize="words"
            returnKeyType="done"
          />
          <Text style={[ui.sub, { marginTop: 8 }]}>
            Where you officially clock in. When you get to the shop, the notification says "Don't forget to clock in{tsApp.trim() ? ` on ${tsApp.trim()}` : ''}."
          </Text>
        </Card>

        <Card>
          <Label>Backup</Label>
          <Text style={[ui.text, { marginBottom: 4 }]}>
            {count} entr{count === 1 ? 'y' : 'ies'} saved on this phone.
          </Text>
          <Text style={[ui.sub, { marginBottom: 12 }]}>
            There's no cloud copy. If you lose or replace your phone, your logs go with it. Export now and then to keep a copy: send it to yourself, or save it to Files.
          </Text>
          <Button title="Export all logs (spreadsheet)" kind="ghost" onPress={exportAll} disabled={!count} />
        </Card>

        <Card>
          <Label>Privacy</Label>
          <Text style={s.p}>• Everything is stored only on this phone: your name, places and times. There's no account and no server.</Text>
          <Text style={s.p}>• Nothing is shared unless you tap Share or Export yourself.</Text>
          <Text style={s.p}>• The app doesn't record where you drive. It only notes when you cross into or out of a place you saved.</Text>
          <Text style={s.p}>• Maps and address search load from Apple (iPhone) or Google (Android) like any maps app, but your logs never leave the phone.</Text>
        </Card>

        <Button title="Delete everything" kind="danger" onPress={confirmErase} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  p: { fontSize: 14, color: colors.text, lineHeight: 21, marginBottom: 6 },
});
