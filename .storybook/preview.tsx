// Import styles
import '../client/src/sass/style.scss';
import '../client/src/sass/panda.css';
import './storybook-layout.css'; // Ensures proper layout hierarchy in Storybook

// FloodActions is mocked via webpack alias but not used directly in preview
import {i18n} from '@lingui/core';
import {I18nProvider} from '@lingui/react';
import type {Preview} from '@storybook/react';
import type {ReactNode} from 'react';
import {useEffect, useLayoutEffect, useState} from 'react';
import {BrowserRouter} from 'react-router';

// Import language files with Lingui loader
import {messages as enMessages} from '../client/src/javascript/i18n/strings/en.json?lingui';

// Configure i18n with proper message format
i18n.load('en', enMessages);
i18n.activate('en');

// Render the story only after #app is in the DOM so portals targeting it can find it.
const AppContainer = ({children}: {children: ReactNode}) => {
  const [isMounted, setIsMounted] = useState(false);

  useLayoutEffect(() => {
    setIsMounted(true);
  }, []);

  return <div id="app">{isMounted ? children : null}</div>;
};

const preview: Preview = {
  parameters: {
    actions: {argTypesRegex: '^on[A-Z].*'},
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/,
      },
      disableSaveFromUI: true, // Prevents users from saving control changes as new stories
    },
    viewport: {
      viewports: {
        mobile: {
          name: 'Mobile',
          styles: {
            width: '375px',
            height: '667px',
          },
        },
        tablet: {
          name: 'Tablet',
          styles: {
            width: '768px',
            height: '1024px',
          },
        },
        desktop: {
          name: 'Desktop',
          styles: {
            width: '1920px',
            height: '1080px',
          },
        },
      },
    },
    backgrounds: {
      disable: true, // Disable Storybook's background addon since we handle it ourselves
    },
  },
  decorators: [
    (Story, context) => {
      // Check both globals.theme and parameters.theme
      const theme = context.globals?.theme || context.parameters?.theme || 'light';

      useEffect(() => {
        // Ensure proper body layout styles
        document.documentElement.style.height = '100%';
        document.documentElement.style.overflow = 'hidden';
        document.body.style.height = '100%';
        document.body.style.overflow = 'hidden';
        document.body.style.margin = '0';
        document.body.style.padding = '0';

        // Set the background color based on theme
        if (theme === 'dark') {
          document.body.style.backgroundColor = '#121212'; // torrent-list--background dark theme
          document.body.classList.add('dark');
          document.body.classList.remove('light');
        } else {
          document.body.style.backgroundColor = '#fff'; // torrent-list--background light theme
          document.body.classList.add('light');
          document.body.classList.remove('dark');
        }
      }, [theme]);

      return (
        <BrowserRouter>
          <I18nProvider i18n={i18n}>
            <AppContainer>
              <Story />
            </AppContainer>
          </I18nProvider>
        </BrowserRouter>
      );
    },
  ],
  initialGlobals: {
    theme: 'light',
  },
  globalTypes: {
    theme: {
      name: 'Theme',
      description: 'Global theme for components',
      toolbar: {
        icon: 'circlehollow',
        items: [
          {value: 'light', title: 'Light'},
          {value: 'dark', title: 'Dark'},
        ],
      },
    },
  },
};

export default preview;
