import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, userEvent, waitFor, within} from 'storybook/test';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

import FloodActions from '@client/actions/FloodActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
import SettingStore from '@client/stores/SettingStore';
import UIStore from '@client/stores/UIStore';

import SettingsModal from './SettingsModal';

const meta: Meta<typeof SettingsModal> = {
  title: 'Components/SettingsModal',
  component: SettingsModal,
  parameters: {
    layout: 'fullscreen',
  },
  loaders: [
    async () => {
      MockStateStore.reset();
      FloodActions.startActivityStream();
      UIStore.setActiveModal({id: 'settings'});
    },
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const FullCapabilities: Story = {
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    expect(await canvas.findByText('Slot Availability')).toBeInTheDocument();

    await userEvent.click(canvas.getByRole('button', {name: 'Connectivity'}));
    expect(await canvas.findByText('Peers')).toBeInTheDocument();

    await userEvent.click(canvas.getByRole('button', {name: 'Resources'}));
    expect(await canvas.findByText('Memory')).toBeInTheDocument();
  },
};

const delugeClientSettings: ClientCapabilities['clientSettings'] = [
  'dht',
  'directoryDefault',
  'networkLocalAddress',
  'networkPortRandom',
  'networkPortRange',
  'protocolPex',
  'throttleGlobalDownSpeed',
  'throttleGlobalUpSpeed',
  'throttleMaxUploads',
  'throttleMaxUploadsGlobal',
];

export const RestrictedClient: Story = {
  loaders: [
    async () => {
      MockStateStore.reset();
      MockStateStore.setState({
        clientCapabilities: {
          ...MOCK_CLIENT_CAPABILITIES,
          client: 'Deluge',
          clientSettings: delugeClientSettings,
        },
      });
      FloodActions.startActivityStream();
      UIStore.setActiveModal({id: 'settings'});
    },
  ],
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.queryByText('Download Slots Per Torrent')).not.toBeInTheDocument());
    expect(canvas.getByText('Transfer Rate Throttles')).toBeInTheDocument();

    await userEvent.click(canvas.getByRole('button', {name: 'Connectivity'}));
    await waitFor(() => expect(canvas.queryByText('Peers')).not.toBeInTheDocument());
    expect(canvas.getByText('Incoming Connections')).toBeInTheDocument();

    await userEvent.click(canvas.getByRole('button', {name: 'Resources'}));
    await waitFor(() => expect(canvas.queryByText('Memory')).not.toBeInTheDocument());
    expect(canvas.getByText('Disk')).toBeInTheDocument();
  },
};

export const TransferTotals: Story = {
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);
    const resetLabel = 'Reset downloaded and uploaded totals';

    await userEvent.click(await canvas.findByRole('button', {name: 'User Interface'}));
    const label = await canvas.findByText('Keep totals when the torrent client restarts');
    const toggle = within(label.closest('li') as HTMLElement).getByRole('checkbox', {hidden: true});
    expect(toggle).toBeChecked();
    expect(canvas.getByRole('button', {name: resetLabel})).toBeInTheDocument();

    // Without kept totals there is nothing to reset
    await userEvent.click(toggle);
    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(canvas.queryByRole('button', {name: resetLabel})).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole('button', {name: 'Save Settings'}));
    await waitFor(() => expect(SettingStore.floodSettings.keepTransferTotals).toBe(false));
  },
};
