import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/context';
import { colors } from '../../src/theme';
import { livePlaces, MAX_PLACES } from '../../src/logic';
import { Card, Button, ui } from '../../src/components/ui';
import { fmtRadius } from '../../src/format';

export default function PlacesScreen() {
  const { state } = useApp();
  const router = useRouter();
  const places = livePlaces(state).sort((a, b) => Number(b.isClock) - Number(a.isClock) || a.name.localeCompare(b.name));
  const open = (id, extra = {}) => router.push({ pathname: '/place/[id]', params: { id, ...extra } });

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={[ui.heading, { marginBottom: 4 }]}>Places</Text>
        <Text style={[ui.sub, { marginBottom: 16 }]}>
          Tap a place to move its pin or change its size. Your shop logs your workday: first arrival and last return each day. Other places just log when you come and go.
        </Text>

        {places.map((p) => (
          <TouchableOpacity key={p.id} onPress={() => open(p.id)} activeOpacity={0.7}>
            <Card style={s.place}>
              <Ionicons name={p.isClock ? 'business' : 'location'} size={22} color={p.isClock ? colors.success : colors.primary} />
              <View style={ui.flex1}>
                <Text style={s.name}>{p.name}</Text>
                <Text style={ui.sub}>
                  {p.isClock ? 'Your shop · ' : ''}{fmtRadius(p.radius)} zone
                  {state.presence[p.id] ? ' · you\'re here' : ''}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Card>
          </TouchableOpacity>
        ))}

        {places.length < MAX_PLACES ? (
          <Button
            title="+ Add a place"
            kind="ghost"
            onPress={() => open('new', places.some((p) => p.isClock) ? {} : { clock: '1', name: 'Shop' })}
          />
        ) : (
          <Text style={ui.sub}>You've hit the {MAX_PLACES}-place limit your phone allows.</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  place: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 17, fontWeight: '700', color: colors.text, marginBottom: 2 },
});
