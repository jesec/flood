import {FC, ReactNode, useEffect, useState} from 'react';
import {setupI18n} from '@lingui/core';
import {I18nProvider} from '@lingui/react';
import {observer} from 'mobx-react-lite';

import detectLocale from '@client/util/detectLocale';
import Languages from '@client/constants/Languages';
import SettingStore from '@client/stores/SettingStore';

import {messages as EN} from './strings/en.json?lingui';

import type {Language} from '@client/constants/Languages';
import type {LocaleConfig} from '@client/util/detectLocale';

const messagesCache: Partial<Record<Exclude<Language, 'auto'>, Record<string, string[]>>> = {en: EN};

// Deluge exposes the same category controls under its native Label terminology.
const delugeLabels = {
  'alert.torrent.category.update.failed': 'alert.torrent.label.update.failed',
  'filter.category.title': 'filter.label.title',
  'filter.uncategorized': 'filter.unlabeled',
  'settings.ui.sidebar.filter.category': 'settings.ui.sidebar.filter.label',
  'torrents.add.category': 'torrents.properties.label',
  'torrents.properties.category': 'torrents.properties.label',
  'torrents.list.context.set.category': 'torrents.set.label',
  'torrents.set.category.button.set': 'torrents.set.label',
  'torrents.set.category.enter.category': 'torrents.select.label',
  'torrents.set.category.heading': 'torrents.set.label',
};

async function loadMessages(locale: Exclude<Language, 'auto'>) {
  const {messages} = await import(`./strings/${locale}.json?lingui`);

  messagesCache[locale] = messages;

  return messages;
}

async function getMessages(locale: Exclude<Language, 'auto'>): Promise<Record<string, string[]>> {
  const cached = messagesCache[locale];
  if (cached != null) {
    return cached;
  }

  return loadMessages(locale);
}

interface AsyncIntlProviderProps {
  children: ReactNode;
}

const AsyncIntlProvider: FC<AsyncIntlProviderProps> = observer(({children}: AsyncIntlProviderProps) => {
  const [i18n] = useState(() => setupI18n({locale: 'en', messages: {en: EN}}));
  const {language} = SettingStore.floodSettings;
  const useLabels = SettingStore.clientCapabilities?.client === 'Deluge';

  useEffect(() => {
    let active = true;
    let validatedLocale: LocaleConfig;
    if (language == null || language === 'auto' || !Object.prototype.hasOwnProperty.call(Languages, language)) {
      validatedLocale = detectLocale();
    } else {
      validatedLocale = {
        locale: language,
        language,
      };
    }

    (async () => {
      const messages = {...EN, ...(await getMessages(validatedLocale.language))};
      if (!active) {
        return;
      }

      if (useLabels) {
        for (const [category, label] of Object.entries(delugeLabels)) {
          messages[category] = messages[label];
        }
      }
      i18n.loadAndActivate({locale: validatedLocale.locale, messages});
    })();

    return () => {
      active = false;
    };
  }, [i18n, language, useLabels]);

  return <I18nProvider i18n={i18n}>{children}</I18nProvider>;
});

export default AsyncIntlProvider;
