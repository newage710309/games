import { createI18n } from '@shared/i18n';
import en from './en.json';
import ja from './ja.json';

export type TextKey = keyof typeof ja;

export const i18n = createI18n<TextKey>({ ja, en }, 'ja');
export const t = i18n.t;
