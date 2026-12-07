import { Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';

// Where things stand, without prompting:
//   location: 'always' | 'whenInUse' | 'denied' | 'notAsked'
//   precise:  false only when Android has "Approximate" location (geofences need precise)
//   notifications: whether clock-in/out alerts can be shown
export async function getPermissionHealth() {
  const [fg, bg, notif] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
    Notifications.getPermissionsAsync(),
  ]);
  const location =
    bg.status === 'granted' ? 'always'
    : fg.status === 'granted' ? 'whenInUse'
    : fg.status === 'undetermined' ? 'notAsked'
    : 'denied';
  return {
    location,
    precise: Platform.OS !== 'android' || fg.android?.accuracy !== 'coarse',
    notifications: notif.granted || notif.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL,
    notificationsAsked: notif.status !== 'undetermined',
  };
}

// Walk through the system prompts for Always. Returns 'always', or 'settings' when the phone
// won't show a prompt any more (declined before) and the person has to flip it in Settings.
export async function requestAlways() {
  let fg = await Location.getForegroundPermissionsAsync();
  if (fg.status !== 'granted') {
    if (!fg.canAskAgain) return 'settings';
    fg = await Location.requestForegroundPermissionsAsync();
    if (fg.status !== 'granted') return 'settings';
  }
  let bg = await Location.getBackgroundPermissionsAsync();
  if (bg.status === 'granted') return 'always';
  if (!bg.canAskAgain) return 'settings';
  // iPhone: shows "Change to Always Allow" (only ever once). Android 11+: opens the location settings page.
  bg = await Location.requestBackgroundPermissionsAsync();
  return bg.status === 'granted' ? 'always' : 'settings';
}

export async function requestNotifications() {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (cur.status !== 'undetermined' && !cur.canAskAgain) {
    Linking.openSettings();
    return false;
  }
  return (await Notifications.requestPermissionsAsync()).granted;
}

// Opens this app's page in the phone's Settings.
export const openSettings = () => Linking.openSettings();

export const SETTINGS_STEPS =
  Platform.OS === 'ios'
    ? 'Settings opens on Backpunch. Tap Location, choose "Always", and make sure "Precise Location" is on.'
    : 'Settings opens on Backpunch. Tap Permissions → Location, choose "Allow all the time", and turn on "Use precise location".';
