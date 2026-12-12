import type {ReactNode} from 'react';

import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, within, waitFor} from 'storybook/test';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

import ClientActions from '@client/actions/ClientActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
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

const withTrackerCapabilities = (trackers: ClientCapabilities['trackers']): Story => ({
  loaders: [
    async () => {
      MockStateStore.reset();
      MockStateStore.setState({clientCapabilities: {...MOCK_CLIENT_CAPABILITIES, trackers}});
      await ClientActions.fetchCapabilities();
    },
  ],
});

export const Default: Story = {
  ...withTrackerCapabilities({toggle: true, remove: false}),
  decorators: [withTorrentDetails('MOCKHASH')],
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => {
      expect(canvas.getByText('Connection timed out')).toBeInTheDocument();
    });

    expect(canvas.getByRole('columnheader', {name: 'Tier'})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: /Trackers/})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: 'Type'})).toBeInTheDocument();
    expect(canvas.getByRole('columnheader', {name: 'Message'})).toBeInTheDocument();
    expect(canvas.queryByRole('columnheader', {name: 'Status'})).not.toBeInTheDocument();
    expect(canvas.queryByRole('columnheader', {name: 'Seeds'})).not.toBeInTheDocument();

    expect(canvas.getByTitle('http://tracker.opentrackr.org:1337/announce')).toBeInTheDocument();
    expect(canvas.getByTitle('Connection timed out')).toBeInTheDocument();

    expect(canvas.getByRole('columnheader', {name: 'Enabled'})).toBeInTheDocument();
    expect(canvas.getByTestId('checkbox-tracker-enabled-0')).toBeChecked();
    expect(canvas.getByTestId('checkbox-tracker-enabled-1')).not.toBeChecked();
  },
};

export const DisableUnsupported: Story = {
  ...withTrackerCapabilities({toggle: false, remove: true}),
  // URLONLY has no isEnabled values, matching clients that cannot report tracker state.
  decorators: [withTorrentDetails('URLONLY')],
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => {
      expect(canvas.getByText('http://tracker.opentrackr.org:1337/announce')).toBeInTheDocument();
    });

    expect(canvas.queryByRole('columnheader', {name: 'Enabled'})).not.toBeInTheDocument();
    expect(canvas.queryByTestId('checkbox-tracker-enabled-0')).not.toBeInTheDocument();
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
    expect(canvas.queryByRole('columnheader', {name: 'Message'})).not.toBeInTheDocument();
  },
};
