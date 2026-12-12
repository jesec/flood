import classnames from 'classnames';
import {FC, useState} from 'react';

import {css} from '@client/styled-system/css';
import {Checkbox} from '@client/ui';
import {FolderClosedSolid, FolderOpenSolid} from '@client/ui/icons';

import type {
  TorrentContentPriority,
  TorrentContentSelection,
  TorrentContentSelectionTree,
} from '@shared/types/TorrentContent';
import type {TorrentProperties} from '@shared/types/Torrent';

// TODO: Fix this circular dependency
import DirectoryTree from './DirectoryTree';

interface DirectoryTreeNodeProps {
  id: string;
  depth: number;
  hash: TorrentProperties['hash'];
  path: Array<string>;
  directoryName: string;
  itemsTree: TorrentContentSelectionTree;
  isSelected: boolean;
  onItemSelect: (selection: TorrentContentSelection) => void;
  onPriorityChange: (index: number, priority: TorrentContentPriority) => void;
  showFilePriority: boolean;
}

const DirectoryTreeNode: FC<DirectoryTreeNodeProps> = ({
  depth,
  directoryName,
  id,
  itemsTree,
  hash,
  path,
  isSelected,
  onItemSelect,
  onPriorityChange,
  showFilePriority,
}: DirectoryTreeNodeProps) => {
  const [expanded, setExpanded] = useState<boolean>(false);
  const currentPath = [...path, directoryName];

  return (
    <div
      className={classnames('directory-tree__branch', `directory-tree__branch--depth-${depth}`, {
        'directory-tree__node--selected': isSelected,
      })}
    >
      <button
        className={classnames(
          'directory-tree__node',
          'directory-tree__node--selectable directory-tree__node--directory',
          css({
            width: '100%',
            textAlign: 'left',
            _focus: {
              outline: 'none',
              WebkitTapHighlightColor: 'transparent',
            },
            _focusVisible: {
              outline: 'dashed',
            },
          }),
          {
            'is-expanded': expanded,
          },
        )}
        type="button"
        onClick={() => setExpanded(!expanded)}
        title={directoryName}
      >
        <div className="file__label">
          <div className="file__checkbox directory-tree__checkbox">
            <div
              className="directory-tree__checkbox__item
          directory-tree__checkbox__item--checkbox"
            >
              <Checkbox
                checked={isSelected}
                id={id}
                onClick={() =>
                  onItemSelect({
                    type: 'directory',
                    depth,
                    path: currentPath,
                    select: !isSelected,
                  })
                }
              />
            </div>
            <div
              className="directory-tree__checkbox__item
          directory-tree__checkbox__item--icon"
            >
              {expanded ? <FolderOpenSolid /> : <FolderClosedSolid />}
            </div>
          </div>
          <div className="file__name">{directoryName}</div>
        </div>
      </button>
      {expanded ? (
        <div className="directory-tree__node directory-tree__node--group">
          <DirectoryTree
            depth={depth}
            hash={hash}
            key={`${expanded}-${depth}`}
            onItemSelect={onItemSelect}
            onPriorityChange={onPriorityChange}
            path={currentPath}
            itemsTree={itemsTree}
            showFilePriority={showFilePriority}
          />
        </div>
      ) : null}
    </div>
  );
};

export default DirectoryTreeNode;
