import React, {FC, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {Trans} from '@lingui/react';

import {Form, FormRow, Textbox} from '@client/ui';
import SettingStore from '@client/stores/SettingStore';

import {FloodSettings} from '@shared/types/FloodSettings';
import {ClientSettings} from '@shared/types/ClientSettings';

import {getChangedClientSetting, handleClientSettingChange} from './SettingsUtils';
import ModalFormSectionHeader from '../ModalFormSectionHeader';

const processSpeedsForDisplay = (speeds: number[]): string | undefined => {
  if (!speeds || speeds.length === 0) {
    return undefined;
  }

  return speeds.join(', ');
};

const processSpeedsForSave = (speeds = ''): number[] => {
  if (speeds === '') {
    return [];
  }

  return speeds
    .replace(/\s/g, '')
    .split(',')
    .map((speed) => Number(speed));
};

interface BandwidthTabProps {
  onSettingsChange: (changeSettings: Partial<FloodSettings>) => void;
  onClientSettingsChange: (changeSettings: Partial<ClientSettings>) => void;
}

const BandwidthTab: FC<BandwidthTabProps> = observer(
  ({onSettingsChange, onClientSettingsChange}: BandwidthTabProps) => {
    const [changedClientSettings, setChangedClientSettings] = useState<Partial<ClientSettings>>({});

    const supportedClientSettings = SettingStore.clientCapabilities?.clientSettings ?? [];
    const isSupported = (key: keyof ClientSettings) => supportedClientSettings.includes(key);

    const hasSpeedSettings = isSupported('throttleGlobalDownSpeed') || isSupported('throttleGlobalUpSpeed');
    const hasUploadSlotSettings = isSupported('throttleMaxUploads') || isSupported('throttleMaxUploadsGlobal');
    const hasDownloadSlotSettings = isSupported('throttleMaxDownloads') || isSupported('throttleMaxDownloadsGlobal');

    return (
      <Form
        onChange={({
          event,
          formData,
        }: {
          event: Event | React.SyntheticEvent<HTMLFormElement>;
          formData: Record<string, unknown>;
        }) => {
          const inputElement = event.target as HTMLInputElement;

          if (inputElement.name === 'dropdownPresetDownload' || inputElement.name === 'dropdownPresetUpload') {
            onSettingsChange({
              speedLimits: {
                download: processSpeedsForSave(formData.dropdownPresetDownload as string),
                upload: processSpeedsForSave(formData.dropdownPresetUpload as string),
              },
            });

            return;
          }

          const newChangedClientSettings = {
            ...changedClientSettings,
            ...handleClientSettingChange(event),
          };

          setChangedClientSettings(newChangedClientSettings);
          onClientSettingsChange(newChangedClientSettings);
        }}
      >
        <ModalFormSectionHeader>
          <Trans id="settings.bandwidth.transferrate.heading" />
        </ModalFormSectionHeader>
        <FormRow>
          <Textbox
            defaultValue={
              SettingStore.floodSettings.speedLimits != null
                ? processSpeedsForDisplay(SettingStore.floodSettings.speedLimits.download)
                : 0
            }
            label={<Trans id="settings.bandwidth.transferrate.dropdown.preset.download.label" />}
            id="dropdownPresetDownload"
          />
        </FormRow>
        <FormRow>
          <Textbox
            defaultValue={
              SettingStore.floodSettings.speedLimits != null
                ? processSpeedsForDisplay(SettingStore.floodSettings.speedLimits.upload)
                : 0
            }
            label={<Trans id="settings.bandwidth.transferrate.dropdown.preset.upload.label" />}
            id="dropdownPresetUpload"
          />
        </FormRow>
        {hasSpeedSettings && (
          <FormRow>
            {isSupported('throttleGlobalDownSpeed') && (
              <Textbox
                defaultValue={getChangedClientSetting(changedClientSettings, 'throttleGlobalDownSpeed')}
                label={
                  <div>
                    <Trans id="settings.bandwidth.transferrate.global.throttle.download" />{' '}
                    <em className="unit">(B/s)</em>
                  </div>
                }
                id="throttleGlobalDownSpeed"
              />
            )}
            {isSupported('throttleGlobalUpSpeed') && (
              <Textbox
                defaultValue={getChangedClientSetting(changedClientSettings, 'throttleGlobalUpSpeed')}
                label={
                  <div>
                    <Trans id="settings.bandwidth.transferrate.global.throttle.upload" />{' '}
                    <em className="unit">(B/s)</em>
                  </div>
                }
                id="throttleGlobalUpSpeed"
              />
            )}
          </FormRow>
        )}
        {(hasUploadSlotSettings || hasDownloadSlotSettings) && (
          <>
            <ModalFormSectionHeader>
              <Trans id="settings.bandwidth.slots.heading" />
            </ModalFormSectionHeader>
            {hasUploadSlotSettings && (
              <FormRow>
                {isSupported('throttleMaxUploads') && (
                  <Textbox
                    defaultValue={getChangedClientSetting(changedClientSettings, 'throttleMaxUploads')}
                    label={<Trans id="settings.bandwidth.slots.upload.label" />}
                    id="throttleMaxUploads"
                  />
                )}
                {isSupported('throttleMaxUploadsGlobal') && (
                  <Textbox
                    defaultValue={getChangedClientSetting(changedClientSettings, 'throttleMaxUploadsGlobal')}
                    label={<Trans id="settings.bandwidth.slots.upload.global.label" />}
                    id="throttleMaxUploadsGlobal"
                  />
                )}
              </FormRow>
            )}
            {hasDownloadSlotSettings && (
              <FormRow>
                {isSupported('throttleMaxDownloads') && (
                  <Textbox
                    defaultValue={getChangedClientSetting(changedClientSettings, 'throttleMaxDownloads')}
                    label={<Trans id="settings.bandwidth.slots.download.label" />}
                    id="throttleMaxDownloads"
                  />
                )}
                {isSupported('throttleMaxDownloadsGlobal') && (
                  <Textbox
                    defaultValue={getChangedClientSetting(changedClientSettings, 'throttleMaxDownloadsGlobal')}
                    label={<Trans id="settings.bandwidth.slots.download.global.label" />}
                    id="throttleMaxDownloadsGlobal"
                  />
                )}
              </FormRow>
            )}
          </>
        )}
      </Form>
    );
  },
);

export default BandwidthTab;
