// Extends app.json. Adds the Google Maps key for Android builds when GOOGLE_MAPS_ANDROID_KEY is set
// (iPhone uses Apple Maps and needs no key). Kept out of app.json so the key isn't committed.
module.exports = ({ config }) => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_KEY;
  if (!mapsKey) return config;
  return {
    ...config,
    android: {
      ...config.android,
      config: { ...(config.android?.config || {}), googleMaps: { apiKey: mapsKey } },
    },
  };
};
