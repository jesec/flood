import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, userEvent, waitFor} from 'storybook/test';

import FloodActions from '@client/actions/FloodActions';
import SettingActions from '@client/actions/SettingActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES, MOCK_TORRENT_STATES} from '@client/storybook-mocks/_fixtures';
import TorrentStore from '@client/stores/TorrentStore';
import UIStore from '@client/stores/UIStore';

import TorrentList from './TorrentList';

const {downloading} = MOCK_TORRENT_STATES;

const meta: Meta<typeof TorrentList> = {
  title: 'Components/TorrentList/TorrentListRowContextMenu',
  component: TorrentList,
  decorators: [
    (Story) => (
      <div style={{height: '400px', display: 'flex', flexDirection: 'column'}}>
        <Story />
      </div>
    ),
  ],
  loaders: [
    async () => {
      MockStateStore.reset();
      MockStateStore.setState({
        torrents: {[downloading.hash]: downloading},
        clientCapabilities: {...MOCK_CLIENT_CAPABILITIES, client: 'qBittorrent', forceStart: true},
      });
      FloodActions.startActivityStream();
      await waitFor(() => expect(TorrentStore.filteredTorrents).toHaveLength(1));
    },
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const SettingsSavedBeforeNewActions: Story = {
  play: async ({canvasElement}) => {
    await SettingActions.saveSettings({
      torrentContextMenuActions: [
        {id: 'start', visible: true},
        {id: 'stop', visible: false},
      ],
    });

    const row = await waitFor(() => canvasElement.querySelector('.torrent')!);
    await userEvent.pointer({keys: '[MouseRight]', target: row});

    await waitFor(() => expect(UIStore.activeContextMenu).not.toBeNull());
    const actions = UIStore.activeContextMenu!.items.map((item) => (item.type === 'action' ? item.action : null));
    await expect(actions).toContain('forceStart');
    await expect(actions).not.toContain('stop');
    UIStore.dismissContextMenu('torrent-list-item');
  },
};
