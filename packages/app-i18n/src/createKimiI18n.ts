import { createI18n, type I18n } from 'vue-i18n';
import en from './locales/en';

export const messages: { en: typeof en; zh?: typeof en } = { en };


export function detect(): 'en' | 'zh' {
  return 'en';
}

export type KimiI18n = I18n<typeof messages, {}, {}, string, false>;

export function createKimiI18n(opts: { locale?: string }): KimiI18n {
  const locale = opts.locale ?? detect();
  return createI18n({
    legacy: false,
    locale,
    fallbackLocale: 'en',
    messages,
    warnHtmlMessage: false,
  });
}
