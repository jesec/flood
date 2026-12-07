import type {Meta, StoryObj} from '@storybook/react-vite';
import {observer} from 'mobx-react-lite';
import {useEffect} from 'react';
import {expect, waitFor, within} from 'storybook/test';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

import FloodActions from '@client/actions/FloodActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
import TorrentStore from '@client/stores/TorrentStore';

import MoveTorrentsModal from './MoveTorrentsModal';

const MoveTorrentsHarness = observer(() => {
  const hashes = Object.keys(TorrentStore.torrents);
  const hashKey = hashes.join(',');

  useEffect(() => {
    if (hashes.length > 0 && !TorrentStore.selectedTorrents.every((hash) => TorrentStore.torrents[hash] != null)) {
      TorrentStore.selectAllTorrents();
    }
  }, [hashKey, hashes.length]);

  if (
    TorrentStore.selectedTorrents.length === 0 ||
    !TorrentStore.selectedTorrents.every((hash) => TorrentStore.torrents[hash] != null)
  ) {
    return <div>Loading torrents</div>;
  }

  return <MoveTorrentsModal />;
});

const meta: Meta<typeof MoveTorrentsHarness> = {
  title: 'Components/MoveTorrentsModal',
  component: MoveTorrentsHarness,
  parameters: {
    layout: 'fullscreen',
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
  ...withCapabilities({client: 'rTorrent', move: {files: true, checkHash: true, basePath: true}}),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('Move data')).toBeInTheDocument());
    expect(canvas.getByText('Check hash')).toBeInTheDocument();
    expect(canvas.getByText('Use as Base Path')).toBeInTheDocument();
  },
};

export const Transmission: Story = {
  ...withCapabilities({client: 'Transmission', move: {files: true, checkHash: false, basePath: false}}),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('Move data')).toBeInTheDocument());
    expect(canvas.queryByText('Check hash')).not.toBeInTheDocument();
    expect(canvas.queryByText('Use as Base Path')).not.toBeInTheDocument();
  },
};

export const Deluge: Story = {
  ...withCapabilities({client: 'Deluge', move: {files: false, checkHash: false, basePath: false}}),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('Set Torrent Location')).toBeInTheDocument());
    expect(canvas.queryByText('Move data')).not.toBeInTheDocument();
    expect(canvas.queryByText('Check hash')).not.toBeInTheDocument();
    expect(canvas.queryByText('Use as Base Path')).not.toBeInTheDocument();
  },
};
