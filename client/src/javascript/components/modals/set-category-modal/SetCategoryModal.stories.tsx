import type {Meta, StoryObj} from '@storybook/react-vite';
import {observer} from 'mobx-react-lite';
import {useEffect} from 'react';
import {expect, userEvent, waitFor, within} from 'storybook/test';

import FloodActions from '@client/actions/FloodActions';
import AsyncIntlProvider from '@client/i18n/languages';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
import SettingStore from '@client/stores/SettingStore';
import TorrentStore from '@client/stores/TorrentStore';
import UIStore from '@client/stores/UIStore';

import SetCategoryModal from './SetCategoryModal';

const SetCategoryModalHarness = observer(() => {
  const hashes = Object.keys(TorrentStore.torrents);
  const selectionValid =
    TorrentStore.selectedTorrents.length > 0 &&
    TorrentStore.selectedTorrents.every((hash) => TorrentStore.torrents[hash] != null);

  useEffect(() => {
    if (hashes.length > 0 && !selectionValid) {
      TorrentStore.selectAllTorrents();
    }
  }, [hashes.length, selectionValid]);

  if (!selectionValid) {
    return <div>Loading torrents</div>;
  }

  return (
    <AsyncIntlProvider>
      <SetCategoryModal />
    </AsyncIntlProvider>
  );
});

const meta: Meta<typeof SetCategoryModalHarness> = {
  title: 'Components/SetCategoryModal',
  component: SetCategoryModalHarness,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Deluge: Story = {
  loaders: [
    async () => {
      MockStateStore.reset();
      MockStateStore.setState({
        clientCapabilities: {...MOCK_CLIENT_CAPABILITIES, client: 'Deluge', categories: true, tags: false},
        clientCategories: ['unused'],
      });
      FloodActions.startActivityStream();
      UIStore.setActiveModal({id: 'set-category'});
    },
  ],
  play: async ({canvas, canvasElement, userEvent}) => {
    const input = await canvas.findByPlaceholderText('Select a label');
    await expect(input).toHaveAttribute('readonly');
    await userEvent.click(input);
    const menu = within(canvasElement.ownerDocument.body);
    await userEvent.click(await menu.findByText('unused'));
    await expect(input).toHaveValue('unused');
    await userEvent.click(input);
    await userEvent.click(await menu.findByText('No Label'));
    await expect(input).toHaveValue('');
    await expect(canvas.getByRole('button', {name: 'Set Label'})).toBeInTheDocument();
  },
};

export const QBittorrent: Story = {
  loaders: [
    async () => {
      MockStateStore.reset();
      MockStateStore.setState({
        clientCapabilities: {...MOCK_CLIENT_CAPABILITIES, client: 'qBittorrent', categories: true},
      });
      FloodActions.startActivityStream();
      UIStore.setActiveModal({id: 'set-category'});
    },
  ],
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);

    await waitFor(() => expect(canvas.getByRole('button', {name: 'Set Category'})).toBeInTheDocument());
    const firstHash = Object.keys(TorrentStore.torrents)[0];

    const input = canvas.getByPlaceholderText('Enter a category') as HTMLInputElement;
    expect(input).not.toHaveAttribute('readonly');
    const addon = input.parentElement?.querySelector('[role="button"]') as HTMLElement;
    await userEvent.click(addon);

    const body = within(document.body);
    await waitFor(() => expect(body.getByText('tv')).toBeInTheDocument());
    await userEvent.click(body.getByText('tv'));

    expect(input.value).toBe('tv');
    await userEvent.click(canvas.getByRole('button', {name: 'Set Category'}));

    await waitFor(() => {
      expect(MockStateStore.getState().torrents[firstHash].category).toBe('tv');
    });
    expect(SettingStore.clientCategories).toContain('tv');
  },
};
