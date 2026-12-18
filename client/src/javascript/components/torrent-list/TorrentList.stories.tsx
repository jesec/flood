import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, userEvent, waitFor} from 'storybook/test';

import FloodActions from '@client/actions/FloodActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_TORRENT_STATES} from '@client/storybook-mocks/_fixtures';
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
      MockStateStore.reset();
      MockStateStore.setState({torrents: {[downloading.hash]: downloading, [seeding.hash]: seeding}});
      FloodActions.startActivityStream();

      await waitFor(() => expect(TorrentStore.filteredTorrents).toHaveLength(2), {timeout: TEST_TIMEOUTS.long});

      TorrentStore.setSelectedTorrents({hash: downloading.hash, event: createMockMouseEvent()});

      return () => {
        UIStore.setActiveModal(null);
      };
    },
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const SelectAllShortcut: Story = {
  play: async () => {
    await userEvent.keyboard('{Control>}a{/Control}');

    // The fixtures are added within the same millisecond or not, so their order in the list varies
    await waitFor(() =>
      expect([...TorrentStore.selectedTorrents].sort()).toEqual([downloading.hash, seeding.hash].sort()),
    );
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
