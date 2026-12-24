import classnames from 'classnames';
import {FC, ReactNode} from 'react';
import {observer} from 'mobx-react-lite';
import {useEffectOnce} from 'react-use';
import {useNavigate, useSearchParams} from 'react-router';
import {css} from '@client/styled-system/css';

import AuthActions from '@client/actions/AuthActions';
import ClientActions from '@client/actions/ClientActions';
import SettingStore from '@client/stores/SettingStore';
import AuthStore from '@client/stores/AuthStore';
import ConfigStore from '@client/stores/ConfigStore';
import ClientStatusStore from '@client/stores/ClientStatusStore';
import UIStore from '@client/stores/UIStore';
import {Transition} from '@client/ui';

import ClientConnectionInterruption from './general/ClientConnectionInterruption';
import WindowTitle from './general/WindowTitle';
import LoadingOverlay from './general/LoadingOverlay';
import LogoutButton from './sidebar/LogoutButton';

const logoutButtonClassName = css({position: 'absolute', left: '5px', top: '5px'});

interface AppWrapperProps {
  children: ReactNode;
  className?: string;
}

const AppWrapper: FC<AppWrapperProps> = observer(({children, className}: AppWrapperProps) => {
  const navigate = useNavigate();

  const [searchParams] = useSearchParams();

  useEffectOnce(() => {
    AuthActions.verify().then(
      ({initialUser}: {initialUser?: boolean}): void => {
        if (initialUser) {
          navigate('/register', {replace: true});
        } else {
          navigate('/overview', {replace: true});
        }
      },
      (): void => {
        navigate('/login', {replace: true});
      },
    );
  });

  useEffectOnce(() => {
    const refreshDelugeCapabilities = () => {
      if (AuthStore.isAuthenticated && SettingStore.clientCapabilities?.client === 'Deluge') {
        void ClientActions.fetchCapabilities();
      }
    };
    window.addEventListener('focus', refreshDelugeCapabilities);
    return () => window.removeEventListener('focus', refreshDelugeCapabilities);
  });

  if (searchParams.has('action')) {
    if (searchParams.get('action') === 'add-urls') {
      if (searchParams.has('url')) {
        UIStore.setActiveModal({
          id: 'add-torrents',
          tab: 'by-url',
          urls: [{id: 0, value: searchParams.get('url') as string}],
        });
      }
    }
  }

  const showDepsOverlay =
    !AuthStore.isAuthenticating || (AuthStore.isAuthenticated && !UIStore.haveUIDependenciesResolved);
  const showConnOverlay =
    AuthStore.isAuthenticated && !ClientStatusStore.isConnected && ConfigStore.authMethod !== 'none';

  return (
    <div className={classnames('application', className)}>
      <WindowTitle />
      <Transition
        mountOnEnter={true}
        unmountOnExit={true}
        in={showDepsOverlay}
        timeout={{enter: 1000, exit: 1000}}
        classNamePrefix="application__loading-overlay"
      >
        {(transitionClassName) => (
          <LoadingOverlay className={transitionClassName} dependencies={UIStore.dependencies}>
            {/* Initial data may never finish loading: always leave a way to start a fresh session */}
            {AuthStore.isAuthenticated ? <LogoutButton className={logoutButtonClassName} /> : null}
          </LoadingOverlay>
        )}
      </Transition>
      <Transition
        mountOnEnter={true}
        unmountOnExit={true}
        in={showConnOverlay}
        timeout={{enter: 1000, exit: 1000}}
        classNamePrefix="application__loading-overlay"
      >
        {(transitionClassName) => (
          <div className={classnames('application__loading-overlay', transitionClassName)}>
            <div className="application__entry-barrier">
              <LogoutButton className={logoutButtonClassName} />
              <ClientConnectionInterruption />
            </div>
          </div>
        )}
      </Transition>
      {children}
    </div>
  );
});

export default AppWrapper;
