import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, spyOn, userEvent, waitFor} from 'storybook/test';

import FloodActions from '@client/actions/FloodActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_TORRENT_STATES} from '@client/storybook-mocks/_fixtures';
import TorrentActions from '@client/actions/TorrentActions';
import SettingStore from '@client/stores/SettingStore';
import TorrentStore from '@client/stores/TorrentStore';
import UIStore from '@client/stores/UIStore';

import TorrentList from './TorrentList';
import {TEST_TIMEOUTS, createMockMouseEvent} from '../../test-utils/storybook-helpers';

const {downloading, seeding} = MOCK_TORRENT_STATES;

const meta: Meta<typeof TorrentList> = {
  title: 'Components/TorrentList/TorrentList',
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
      UIStore.setActiveModal(null);
      MockStateStore.reset();
      MockStateStore.setState({torrents: {[downloading.hash]: downloading, [seeding.hash]: seeding}});
      FloodActions.startActivityStream();

      await waitFor(() => expect(TorrentStore.filteredTorrents).toHaveLength(2), {timeout: TEST_TIMEOUTS.long});

      TorrentStore.setSelectedTorrents({hash: downloading.hash, event: createMockMouseEvent()});
    },
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const SelectAllShortcut: Story = {
  play: async () => {
    await userEvent.keyboard('{Control>}a{/Control}');

    await waitFor(() => expect(TorrentStore.selectedTorrents).toEqual([downloading.hash, seeding.hash]));
  },
};

export const SelectAllShortcutWithModalOpen: Story = {
  play: async () => {
    UIStore.setActiveModal({id: 'move-torrents'});

    await userEvent.keyboard('{Control>}a{/Control}');

    // The modal acts on the current selection, which must not change behind it
    expect(TorrentStore.selectedTorrents).toEqual([downloading.hash]);
  },
};

const dropTorrentFile = (canvasElement: HTMLElement) => {
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(new File(['torrent'], 'test.torrent', {type: 'application/x-bittorrent'}));
  canvasElement
    .querySelector('.dropzone')
    ?.dispatchEvent(new DragEvent('drop', {bubbles: true, cancelable: true, dataTransfer}));
};

export const DropTorrentFile: Story = {
  play: async ({canvasElement}) => {
    const addTorrentsByFiles = spyOn(TorrentActions, 'addTorrentsByFiles');

    dropTorrentFile(canvasElement);

    await waitFor(() =>
      expect(UIStore.activeModal).toEqual({
        id: 'add-torrents',
        tab: 'by-file',
        files: [{name: 'test.torrent', data: btoa('torrent')}],
      }),
    );
    expect(addTorrentsByFiles).not.toHaveBeenCalled();
  },
};

export const DropTorrentFileWithoutConfirmation: Story = {
  play: async ({canvasElement}) => {
    const addTorrentsByFiles = spyOn(TorrentActions, 'addTorrentsByFiles');
    SettingStore.saveFloodSettings({UIAddDroppedTorrentsDirectly: true, startTorrentsOnLoad: false});

    dropTorrentFile(canvasElement);

    await waitFor(() => expect(addTorrentsByFiles).toHaveBeenCalledWith({files: [btoa('torrent')], start: false}));
    expect(UIStore.activeModal).toBeNull();
  },
};
