import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useApp } from '../../src/context';
import { colors } from '../../src/theme';
import { fmtTime, fmtDate } from '../../src/format';

const RADIUS_OPTIONS = [100, 150, 200, 300, 500];

export default function LocationsScreen() {
  const { state, updateState } = useApp();
  const [loading, setLoading] = useState(null); // 'work' | 'shop' | null

  const setLocation = async (type) => {
    setLoading(type);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required to save your position.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const loc = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        setAt: new Date().toISOString(),
      };
      await updateState({ [type === 'work' ? 'workLocation' : 'shopLocation']: loc });
    } catch (e) {
      Alert.alert('GPS Error', e.message || 'Could not get your location. Try again.');
    } finally {
      setLoading(null);
    }
  };

  const clearLocation = (type) => {
    Alert.alert(
      'Clear Location',
      `Remove the saved ${type === 'work' ? 'work site' : 'shop'} location?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => updateState({ [type === 'work' ? 'workLocation' : 'shopLocation']: null }),
        },
      ]
    );
  };

  const { workLocation, shopLocation, radius } = state;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.heading}>Locations</Text>

        <View style={s.notice}>
          <Text style={s.noticeText}>
            📌 Stand at each location and tap "Set to Current" to save it.
          </Text>
        </View>

        {/* Work Location */}
        <LocationCard
          title="Work Site"
          location={workLocation}
          loading={loading === 'work'}
          onSet={() => setLocation('work')}
          onClear={() => clearLocation('work')}
        />

        {/* Shop Location */}
        <LocationCard
          title="Shop / Depot"
          location={shopLocation}
          loading={loading === 'shop'}
          onSet={() => setLocation('shop')}
          onClear={() => clearLocation('shop')}
        />

        {/* Radius */}
        <View style={s.card}>
          <Text style={s.cardLabel}>DETECTION RADIUS</Text>
          <Text style={s.radiusValue}>{radius}m</Text>
          <Text style={s.radiusSub}>How close you need to be to trigger clock in/out</Text>
          <View style={s.radiusBtns}>
            {RADIUS_OPTIONS.map((r) => (
              <TouchableOpacity
                key={r}
                style={[s.radiusBtn, radius === r && s.radiusBtnActive]}
                onPress={() => updateState({ radius: r })}
              >
                <Text style={[s.radiusBtnText, radius === r && s.radiusBtnTextActive]}>
                  {r}m
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function LocationCard({ title, location, loading, onSet, onClear }) {
  return (
    <View style={s.card}>
      <Text style={s.cardLabel}>{title.toUpperCase()}</Text>
      {location ? (
        <>
          <Text style={s.coords}>
            {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
          </Text>
          <Text style={s.setTime}>
            Set {fmtDate(location.setAt)} at {fmtTime(location.setAt)}
          </Text>
        </>
      ) : (
        <Text style={s.unset}>Not set</Text>
      )}
      <View style={s.btnRow}>
        <TouchableOpacity
          style={[s.btn, s.btnPrimary, loading && s.btnDisabled]}
          onPress={onSet}
          disabled={!!loading}
        >
          <Text style={s.btnPrimaryText}>{loading ? 'Getting GPS…' : '📍 Set to Current'}</Text>
        </TouchableOpacity>
        {location && (
          <TouchableOpacity style={[s.btn, s.btnDanger]} onPress={onClear}>
            <Text style={s.btnDangerText}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 24 },
  heading: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 16 },

  notice: {
    backgroundColor: 'rgba(79,142,247,0.1)',
    borderWidth: 1, borderColor: 'rgba(79,142,247,0.2)',
    borderRadius: 10, padding: 12, marginBottom: 12,
  },
  noticeText: { fontSize: 13, color: '#90b8ff', lineHeight: 20 },

  card: {
    backgroundColor: colors.surface, borderRadius: 12,
    padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border,
  },
  cardLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 1,
    color: colors.muted, marginBottom: 8,
  },
  coords: { fontSize: 15, fontWeight: '600', color: colors.text, fontVariant: ['tabular-nums'], marginBottom: 2 },
  setTime: { fontSize: 12, color: colors.muted, marginBottom: 12 },
  unset: { fontSize: 15, color: colors.muted, fontStyle: 'italic', marginBottom: 12 },

  btnRow: { flexDirection: 'row', gap: 8 },
  btn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, flex: 1, alignItems: 'center' },
  btnPrimary: { backgroundColor: colors.primary },
  btnPrimaryText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  btnDanger: { backgroundColor: 'rgba(239,68,68,0.15)' },
  btnDangerText: { color: colors.danger, fontSize: 14, fontWeight: '700' },
  btnDisabled: { opacity: 0.6 },

  radiusValue: { fontSize: 28, fontWeight: '800', color: colors.text, marginBottom: 4 },
  radiusSub: { fontSize: 12, color: colors.muted, marginBottom: 14 },
  radiusBtns: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  radiusBtn: {
    paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8,
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border,
  },
  radiusBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  radiusBtnText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  radiusBtnTextActive: { color: '#fff' },
});
