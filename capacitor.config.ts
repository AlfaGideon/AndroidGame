import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: process.env.STUDIO_BUILD ? 'com.alfagideon.modelstudio' : 'com.alfagideon.bastionchronicles',
  appName: process.env.STUDIO_BUILD ? 'Бастион — Модели' : 'Bastion Chronicles RPG',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
