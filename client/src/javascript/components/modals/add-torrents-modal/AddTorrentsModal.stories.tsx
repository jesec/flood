import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, spyOn, waitFor, within} from 'storybook/test';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

import FloodActions from '@client/actions/FloodActions';
import TorrentActions from '@client/actions/TorrentActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
import UIStore from '@client/stores/UIStore';

import AddTorrentsModal from './AddTorrentsModal';

const meta: Meta<typeof AddTorrentsModal> = {
  title: 'Components/AddTorrentsModal',
  component: AddTorrentsModal,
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
      UIStore.setActiveModal({id: 'add-torrents'});
    },
  ],
});

export const Neptune: Story = {
  ...withCapabilities({
    client: 'Neptune',
    add: {url: false, magnet: false, basePath: true},
    sequential: false,
  }),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByRole('button', {name: 'By File'})).toBeInTheDocument());
    expect(canvas.queryByRole('button', {name: 'By URL'})).not.toBeInTheDocument();
    expect(canvas.getByText('Use as Base Path')).toBeInTheDocument();
    expect(canvas.queryByText('Sequential Download')).not.toBeInTheDocument();
  },
};

export const RTorrent: Story = {
  ...withCapabilities({
    client: 'rTorrent',
    add: {url: true, magnet: false, basePath: true},
    sequential: true,
  }),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('Sequential Download')).toBeInTheDocument());
    expect(canvas.queryByText('Register to handle magnet links')).not.toBeInTheDocument();
  },
};

export const Transmission: Story = {
  ...withCapabilities({
    client: 'Transmission',
    add: {url: true, magnet: true, basePath: false},
    sequential: false,
  }),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('Register to handle magnet links')).toBeInTheDocument());
    expect(canvas.queryByText('Use as Base Path')).not.toBeInTheDocument();
    expect(canvas.queryByText('Sequential Download')).not.toBeInTheDocument();
  },
};

export const DelugeWithoutLabels: Story = {
  ...withCapabilities({
    client: 'Deluge',
    tags: false,
    tagLimit: 1,
    add: {url: true, magnet: true, basePath: false},
  }),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByRole('button', {name: 'By URL'})).toBeInTheDocument());
    expect(canvas.queryByRole('textbox', {name: 'Tags'})).not.toBeInTheDocument();
    expect(canvas.getByText('Sequential Download')).toBeInTheDocument();
    expect(canvas.queryByText('Use as Base Path')).not.toBeInTheDocument();
  },
};

export const DelugeWithLabels: Story = {
  ...withCapabilities({
    client: 'Deluge',
    tags: true,
    tagLimit: 1,
    add: {url: true, magnet: true, basePath: false},
  }),
  play: async ({canvas, userEvent}) => {
    const add = spyOn(TorrentActions, 'addTorrentsByUrls');
    const magnet = 'magnet:?xt=urn:btih:0123456789012345678901234567890123456789';
    try {
      await userEvent.click(await canvas.findByRole('button', {name: 'By URL'}));
      const input = canvas.getByPlaceholderText('Torrent URL, Magnet Link, or Info Hash');
      const tags = canvas.getByRole('textbox', {name: 'Tags'});
      await expect(tags).toHaveValue('');
      await userEvent.type(input, magnet);
      await userEvent.click(canvas.getByRole('button', {name: 'Add Torrent'}));
      await waitFor(() => expect(add).toHaveBeenCalledWith(expect.objectContaining({urls: [magnet], tags: []})));
      await waitFor(() => expect(canvas.queryByRole('button', {name: 'Add Torrent'})).not.toBeInTheDocument());
    } finally {
      add.mockRestore();
    }
  },
};
