import type {Meta, StoryObj} from '@storybook/react-vite';
import {observer} from 'mobx-react-lite';
import {useEffect} from 'react';
import {useLingui} from '@lingui/react';
import {expect, waitFor, within} from 'storybook/test';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

import FloodActions from '@client/actions/FloodActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
import TorrentStore from '@client/stores/TorrentStore';

import {getContextMenuItems} from './TorrentListContextMenu';

const ContextMenuItemsHarness = observer(() => {
  const {i18n} = useLingui();
  const hashes = Object.keys(TorrentStore.torrents);
  const hashKey = hashes.join(',');
  const selectionValid =
    TorrentStore.selectedTorrents.length > 0 &&
    TorrentStore.selectedTorrents.every((hash) => TorrentStore.torrents[hash] != null);

  useEffect(() => {
    if (hashes.length > 0 && !selectionValid) {
      TorrentStore.selectAllTorrents();
    }
  }, [hashKey, hashes.length, selectionValid]);

  const torrent = hashes.length > 0 ? TorrentStore.torrents[hashes[0]] : null;

  if (torrent == null || !selectionValid) {
    return <div>Loading torrents</div>;
  }

  return (
    <ul>
      {getContextMenuItems(torrent).map((item, index) => (
        <li key={index}>{item.type === 'action' ? i18n._(item.label) : '---'}</li>
      ))}
    </ul>
  );
});

const meta: Meta<typeof ContextMenuItemsHarness> = {
  title: 'Components/TorrentListContextMenu',
  component: ContextMenuItemsHarness,
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

const withCapabilities = (overrides: Partial<ClientCapabilities>): Story => ({
  loaders: [
    async () => {
      MockStateStore.reset();
      MockStateStore.setState({clientCapabilities: {...MOCK_CLIENT_CAPABILITIES, ...overrides}});
      FloodActions.startActivityStream();
    },
  ],
});

export const RTorrent: Story = {
  ...withCapabilities({client: 'rTorrent', torrentPriority: 'levels'}),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('Set Tags')).toBeInTheDocument());
    expect(canvas.queryByText('Set Category')).not.toBeInTheDocument();
    expect(canvas.getByText('Initial Seeding')).toBeInTheDocument();
    expect(canvas.getByText('Sequential')).toBeInTheDocument();
    expect(canvas.getByText('Priority')).toBeInTheDocument();
  },
};

export const QBittorrent: Story = {
  ...withCapabilities({client: 'qBittorrent', categories: true, torrentPriority: 'queue'}),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('Set Tags')).toBeInTheDocument());
    expect(canvas.getByText('Set Category')).toBeInTheDocument();
    expect(canvas.getByText('Move to Top')).toBeInTheDocument();
    expect(canvas.getByText('Move to Bottom')).toBeInTheDocument();
  },
};

export const Transmission: Story = {
  ...withCapabilities({
    client: 'Transmission',
    tags: false,
    initialSeeding: false,
    sequential: false,
    torrentPriority: 'bandwidth',
  }),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('High')).toBeInTheDocument());
    expect(canvas.queryByText('Set Tags')).not.toBeInTheDocument();
    expect(canvas.queryByText('Initial Seeding')).not.toBeInTheDocument();
    expect(canvas.queryByText('Sequential')).not.toBeInTheDocument();
    expect(canvas.queryByText('Move to Top')).not.toBeInTheDocument();
  },
};

export const DelugeWithoutLabels: Story = {
  ...withCapabilities({
    client: 'Deluge',
    tags: false,
    initialSeeding: true,
    sequential: true,
    torrentPriority: 'none',
  }),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('Initial Seeding')).toBeInTheDocument());
    expect(canvas.queryByText('Set Tags')).not.toBeInTheDocument();
    expect(canvas.queryByText('Priority')).not.toBeInTheDocument();
    expect(canvas.queryByText('High')).not.toBeInTheDocument();
    expect(canvas.queryByText('Move to Top')).not.toBeInTheDocument();
  },
};

export const DelugeWithLabels: Story = {
  ...withCapabilities({client: 'Deluge', tags: true, tagLimit: 1, torrentPriority: 'none'}),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await expect(canvas.findByText('Set Tags')).resolves.toBeInTheDocument();
    expect(canvas.queryByText('Priority')).not.toBeInTheDocument();
  },
};
