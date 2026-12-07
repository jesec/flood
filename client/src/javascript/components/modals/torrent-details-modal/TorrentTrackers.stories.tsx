import type {ReactNode} from 'react';

import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, within, waitFor} from 'storybook/test';

import TorrentTrackers from './TorrentTrackers';
import UIStore from '@client/stores/UIStore';

const withTorrentDetails = (hash: string) => (Story: () => ReactNode) => {
  UIStore.setActiveModal({id: 'torrent-details', hash});
  return <Story />;
};

const meta: Meta<typeof TorrentTrackers> = {
  title: 'Components/TorrentTrackers',
  component: TorrentTrackers,
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  decorators: [withTorrentDetails('MOCKHASH')],
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => {
      expect(canvas.getByText('Connection timed out')).toBeInTheDocument();
    });

    expect(canvas.getByRole('columnheader', {name: 'Type'})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: 'Tier'})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: 'Status'})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: 'Seeds'})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: 'Leeches'})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: 'Downloaded'})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: 'Next Announce'})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: 'Message'})).toBeInTheDocument();
  },
};

export const UrlOnly: Story = {
  decorators: [withTorrentDetails('URLONLY')],
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => {
      expect(canvas.getByText('http://tracker.opentrackr.org:1337/announce')).toBeInTheDocument();
    });

    expect(canvas.getByRole('columnheader', {name: 'Type'})).toBeInTheDocument();
    expect(canvas.queryByRole('columnheader', {name: 'Tier'})).not.toBeInTheDocument();
    expect(canvas.queryByRole('columnheader', {name: 'Status'})).not.toBeInTheDocument();
    expect(canvas.queryByRole('columnheader', {name: 'Seeds'})).not.toBeInTheDocument();
    expect(canvas.queryByRole('columnheader', {name: 'Message'})).not.toBeInTheDocument();
  },
};
