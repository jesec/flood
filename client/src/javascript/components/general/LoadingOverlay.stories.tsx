import type {Meta, StoryObj} from '@storybook/react-vite';
import {expect, spyOn, userEvent, within} from 'storybook/test';

import AuthActions from '@client/actions/AuthActions';
import ConfigStore from '@client/stores/ConfigStore';

import LogoutButton from '../sidebar/LogoutButton';
import LoadingOverlay from './LoadingOverlay';

const meta = {
  title: 'Components/General/LoadingOverlay',
  component: LoadingOverlay,
  parameters: {layout: 'fullscreen'},
  args: {
    dependencies: {
      notifications: {id: 'notifications', message: {id: 'dependency.loading.notifications'}, satisfied: true},
      'torrent-taxonomy': {
        id: 'torrent-taxonomy',
        message: {id: 'dependency.loading.torrent.taxonomy'},
        satisfied: true,
      },
      'transfer-data': {
        id: 'transfer-data',
        message: {id: 'dependency.loading.transfer.rate.details'},
        satisfied: true,
      },
      'transfer-history': {
        id: 'transfer-history',
        message: {id: 'dependency.loading.transfer.history'},
        satisfied: false,
      },
      'torrent-list': {id: 'torrent-list', message: {id: 'dependency.loading.torrent.list'}, satisfied: false},
    },
  },
  // Same content as AppWrapper renders for an authenticated user
  render: (args) => (
    <LoadingOverlay {...args}>
      <LogoutButton />
    </LoadingOverlay>
  ),
} satisfies Meta<typeof LoadingOverlay>;

export default meta;
type Story = StoryObj<typeof meta>;

// Initial data never finishes loading (#1426): logging out must stay possible, keyboard included
export const AuthenticatedWhileHistoryPending: Story = {
  play: async ({canvasElement}) => {
    // Keep the pending promise so LogoutButton does not reload the Storybook frame
    const logout = spyOn(AuthActions, 'logout').mockReturnValue(new Promise(() => {}));
    const canvas = within(canvasElement);

    await expect(canvas.getByText('Data Transfer History')).toBeVisible();
    const button = canvas.getByRole('button', {name: 'Log Out'});
    await expect(button).toBeVisible();

    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(logout).toHaveBeenCalledTimes(1);
  },
};

export const WithAuthenticationDisabled: Story = {
  beforeEach: () => {
    ConfigStore.handlePreloadConfigs({authMethod: 'none', pollInterval: ConfigStore.pollInterval});
    return () => ConfigStore.handlePreloadConfigs({authMethod: 'default', pollInterval: ConfigStore.pollInterval});
  },
  play: async ({canvasElement}) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Data Transfer History')).toBeVisible();
    await expect(canvas.queryByRole('button', {name: 'Log Out'})).not.toBeInTheDocument();
  },
};
