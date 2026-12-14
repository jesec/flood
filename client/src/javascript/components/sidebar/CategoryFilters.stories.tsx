import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, userEvent, waitFor, within} from 'storybook/test';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

import FloodActions from '@client/actions/FloodActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
import TorrentFilterStore from '@client/stores/TorrentFilterStore';

import CategoryFilters from './CategoryFilters';

const meta: Meta<typeof CategoryFilters> = {
  title: 'Components/CategoryFilters',
  component: CategoryFilters,
  parameters: {
    layout: 'padded',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

const withCategories = (categorySupport: boolean): Story => ({
  loaders: [
    async () => {
      MockStateStore.reset();
      const {torrents} = MockStateStore.getState();
      const [firstHash, secondHash, thirdHash] = Object.keys(torrents);
      const categorized = {...torrents};
      if (firstHash != null && torrents[firstHash] != null) {
        categorized[firstHash] = {...torrents[firstHash], category: 'movies/anime'};
      }
      if (secondHash != null && torrents[secondHash] != null) {
        categorized[secondHash] = {...torrents[secondHash], category: 'movies'};
      }
      if (thirdHash != null && torrents[thirdHash] != null) {
        categorized[thirdHash] = {...torrents[thirdHash], category: 'tv'};
      }

      const clientCapabilities: ClientCapabilities = {...MOCK_CLIENT_CAPABILITIES, client: 'qBittorrent'};
      if (categorySupport) {
        clientCapabilities.categories = true;
      }

      MockStateStore.setState({torrents: categorized, clientCapabilities});
      TorrentFilterStore.setCategoryFilter(null);
      FloodActions.startActivityStream();
    },
  ],
});

export const QBittorrent: Story = {
  ...withCategories(true),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByText('Filter by Category')).toBeInTheDocument());
    expect(canvas.getByText('Uncategorized')).toBeInTheDocument();
    expect(canvas.getByText('movies/anime')).toBeInTheDocument();

    const clickFilter = async (label: string) => {
      const button = canvas.getByText(label).closest('button');
      expect(button).not.toBeNull();
      await userEvent.click(button as HTMLButtonElement);
    };

    await clickFilter('movies');
    expect(TorrentFilterStore.categoryFilter).toBe('movies');

    await clickFilter('tv');
    expect(TorrentFilterStore.categoryFilter).toBe('tv');

    await clickFilter('Uncategorized');
    expect(TorrentFilterStore.categoryFilter).toBe('');

    await clickFilter('All');
    expect(TorrentFilterStore.categoryFilter).toBeNull();
  },
};

export const UnsupportedClient: Story = {
  ...withCategories(false),
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(TorrentFilterStore.taxonomy.categoryCounts['movies/anime']).toBe(1));
    expect(canvas.queryByText('Filter by Category')).not.toBeInTheDocument();
  },
};
