import {storybookTest} from '@storybook/addon-vitest/vitest-plugin';
import {playwright} from '@vitest/browser-playwright';
import {defineConfig, defineProject, type ViteUserConfig} from 'vitest/config';

type VitestPlugin = NonNullable<ViteUserConfig['plugins']>[number];

const baseTestConfig = {
  environment: 'node' as const,
  coverage: {
    enabled: true,
    provider: 'v8' as const,
    reporter: ['text', 'lcov', 'clover'],
    reportsDirectory: 'coverage',
    clean: false,
  },
  testTimeout: 60000,
  hookTimeout: 60000,
  fileParallelism: false,
  globalSetup: 'server/.jest/globalSetup.js',
};

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    environment: 'node',
    projects: [
      defineProject({
        resolve: {
          tsconfigPaths: true,
        },
        test: {
          ...baseTestConfig,
          name: 'auth',
          setupFiles: ['server/.jest/auth.setup.js'],
          include: ['server/routes/api/auth.test.ts'],
        },
      }),
      defineProject({
        resolve: {
          tsconfigPaths: true,
        },
        test: {
          ...baseTestConfig,
          name: 'app',
          setupFiles: ['server/.jest/mock.setup.js'],
          include: [
            'server/models/**/*.test.ts',
            'server/routes/api/**/*.test.ts',
            'server/services/*.test.ts',
            'server/services/Deluge/**/*.test.ts',
            'server/services/Neptune/**/*.test.ts',
            'server/util/**/*.test.ts',
          ],
          exclude: ['server/routes/api/auth.test.ts'],
        },
      }),
      defineProject({
        resolve: {
          tsconfigPaths: true,
        },
        test: {
          ...baseTestConfig,
          name: 'qbittorrent',
          setupFiles: ['server/.jest/qbittorrent.setup.js'],
          include: ['server/services/qBittorrent/**/*.test.ts'],
        },
      }),
      defineProject({
        resolve: {
          tsconfigPaths: true,
        },
        test: {
          ...baseTestConfig,
          name: 'rtorrent',
          setupFiles: ['server/.jest/rtorrent.setup.js'],
          include: ['server/services/rTorrent/**/*.test.ts'],
        },
      }),
      defineProject({
        resolve: {
          tsconfigPaths: true,
        },
        test: {
          ...baseTestConfig,
          name: 'transmission',
          setupFiles: ['server/.jest/transmission.setup.js'],
          include: ['server/services/Transmission/**/*.test.ts'],
        },
      }),
      {
        extends: true,
        plugins: [storybookTest({configDir: '.storybook'})],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{browser: 'chromium'}],
          },
        },
      },
    ],
  },
});
