import {FC, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {Trans} from '@lingui/react';

import SettingStore from '@client/stores/SettingStore';
import {Checkbox, Form, FormRow, Textbox} from '@client/ui';

import {ClientSettings} from '@shared/types/ClientSettings';

import {getChangedClientSetting, handleClientSettingChange} from './SettingsUtils';
import ModalFormSectionHeader from '../ModalFormSectionHeader';

interface ResourcesTabProps {
  onClientSettingsChange: (changeSettings: Partial<ClientSettings>) => void;
}

const ResourcesTab: FC<ResourcesTabProps> = observer(({onClientSettingsChange}: ResourcesTabProps) => {
  const [changedClientSettings, setChangedClientSettings] = useState<Partial<ClientSettings>>({});

  const supportedClientSettings = SettingStore.clientCapabilities?.clientSettings ?? [];
  const isSupported = (key: keyof ClientSettings) => supportedClientSettings.includes(key);

  const hasDiskSettings =
    isSupported('directoryDefault') || isSupported('networkMaxOpenFiles') || isSupported('piecesHashOnCompletion');

  return (
    <Form
      onChange={({event}) => {
        const newChangedClientSettings = {
          ...changedClientSettings,
          ...handleClientSettingChange(event),
        };

        setChangedClientSettings(newChangedClientSettings);
        onClientSettingsChange(newChangedClientSettings);
      }}
    >
      {hasDiskSettings && (
        <>
          <ModalFormSectionHeader>
            <Trans id="settings.resources.disk.heading" />
          </ModalFormSectionHeader>
          {isSupported('directoryDefault') && (
            <FormRow>
              <Textbox
                defaultValue={getChangedClientSetting(changedClientSettings, 'directoryDefault')}
                id="directoryDefault"
                label={<Trans id="settings.resources.disk.download.location.label" />}
              />
            </FormRow>
          )}
          {(isSupported('networkMaxOpenFiles') || isSupported('piecesHashOnCompletion')) && (
            <FormRow>
              {isSupported('networkMaxOpenFiles') && (
                <Textbox
                  defaultValue={getChangedClientSetting(changedClientSettings, 'networkMaxOpenFiles')}
                  id="networkMaxOpenFiles"
                  label={<Trans id="settings.resources.max.open.files" />}
                  width="one-half"
                />
              )}
              {isSupported('piecesHashOnCompletion') && (
                <Checkbox
                  defaultChecked={getChangedClientSetting(changedClientSettings, 'piecesHashOnCompletion')}
                  grow={false}
                  id="piecesHashOnCompletion"
                  labelOffset
                  matchTextboxHeight
                >
                  <Trans id="settings.resources.disk.check.hash.label" />
                </Checkbox>
              )}
            </FormRow>
          )}
        </>
      )}
      {isSupported('piecesMemoryMax') && (
        <>
          <ModalFormSectionHeader>
            <Trans id="settings.resources.memory.heading" />
          </ModalFormSectionHeader>
          <FormRow>
            <Textbox
              defaultValue={getChangedClientSetting(changedClientSettings, 'piecesMemoryMax')}
              id="piecesMemoryMax"
              label={
                <div>
                  <Trans id="settings.resources.memory.max.label" /> <em className="unit">(MB)</em>
                </div>
              }
              width="one-half"
            />
          </FormRow>
        </>
      )}
    </Form>
  );
});

export default ResourcesTab;
