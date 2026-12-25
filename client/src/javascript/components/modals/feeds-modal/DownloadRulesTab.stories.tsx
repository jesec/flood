import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, spyOn, userEvent, waitFor, within} from 'storybook/test';

import FeedActions from '@client/actions/FeedActions';
import MockStateStore from '@client/storybook-mocks/MockStateStore';
import FeedStore from '@client/stores/FeedStore';

import DownloadRulesTab from './DownloadRulesTab';

const meta: Meta<typeof DownloadRulesTab> = {
  title: 'Components/DownloadRulesTab',
  component: DownloadRulesTab,
  loaders: [
    async () => {
      MockStateStore.reset();
      FeedStore.handleFeedMonitorsFetchSuccess({
        feeds: [{type: 'feed', _id: 'feed1', label: 'Linux ISOs', url: 'https://example.com/rss', interval: 5}],
        rules: [
          {
            type: 'rule',
            _id: 'rule1',
            label: 'Linux',
            feedIDs: ['feed1'],
            match: 'linux',
            exclude: '',
            destination: '/downloads',
            tags: [],
            startOnLoad: false,
          },
        ],
      });
    },
  ],
};

export default meta;
type Story = StoryObj<typeof meta>;

const renameRule = async (canvasElement: HTMLElement) => {
  await userEvent.click(canvasElement.querySelector('.interactive-list__icon--action')!);
  const label = await waitFor(() => canvasElement.querySelector<HTMLInputElement>('[name=label]')!);
  await userEvent.type(label, ' ISO');
  await userEvent.click(within(canvasElement).getByRole('button', {name: 'Save'}));
};

export const EditRuleWithoutTags: Story = {
  play: async ({canvasElement}) => {
    const addRule = spyOn(FeedActions, 'addRule')
      .mockClear()
      .mockResolvedValue(undefined as never);
    const removeRule = spyOn(FeedActions, 'removeFeedMonitor')
      .mockClear()
      .mockResolvedValue(undefined as never);

    await renameRule(canvasElement);

    await waitFor(() => expect(removeRule).toHaveBeenCalledWith('rule1'));
    await expect(addRule).toHaveBeenCalledWith(expect.objectContaining({label: 'Linux ISO', tags: []}));
  },
};

export const KeepRuleWhenSavingFails: Story = {
  play: async ({canvasElement}) => {
    const addRule = spyOn(FeedActions, 'addRule').mockClear().mockRejectedValue(new Error('refused'));
    const removeRule = spyOn(FeedActions, 'removeFeedMonitor')
      .mockClear()
      .mockResolvedValue(undefined as never);

    await renameRule(canvasElement);

    await waitFor(() => expect(addRule).toHaveBeenCalled());
    await waitFor(() => expect(canvasElement.querySelector('.error')).toBeInTheDocument());
    await expect(removeRule).not.toHaveBeenCalled();
  },
};
