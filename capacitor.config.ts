import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.macalfer.app',
  appName: 'MacAlfer',
  webDir: 'build',
  backgroundColor: '#1a1a2e',
  ios: {
    scrollEnabled: true,
    contentInset: 'never',
    allowsLinkPreview: false
  },
  plugins: {
    Browser: {
      presentationStyle: 'fullscreen'
    }
  }
};

export default config;