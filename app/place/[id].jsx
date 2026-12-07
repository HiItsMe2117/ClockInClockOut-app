import { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, ScrollView, Switch, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useApp } from '../../src/context';
import { colors } from '../../src/theme';
import { fmtRadius } from '../../src/format';
import { newPlace, DEFAULT_RADIUS } from '../../src/logic';
import { Card, Label, Button, Chip, ui } from '../../src/components/ui';
import PlaceMap, { mapAvailable } from '../../src/components/PlaceMap';

const NAMES = ['Shop', 'Home', 'Gym', 'Work', 'School'];
const RADII = [75, 100, 150, 200, 300, 500];

export default function PlaceEditor() {
  const { id, clock, name: presetName } = useLocalSearchParams();
  const router = useRouter();
  const { state, savePlace, deletePlace } = useApp();
  const existing = id !== 'new' ? state.places.find((p) => p.id === id) : null;

  const [name, setName] = useState(existing?.name ?? presetName ?? '');
  const [coord, setCoord] = useState(existing ? { lat: existing.lat, lng: existing.lng } : null);
  const [radius, setRadius] = useState(existing?.radius ?? DEFAULT_RADIUS);
  const [isClock, setIsClock] = useState(existing?.isClock ?? clock === '1');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(null); // 'gps' | 'search' | 'save'
  const map = useRef(null);

  const moveTo = (c) => {
    setCoord(c);
    map.current?.focus(c, radius);
  };

  const useMyLocation = async () => {
    setBusy('gps');
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return Alert.alert('Location', 'Allow location access to drop the pin where you are.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      moveTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch (e) {
      Alert.alert('GPS', e.message || "Couldn't get your location. Try again outside.");
    } finally {
      setBusy(null);
    }
  };

  const search = async () => {
    if (!query.trim()) return;
    setBusy('search');
    try {
      const results = await Location.geocodeAsync(query.trim());
      if (!results.length) return Alert.alert('Not found', 'Try a fuller address, like "123 Main St, Springfield, IL".');
      moveTo({ lat: results[0].latitude, lng: results[0].longitude });
    } catch (e) {
      Alert.alert('Search', e.message || "Couldn't look up that address.");
    } finally {
      setBusy(null);
    }
  };

  // New place: start the pin where you're standing.
  useEffect(() => {
    if (!existing) useMyLocation();
  }, []);

  const save = async () => {
    if (!name.trim()) return Alert.alert('Name', 'Give this place a name.');
    if (!coord) return Alert.alert('Location', 'Put the pin on the map first.');
    setBusy('save');
    const base = existing || newPlace({ name: name.trim(), lat: coord.lat, lng: coord.lng });
    await savePlace({ ...base, name: name.trim(), lat: coord.lat, lng: coord.lng, radius, isClock });
    setBusy(null);
    router.back();
  };

  const remove = () =>
    Alert.alert(`Delete ${existing.name}?`, 'Times already logged here are kept in your history.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deletePlace(existing.id);
          router.back();
        },
      },
    ]);

  return (
    <SafeAreaView style={s.safe} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.top}>
            <Button title="Cancel" kind="quiet" onPress={() => router.back()} />
            <Text style={s.title}>{existing ? 'Edit place' : 'New place'}</Text>
            <Button title="Save" kind="quiet" onPress={save} busy={busy === 'save'} />
          </View>

          <Label>Name</Label>
          <TextInput
            style={[ui.input, { marginBottom: 8 }]}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Shop"
            placeholderTextColor={colors.muted}
          />
          <View style={s.chips}>
            {NAMES.map((n) => <Chip key={n} title={n} active={name === n} onPress={() => setName(n)} />)}
          </View>

          <Label>Location</Label>
          <PlaceMap ref={map} coord={coord} radius={radius} onChange={setCoord} />
          {mapAvailable ? <Text style={s.hint}>Drag the pin or tap the map to move it.</Text> : null}

          <View style={s.searchRow}>
            <TextInput
              style={[ui.input, ui.flex1]}
              value={query}
              onChangeText={setQuery}
              placeholder="Search an address"
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              onSubmitEditing={search}
            />
            <Button title="Find" kind="ghost" onPress={search} busy={busy === 'search'} />
          </View>
          <Button title="📍 Put pin where I'm standing" kind="ghost" onPress={useMyLocation} busy={busy === 'gps'} style={{ marginBottom: 20 }} />

          <Label>Zone size</Label>
          <Text style={[ui.sub, { marginBottom: 10 }]}>
            {fmtRadius(radius)} around the pin. Make it cover the lot where you park. Too small and the phone can miss it; 150 m suits most shops.
          </Text>
          <View style={[s.chips, { marginBottom: 20 }]}>
            {RADII.map((r) => <Chip key={r} title={`${r} m`} active={radius === r} onPress={() => setRadius(r)} />)}
          </View>

          <Card>
            <View style={ui.row}>
              <View style={ui.flex1}>
                <Text style={s.switchLabel}>This is my shop</Text>
                <Text style={ui.sub}>
                  Logs your workday here: Arrived = first time you get here each day, Back = the last time you return after leaving. Only one place can be your shop.
                </Text>
              </View>
              <Switch value={isClock} onValueChange={setIsClock} trackColor={{ false: colors.border, true: colors.success }} thumbColor="#fff" />
            </View>
          </Card>

          {existing ? <Button title="Delete place" kind="danger" onPress={remove} /> : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 40 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
  hint: { fontSize: 12, color: colors.muted, marginTop: -4, marginBottom: 12 },
  searchRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  switchLabel: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 2 },
});
