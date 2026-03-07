import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zhCN from './locales/zh-CN';
import zhTW from './locales/zh-TW';
import en from './locales/en';

const STORAGE_KEY = 'openclaw-locale';

const savedLocale = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
const getBrowserLocale = () => {
  const lang = navigator.language;
  if (lang?.startsWith('zh')) return lang?.includes('TW') || lang?.includes('HK') ? 'zh-TW' : 'zh-CN';
  if (lang?.startsWith('en')) return 'en';
  return 'zh-CN';
};
const defaultLocale = savedLocale || getBrowserLocale();

i18n
  .use(initReactI18next)
  .init({
    resources: {
      'zh-CN': { translation: zhCN },
      'zh-TW': { translation: zhTW },
      en: { translation: en },
    },
    lng: defaultLocale,
    fallbackLng: 'zh-CN',
    interpolation: {
      escapeValue: false, // React already escapes
    },
  });

i18n.on('languageChanged', (lng) => {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, lng);
  }
});

export default i18n;
