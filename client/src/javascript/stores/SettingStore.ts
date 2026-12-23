import {makeAutoObservable} from 'mobx';

import {defaultFloodSettings} from '@shared/schema/FloodSettings';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';
import type {ClientSettings} from '@shared/types/ClientSettings';
import type {FloodSettings} from '@shared/types/FloodSettings';

class SettingStore {
  fetchStatus = {
    clientSettingsFetched: false,
    floodSettingsFetched: false,
  };

  clientCapabilities: ClientCapabilities | null = null;
  clientCategories: Array<string> = [];
  clientTags: Array<string> | null = null;
  clientSettings: ClientSettings | null = null;

  // Default settings are overridden by settings stored in database.
  floodSettings: FloodSettings = {...defaultFloodSettings};

  get totalCellWidth() {
    return this.floodSettings.torrentListColumns.reduce((accumulator, {id, visible}) => {
      const width = Number(this.floodSettings.torrentListColumnWidths[id]);

      if (!visible || Number.isNaN(width)) {
        return accumulator;
      }

      return accumulator + width;
    }, 0);
  }

  constructor() {
    makeAutoObservable(this);
  }

  handleClientCapabilitiesFetchSuccess(capabilities: ClientCapabilities) {
    this.clientCapabilities = capabilities;
  }

  handleClientCategoriesUpdate(categories: Array<string>) {
    this.clientCategories = categories;
  }

  handleClientTagsUpdate(tags: Array<string> | null) {
    this.clientTags = tags;
  }

  addClientTags(tags?: Array<string>) {
    if (this.clientTags != null && tags?.length) {
      this.clientTags = [...new Set([...this.clientTags, ...tags])];
    }
  }

  addClientCategory(category: string) {
    if (category !== '' && !this.clientCategories.includes(category)) {
      this.clientCategories = [...this.clientCategories, category];
    }
  }

  handleClientSettingsFetchSuccess(settings: ClientSettings) {
    this.fetchStatus.clientSettingsFetched = true;
    this.clientSettings = settings;
  }

  handleSettingsFetchSuccess(settings: Partial<FloodSettings>): void {
    this.fetchStatus.floodSettingsFetched = true;
    Object.assign(this.floodSettings, settings);
  }

  saveFloodSettings(settings: Partial<FloodSettings>) {
    Object.assign(this.floodSettings, settings);
  }

  saveClientSettings(settings: Partial<ClientSettings>) {
    if (this.clientSettings == null) {
      return;
    }

    Object.assign(this.clientSettings, settings);
  }
}

export default new SettingStore();
