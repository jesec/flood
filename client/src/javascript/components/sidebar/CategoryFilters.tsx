import {FC, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {useLingui} from '@lingui/react';

import SidebarFilter from './SidebarFilter';
import Expando from './Expando';
import SettingStore from '../../stores/SettingStore';
import TorrentFilterStore from '../../stores/TorrentFilterStore';

const UNCATEGORIZED_SLUG = '\u0000uncategorized';

const CategoryFilters: FC = observer(() => {
  const {i18n} = useLingui();
  const [expanded, setExpanded] = useState<boolean>(true);

  if (!SettingStore.floodSettings.UISidebarFilterCategory || !SettingStore.clientCapabilities?.categories) {
    return null;
  }

  const categories = Object.keys(TorrentFilterStore.taxonomy.categoryCounts)
    .filter((category) => category !== '')
    .sort((a, b) => a.localeCompare(b));

  if (categories.length === 0) {
    return null;
  }

  const filterItems = ['', ...categories];
  if (TorrentFilterStore.taxonomy.uncategorizedCount > 0) {
    filterItems.splice(1, 0, UNCATEGORIZED_SLUG);
  }

  const filterElements = filterItems.map((filter) => {
    const isUncategorized = filter === UNCATEGORIZED_SLUG;
    const isAll = filter === '';

    return (
      <SidebarFilter
        handleClick={(slug) => {
          if (slug === '') {
            TorrentFilterStore.setCategoryFilter(null);
          } else if (slug === UNCATEGORIZED_SLUG) {
            TorrentFilterStore.setCategoryFilter('');
          } else {
            TorrentFilterStore.setCategoryFilter(slug);
          }
        }}
        count={
          isAll
            ? TorrentFilterStore.taxonomy.categoryCounts[''] || 0
            : isUncategorized
              ? TorrentFilterStore.taxonomy.uncategorizedCount
              : TorrentFilterStore.taxonomy.categoryCounts[filter] || 0
        }
        key={filter}
        isActive={
          isAll
            ? TorrentFilterStore.categoryFilter == null
            : isUncategorized
              ? TorrentFilterStore.categoryFilter === ''
              : TorrentFilterStore.categoryFilter === filter
        }
        name={isUncategorized ? i18n._('filter.uncategorized') : filter}
        slug={filter}
        size={
          isAll
            ? TorrentFilterStore.taxonomy.categorySizes['']
            : isUncategorized
              ? TorrentFilterStore.taxonomy.uncategorizedSize
              : TorrentFilterStore.taxonomy.categorySizes[filter]
        }
      />
    );
  });

  const title = i18n._('filter.category.title');

  return (
    <ul aria-label={title} className="sidebar-filter sidebar__item" role="menu">
      <li className="sidebar-filter__item" role="none">
        <Expando
          className="sidebar-filter__item--heading"
          expanded={expanded}
          handleClick={() => setExpanded(!expanded)}
        >
          {title}
        </Expando>
      </li>
      {expanded && filterElements}
    </ul>
  );
});

export default CategoryFilters;
