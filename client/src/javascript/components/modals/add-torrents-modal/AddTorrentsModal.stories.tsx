import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, waitFor, within} from 'storybook/test';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

import FloodActions from '@client/actions/FloodActions';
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
