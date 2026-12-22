import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.smartelearning.lexcoria',
  appName: 'Lexcoria',
  webDir: 'dist-ios',
  backgroundColor: '#071b37',
  loggingBehavior: 'debug',
  ios: {
    path: 'native/ios',
    contentInset: 'never',
    preferredContentMode: 'mobile',
  },
};

export default config;
