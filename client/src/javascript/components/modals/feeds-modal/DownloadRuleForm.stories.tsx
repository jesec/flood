import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, fn, within} from 'storybook/test';

import MockStateStore from '@client/storybook-mocks/MockStateStore';
import {MOCK_CLIENT_CAPABILITIES} from '@client/storybook-mocks/_fixtures';
import SettingStore from '@client/stores/SettingStore';
import {Form} from '@client/ui';

import DownloadRuleForm from './DownloadRuleForm';

const meta: Meta<typeof DownloadRuleForm> = {
  title: 'Components/DownloadRuleForm',
  component: DownloadRuleForm,
  loaders: [
    async () => {
      MockStateStore.reset();
      SettingStore.handleClientCapabilitiesFetchSuccess(MOCK_CLIENT_CAPABILITIES);
    },
  ],
  decorators: [
    (Story) => (
      <Form>
        <Story />
      </Form>
    ),
  ],
  args: {
    rule: {
      label: 'Linux',
      feedIDs: ['feed1'],
      match: 'linux',
      exclude: '',
      destination: '/downloads',
      tags: [],
      startOnLoad: false,
    },
    isSubmitting: false,
    isPatternMatched: false,
    onCancel: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const NewRule: Story = {
  play: async ({canvasElement}) => {
    await expect(within(canvasElement).getByLabelText('Use as Base Path')).not.toBeChecked();
  },
};

export const ExistingRuleWithBasePath: Story = {
  args: {rule: {...meta.args!.rule!, isBasePath: true}},
  play: async ({canvasElement}) => {
    await expect(within(canvasElement).getByLabelText('Use as Base Path')).toBeChecked();
  },
};

export const ClientWithoutBasePath: Story = {
  loaders: [
    async () =>
      SettingStore.handleClientCapabilitiesFetchSuccess({
        ...MOCK_CLIENT_CAPABILITIES,
        client: 'Transmission',
        add: {url: true, magnet: true, basePath: false},
      }),
  ],
  play: async ({canvasElement}) => {
    await expect(within(canvasElement).queryByLabelText('Use as Base Path')).not.toBeInTheDocument();
  },
};
