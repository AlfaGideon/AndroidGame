import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.alfagideon.gamedevstudio',
  appName: 'GameDev Agent Studio',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
