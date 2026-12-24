/**
 * @file SetTagsModal.stories.tsx
 * @date 07/12/2026
 * @brief Interaction tests for capability-aware torrent tagging.
 */

import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, spyOn, waitFor, within} from 'storybook/test';

import type {ClientCapabilities} from '@shared/schema/ClientCapabilities';

import FloodActions from '@client/actions/FloodActions';
import TorrentActions from '@client/actions/TorrentActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
import SettingStore from '@client/stores/SettingStore';
import TorrentFilterStore from '@client/stores/TorrentFilterStore';
import TorrentStore from '@client/stores/TorrentStore';
import UIStore from '@client/stores/UIStore';
import {createMockMouseEvent} from '@client/test-utils/storybook-helpers';

import SetTagsModal from './SetTagsModal';

const meta: Meta<typeof SetTagsModal> = {
  title: 'Components/SetTagsModal',
  component: SetTagsModal,
};

export default meta;
type Story = StoryObj<typeof meta>;

const withCapabilities = (
  overrides: Partial<ClientCapabilities>,
  clientTags: string[] | null = ['movies', 'unused'],
): Story => ({
  loaders: [
    async () => {
      MockStateStore.reset();
      const {torrents} = MockStateStore.getState();
      MockStateStore.setState({
        clientCapabilities: {...MOCK_CLIENT_CAPABILITIES, ...overrides},
        clientTags,
        torrents:
          overrides.tagLimit === 1
            ? Object.fromEntries(
                Object.entries(torrents).map(([hash, torrent]) => [hash, {...torrent, tags: ['movies']}]),
              )
            : torrents,
      });
      FloodActions.startActivityStream();
      await waitFor(() => expect(TorrentStore.filteredTorrents).toHaveLength(Object.keys(torrents).length));
      TorrentStore.selectAllTorrents();
    },
  ],
});

const deluge: Partial<ClientCapabilities> = {client: 'Deluge', tags: true, tagLimit: 1};

export const DisableLabelsWhileEditing: Story = {
  ...withCapabilities(deluge),
  play: async ({canvas}) => {
    await canvas.findByRole('textbox');
    UIStore.setActiveModal({id: 'set-taxonomy'});
    TorrentFilterStore.setTagFilters('movies', createMockMouseEvent());
    await expect(TorrentFilterStore.tagFilter).toEqual(['movies']);

    SettingStore.handleClientCapabilitiesFetchSuccess({...MOCK_CLIENT_CAPABILITIES, ...deluge, tags: false});
    await waitFor(() => expect(UIStore.activeModal).toBeNull());
    await expect(canvas.queryByRole('textbox')).not.toBeInTheDocument();
    await expect(TorrentFilterStore.tagFilter).toEqual([]);
  },
};

export const ReplaceAndClearLabel: Story = {
  ...withCapabilities(deluge),
  play: async ({canvas, canvasElement, userEvent}) => {
    const menu = within(canvasElement.ownerDocument.body);
    const tags = await canvas.findByRole('textbox');
    const open = canvas.getByRole('button', {name: 'Choose tags'});

    await userEvent.click(open);
    await userEvent.click(await menu.findByText('movies'));
    await expect(tags).toHaveValue('movies');
    await userEvent.click(open);
    await userEvent.click(await menu.findByText('unused'));
    await expect(tags).toHaveValue('unused');
    await userEvent.click(open);
    await userEvent.click(await menu.findByText('Untagged'));
    await expect(tags).toHaveValue('');
    await waitFor(() => expect(menu.queryByText('Untagged')).not.toBeInTheDocument());
    await userEvent.click(canvas.getByRole('button', {name: 'Set Tags'}));
    await waitFor(() =>
      expect(Object.values(TorrentStore.torrents).every((torrent) => !torrent.tags.length)).toBe(true),
    );
  },
};

export const AssignUnusedLabel: Story = {
  ...withCapabilities(deluge),
  play: async ({canvas, canvasElement, userEvent}) => {
    const confirm = spyOn(window, 'confirm').mockReturnValue(false);
    const setTags = spyOn(TorrentActions, 'setTags');
    try {
      await userEvent.click(await canvas.findByRole('button', {name: 'Choose tags'}));
      await userEvent.click(await within(canvasElement.ownerDocument.body).findByText('unused'));
      await userEvent.click(canvas.getByRole('button', {name: 'Set Tags'}));
      await waitFor(() => expect(setTags).toHaveBeenCalledWith(expect.objectContaining({tags: ['unused']}), false));
      await expect(confirm).not.toHaveBeenCalled();
    } finally {
      confirm.mockRestore();
      setTags.mockRestore();
    }
  },
};

export const UnavailableLabels: Story = {
  ...withCapabilities(deluge, null),
  play: async ({canvas, userEvent}) => {
    const confirm = spyOn(window, 'confirm').mockReturnValue(true);
    const setTags = spyOn(TorrentActions, 'setTags');
    try {
      const input = await canvas.findByRole('textbox');
      await userEvent.clear(input);
      await userEvent.type(input, 'unknown');
      await userEvent.click(canvas.getByRole('button', {name: 'Set Tags'}));
      await expect(confirm).not.toHaveBeenCalled();
      await expect(setTags).not.toHaveBeenCalled();
      await expect(input).toHaveValue('unknown');
    } finally {
      confirm.mockRestore();
      setTags.mockRestore();
    }
  },
};

export const ConfirmNewLabel: Story = {
  ...withCapabilities(deluge),
  play: async ({canvas, userEvent}) => {
    const confirm = spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const setTags = spyOn(TorrentActions, 'setTags');
    try {
      const tags = await canvas.findByRole('textbox');
      const submit = canvas.getByRole('button', {name: 'Set Tags'});
      await userEvent.clear(tags);
      await userEvent.type(tags, 'New-Label');
      await userEvent.click(submit);
      await waitFor(() => expect(confirm).toHaveBeenCalledWith(expect.stringContaining('new-label')));
      await expect(setTags).not.toHaveBeenCalled();
      await expect(tags).toHaveValue('new-label');
      await waitFor(() => expect(submit).toBeEnabled());

      await userEvent.click(submit);
      await waitFor(() => expect(setTags).toHaveBeenCalledWith(expect.objectContaining({tags: ['new-label']}), true));
    } finally {
      confirm.mockRestore();
      setTags.mockRestore();
    }
  },
};

export const MultipleTags: Story = {
  ...withCapabilities({client: 'qBittorrent'}),
  play: async ({canvas, canvasElement, userEvent}) => {
    const menu = within(canvasElement.ownerDocument.body);
    const tags = await canvas.findByRole('textbox');
    await userEvent.clear(tags);
    await userEvent.click(canvas.getByRole('button', {name: 'Choose tags'}));
    await userEvent.click(await menu.findByText('linux'));
    await userEvent.click(await menu.findByText('ubuntu'));
    await expect(tags).toHaveValue('linux,ubuntu');
  },
};
