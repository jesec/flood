import {FC, JSX, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {useLingui} from '@lingui/react';

import {
  Active,
  All,
  CircleExclamation,
  Clock,
  Completed,
  DownloadSmall,
  Error,
  Inactive,
  Stop,
  Spinner,
  UploadSmall,
} from '@client/ui/icons';
import TorrentFilterStore from '@client/stores/TorrentFilterStore';
import SettingStore from '@client/stores/SettingStore';

import type {TorrentStatus} from '@shared/constants/torrentStatusMap';

import SidebarFilter from './SidebarFilter';
import Expando from './Expando';

const StatusFilters: FC = observer(() => {
  const {i18n} = useLingui();

  const filters: Array<{
    label: string;
    slug: TorrentStatus | '';
    icon: JSX.Element;
  }> = [
    {
      label: i18n._('filter.all'),
      slug: '',
      icon: <All />,
    },
    {
      label: i18n._('filter.status.downloading'),
      slug: 'downloading',
      icon: <DownloadSmall />,
    },
    {
      label: i18n._('filter.status.queued'),
      slug: 'queued',
      icon: <Clock />,
    },
    {
      label: i18n._('filter.status.seeding'),
      slug: 'seeding',
      icon: <UploadSmall />,
    },
    {
      label: i18n._('filter.status.checking'),
      slug: 'checking',
      icon: <Spinner />,
    },
    {
      label: i18n._('filter.status.moving'),
      slug: 'moving',
      icon: <Spinner />,
    },
    {
      label: i18n._('filter.status.completed'),
      slug: 'complete',
      icon: <Completed />,
    },
    {
      label: i18n._('filter.status.stopped'),
      slug: 'stopped',
      icon: <Stop />,
    },
    {
      label: i18n._('filter.status.active'),
      slug: 'active',
      icon: <Active />,
    },
    {
      label: i18n._('filter.status.inactive'),
      slug: 'inactive',
      icon: <Inactive />,
    },
    {
      label: i18n._('filter.status.warning'),
      slug: 'warning',
      icon: <CircleExclamation />,
    },
    {
      label: i18n._('filter.status.error'),
      slug: 'error',
      icon: <Error />,
    },
  ];

  const filterElements = filters
    .filter((f) => f.slug !== 'warning' || SettingStore.floodSettings.UITrackerWarningEnabled)
    .map((filter) => (
      <SidebarFilter
        handleClick={(selection, event) => TorrentFilterStore.setStatusFilters(selection as TorrentStatus, event)}
        count={TorrentFilterStore.taxonomy.statusCounts[filter.slug] || 0}
        key={filter.slug}
        icon={filter.icon}
        isActive={
          (filter.slug === '' && !TorrentFilterStore.statusFilter.length) ||
          TorrentFilterStore.statusFilter.includes(filter.slug as TorrentStatus)
        }
        name={filter.label}
        slug={filter.slug}
        size={TorrentFilterStore.taxonomy.statusSizes[filter.slug] ?? 0}
      />
    ));

  const title = i18n._('filter.status.title');
  const matchAllTitle = i18n._('filter.status.matchAll');
  const matchAll = TorrentFilterStore.statusFilterMatchAll;

  const [expanded, setExpanded] = useState<boolean>(true);
  const expandoClick = () => {
    setExpanded(!expanded);
  };

  return (
    <ul aria-label={title} className="sidebar-filter sidebar__item" role="menu">
      <li className="sidebar-filter__heading" role="none">
        <Expando className="sidebar-filter__item--heading" expanded={expanded} handleClick={expandoClick}>
          {title}
        </Expando>
        <button
          aria-checked={matchAll}
          aria-label={matchAllTitle}
          className="sidebar-filter__match-toggle"
          disabled={TorrentFilterStore.statusFilter.length < 2}
          onClick={(event) => {
            event.stopPropagation();
            TorrentFilterStore.setStatusFilterMatchAll(!matchAll);
          }}
          role="switch"
          title={matchAllTitle}
          type="button"
        />
      </li>
      {expanded && filterElements}
    </ul>
  );
});

export default StatusFilters;
