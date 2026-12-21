import { NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

export default function AppTabs() {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <NativeTabs
      backgroundColor={colors.background}
      indicatorColor={colors.backgroundElement}
      labelStyle={{ selected: { color: colors.text } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/home.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="lokasi">
        <NativeTabs.Trigger.Label>Lokasi</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/lokasi-tersimpan.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      {/* Tab baru: Peta Lokasi (Leaflet WebView) */}
      <NativeTabs.Trigger name="mapwebview">
        <NativeTabs.Trigger.Label>Peta Lokasi</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/map-location-dot.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      {/* Tab baru: Google Maps */}
      <NativeTabs.Trigger name="gmap">
        <NativeTabs.Trigger.Label>Google Maps</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/google-maps.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="forminputlocation">
        <NativeTabs.Trigger.Label>Tambah Data</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          src={require('@/assets/images/tabIcons/location.png')}
          renderingMode="template"
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}