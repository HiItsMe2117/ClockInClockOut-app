import { forwardRef, useImperativeHandle, useRef } from 'react';
import { View, Text, Platform, StyleSheet } from 'react-native';
import Constants from 'expo-constants';
import MapView, { Marker, Circle } from 'react-native-maps';
import { colors } from '../theme';

// iPhone uses Apple Maps (no key needed). Android uses Google Maps, which needs an API key
// baked into the build (GOOGLE_MAPS_ANDROID_KEY, see README). Without one, show a fallback
// instead of a blank grey map; address search and "use my location" still work.
export const mapAvailable =
  Platform.OS !== 'android' || Boolean(Constants.expoConfig?.android?.config?.googleMaps?.apiKey);

const PlaceMap = forwardRef(function PlaceMap({ coord, radius, onChange }, ref) {
  const map = useRef(null);

  useImperativeHandle(ref, () => ({
    focus(c, r = radius) {
      const delta = Math.max(0.004, (r / 111000) * 6);
      map.current?.animateToRegion({ latitude: c.lat, longitude: c.lng, latitudeDelta: delta, longitudeDelta: delta }, 400);
    },
  }));

  if (!mapAvailable) {
    return (
      <View style={[s.map, s.fallback]}>
        <Text style={s.fallbackText}>
          {coord ? `Pin at ${coord.lat.toFixed(5)}, ${coord.lng.toFixed(5)}` : 'No location yet'}
        </Text>
        <Text style={s.fallbackSub}>Map isn't set up on this Android build. Use the buttons below.</Text>
      </View>
    );
  }

  const delta = Math.max(0.004, (radius / 111000) * 6);
  const set = (e) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    onChange({ lat: latitude, lng: longitude });
  };

  return (
    <MapView
      ref={map}
      style={s.map}
      initialRegion={
        coord
          ? { latitude: coord.lat, longitude: coord.lng, latitudeDelta: delta, longitudeDelta: delta }
          : { latitude: 39.5, longitude: -98.35, latitudeDelta: 40, longitudeDelta: 40 }
      }
      showsUserLocation
      onPress={set}
      onLongPress={set}
    >
      {coord ? (
        <>
          <Circle
            center={{ latitude: coord.lat, longitude: coord.lng }}
            radius={radius}
            strokeColor="rgba(79,142,247,0.9)"
            fillColor="rgba(79,142,247,0.2)"
            strokeWidth={2}
          />
          <Marker
            coordinate={{ latitude: coord.lat, longitude: coord.lng }}
            draggable
            onDragEnd={set}
            pinColor={colors.primary}
          />
        </>
      ) : null}
    </MapView>
  );
});

export default PlaceMap;

const s = StyleSheet.create({
  map: { height: 320, borderRadius: 12, overflow: 'hidden', marginBottom: 12 },
  fallback: { backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center', padding: 20, borderWidth: 1, borderColor: colors.border },
  fallbackText: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 6 },
  fallbackSub: { color: colors.muted, fontSize: 13, textAlign: 'center' },
});
