import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, waitFor, within} from 'storybook/test';

import FeedStore from '@client/stores/FeedStore';
import SettingStore from '@client/stores/SettingStore';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES, MOCK_FEED_RULES} from '@client/storybook-mocks/_fixtures';

import DownloadRulesTab from './DownloadRulesTab';

const meta: Meta<typeof DownloadRulesTab> = {
  title: 'Components/DownloadRulesTab',
  component: DownloadRulesTab,
  loaders: [
    async () => {
      MockStateStore.reset();
      const rules = [{...MOCK_FEED_RULES[0], tags: ['movies']}];
      MockStateStore.setState({feedRules: rules});
      FeedStore.handleFeedMonitorsFetchSuccess({feeds: MockStateStore.getState().feeds, rules});
      SettingStore.handleClientCapabilitiesFetchSuccess({
        ...MOCK_CLIENT_CAPABILITIES,
        client: 'Deluge',
        tags: true,
        tagLimit: 1,
      });
      SettingStore.handleClientTagsUpdate(['movies', 'unused']);
    },
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const ChangeOnlyLabel: Story = {
  play: async ({canvas, canvasElement, userEvent}) => {
    await userEvent.click(canvas.getAllByRole('button')[0]);
    await userEvent.click(await canvas.findByRole('button', {name: 'Choose tags'}));
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByText('unused'));
    await userEvent.click(canvas.getByRole('button', {name: 'Save'}));
    await waitFor(() => expect(FeedStore.rules.map(({tags}) => tags)).toEqual([['unused']]));
  },
};

export const RejectUnknownLabel: Story = {
  play: async ({canvas, userEvent}) => {
    await userEvent.click(canvas.getAllByRole('button')[0]);
    const input = await canvas.findByDisplayValue('movies');
    await userEvent.clear(input);
    await userEvent.type(input, 'missing');
    await userEvent.click(canvas.getByRole('button', {name: 'Save'}));
    await expect(await canvas.findByText('Choose one existing Deluge label or leave the field empty.')).toBeVisible();
    await expect(FeedStore.rules[0]).toMatchObject({_id: MOCK_FEED_RULES[0]._id, tags: ['movies']});
  },
};
