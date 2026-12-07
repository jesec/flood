import {FC, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {Trans} from '@lingui/react';

import SettingStore from '@client/stores/SettingStore';
import {Checkbox, Form, FormRow, Textbox} from '@client/ui';

import {ClientSettings} from '@shared/types/ClientSettings';

import {getChangedClientSetting, handleClientSettingChange} from './SettingsUtils';
import ModalFormSectionHeader from '../ModalFormSectionHeader';

interface ConnectivityTabProps {
  onClientSettingsChange: (changeSettings: Partial<ClientSettings>) => void;
}

const ConnectivityTab: FC<ConnectivityTabProps> = observer(({onClientSettingsChange}: ConnectivityTabProps) => {
  const [changedClientSettings, setChangedClientSettings] = useState<Partial<ClientSettings>>({});

  const supportedClientSettings = SettingStore.clientCapabilities?.clientSettings ?? [];
  const isSupported = (key: keyof ClientSettings) => supportedClientSettings.includes(key);

  const hasIncomingPortSettings =
    isSupported('networkPortRange') || isSupported('networkPortRandom') || isSupported('networkPortOpen');
  const hasNetworkSettings = isSupported('networkLocalAddress') || isSupported('networkHttpMaxOpen');
  const hasDpdSettings = isSupported('dhtPort') || isSupported('dht') || isSupported('protocolPex');
  const hasPeerCountSettings =
    isSupported('throttleMinPeersNormal') ||
    isSupported('throttleMaxPeersNormal') ||
    isSupported('throttleMinPeersSeed') ||
    isSupported('throttleMaxPeersSeed') ||
    isSupported('trackersNumWant');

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
      {hasIncomingPortSettings && (
        <>
          <ModalFormSectionHeader>
            <Trans id="settings.connectivity.incoming.heading" />
          </ModalFormSectionHeader>
          <FormRow>
            {isSupported('networkPortRange') && (
              <Textbox
                defaultValue={getChangedClientSetting(changedClientSettings, 'networkPortRange')}
                id="networkPortRange"
                label={<Trans id="settings.connectivity.port.range.label" />}
                width="one-quarter"
              />
            )}
            {isSupported('networkPortRandom') && (
              <Checkbox
                defaultChecked={getChangedClientSetting(changedClientSettings, 'networkPortRandom')}
                grow={false}
                id="networkPortRandom"
                labelOffset
                matchTextboxHeight
              >
                <Trans id="settings.connectivity.port.randomize.label" />
              </Checkbox>
            )}
            {isSupported('networkPortOpen') && (
              <Checkbox
                defaultChecked={getChangedClientSetting(changedClientSettings, 'networkPortOpen')}
                grow={false}
                id="networkPortOpen"
                labelOffset
                matchTextboxHeight
              >
                <Trans id="settings.connectivity.port.open.label" />
              </Checkbox>
            )}
          </FormRow>
          {hasNetworkSettings && (
            <FormRow>
              {isSupported('networkLocalAddress') && (
                <Textbox
                  defaultValue={getChangedClientSetting(changedClientSettings, 'networkLocalAddress')}
                  id="networkLocalAddress"
                  label={<Trans id="settings.connectivity.ip.hostname.label" />}
                />
              )}
              {isSupported('networkHttpMaxOpen') && (
                <Textbox
                  defaultValue={getChangedClientSetting(changedClientSettings, 'networkHttpMaxOpen')}
                  id="networkHttpMaxOpen"
                  label={<Trans id="settings.connectivity.max.http.connections" />}
                />
              )}
            </FormRow>
          )}
        </>
      )}
      {hasDpdSettings && (
        <>
          <ModalFormSectionHeader>
            <Trans id="settings.connectivity.dpd.heading" />
          </ModalFormSectionHeader>
          <FormRow>
            {isSupported('dhtPort') && (
              <Textbox
                defaultValue={getChangedClientSetting(changedClientSettings, 'dhtPort')}
                id="dhtPort"
                label={<Trans id="settings.connectivity.dht.port.label" />}
                width="one-quarter"
              />
            )}
            {isSupported('dht') && (
              <Checkbox
                defaultChecked={getChangedClientSetting(changedClientSettings, 'dht')}
                grow={false}
                id="dht"
                labelOffset
                matchTextboxHeight
              >
                <Trans id="settings.connectivity.dht.label" />
              </Checkbox>
            )}
            {isSupported('protocolPex') && (
              <Checkbox
                defaultChecked={getChangedClientSetting(changedClientSettings, 'protocolPex')}
                grow={false}
                id="protocolPex"
                labelOffset
                matchTextboxHeight
              >
                <Trans id="settings.connectivity.peer.exchange.label" />
              </Checkbox>
            )}
          </FormRow>
        </>
      )}
      {hasPeerCountSettings && (
        <>
          <ModalFormSectionHeader>
            <Trans id="settings.connectivity.peers.heading" />
          </ModalFormSectionHeader>
          {(isSupported('throttleMinPeersNormal') || isSupported('throttleMaxPeersNormal')) && (
            <FormRow>
              {isSupported('throttleMinPeersNormal') && (
                <Textbox
                  defaultValue={getChangedClientSetting(changedClientSettings, 'throttleMinPeersNormal')}
                  id="throttleMinPeersNormal"
                  label={<Trans id="settings.connectivity.peers.min.label" />}
                />
              )}
              {isSupported('throttleMaxPeersNormal') && (
                <Textbox
                  defaultValue={getChangedClientSetting(changedClientSettings, 'throttleMaxPeersNormal')}
                  id="throttleMaxPeersNormal"
                  label={<Trans id="settings.connectivity.peers.max.label" />}
                />
              )}
            </FormRow>
          )}
          {(isSupported('throttleMinPeersSeed') || isSupported('throttleMaxPeersSeed')) && (
            <FormRow>
              {isSupported('throttleMinPeersSeed') && (
                <Textbox
                  defaultValue={getChangedClientSetting(changedClientSettings, 'throttleMinPeersSeed')}
                  id="throttleMinPeersSeed"
                  label={<Trans id="settings.connectivity.peers.seeding.min.label" />}
                />
              )}
              {isSupported('throttleMaxPeersSeed') && (
                <Textbox
                  defaultValue={getChangedClientSetting(changedClientSettings, 'throttleMaxPeersSeed')}
                  id="throttleMaxPeersSeed"
                  label={<Trans id="settings.connectivity.peers.seeding.max.label" />}
                />
              )}
            </FormRow>
          )}
          {isSupported('trackersNumWant') && (
            <FormRow>
              <Textbox
                defaultValue={getChangedClientSetting(changedClientSettings, 'trackersNumWant')}
                id="trackersNumWant"
                label={<Trans id="settings.connectivity.peers.desired.label" />}
                width="one-half"
              />
            </FormRow>
          )}
        </>
      )}
    </Form>
  );
});

export default ConnectivityTab;
