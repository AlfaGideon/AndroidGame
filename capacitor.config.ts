import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.alfagideon.bastionchronicles',
  appName: 'Bastion Chronicles RPG',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
