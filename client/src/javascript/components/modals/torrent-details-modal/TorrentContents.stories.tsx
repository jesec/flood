import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, waitFor, within} from 'storybook/test';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

import ClientActions from '@client/actions/ClientActions';
import FloodActions from '@client/actions/FloodActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
import UIStore from '@client/stores/UIStore';

import TorrentContents from './TorrentContents';

const withFilePriority = (filePriority: ClientCapabilities['filePriority']): Story => ({
  loaders: [
    async () => {
      MockStateStore.reset();
      MockStateStore.setState({clientCapabilities: {...MOCK_CLIENT_CAPABILITIES, filePriority}});
      await ClientActions.fetchCapabilities();
      FloodActions.startActivityStream();
      UIStore.setActiveModal({id: 'torrent-details', hash: 'DOWNLOADING001'});
    },
  ],
});

const meta: Meta<typeof TorrentContents> = {
  title: 'Components/TorrentContents',
  component: TorrentContents,
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const FilePriority: Story = {
  ...withFilePriority(true),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => {
      expect(canvas.getByText('info.txt')).toBeInTheDocument();
    });

    expect(canvasElement.querySelectorAll('.file__detail--priority').length).toBeGreaterThan(0);
    expect(canvasElement.querySelector('[name="file-priority"]')).not.toBeNull();
  },
};

export const WithoutFilePriority: Story = {
  ...withFilePriority(false),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => {
      expect(canvas.getByText('info.txt')).toBeInTheDocument();
    });

    expect(canvasElement.querySelectorAll('.file__detail--priority')).toHaveLength(0);
    expect(canvasElement.querySelector('[name="file-priority"]')).toBeNull();
  },
};
