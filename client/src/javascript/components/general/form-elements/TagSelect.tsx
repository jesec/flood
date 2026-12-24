import classnames from 'classnames';
import {FC, ReactElement, ReactNode, useEffect, useRef, useState} from 'react';
import {sort} from 'fast-sort';
import {observer} from 'mobx-react-lite';
import {Trans, useLingui} from '@lingui/react';
import {useKeyPressEvent} from 'react-use';

import {ContextMenu, FormElementAddon, FormRowItem, Portal, SelectItem, Textbox} from '@client/ui';
import {Chevron} from '@client/ui/icons';
import {dispatchChangeEvent} from '@client/ui/components/util/forms';

import SettingStore from '@client/stores/SettingStore';
import TorrentFilterStore from '@client/stores/TorrentFilterStore';

import type {TorrentProperties} from '@shared/types/Torrent';
import {normalizeDelugeLabel} from '@shared/util/delugeLabel';

interface TagSelectProps {
  id?: string;
  label?: ReactNode;
  defaultValue?: TorrentProperties['tags'];
  placeholder?: string;
  readOnly?: boolean;
  onTagSelected?: (tags: TorrentProperties['tags']) => void;
}

const TagSelect: FC<TagSelectProps> = ({defaultValue, placeholder, id = 'tags', label, onTagSelected, readOnly}) => {
  const {i18n} = useLingui();
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const singleLabel = SettingStore.clientCapabilities?.tagLimit === 1;
  const [selectedTags, setSelectedTags] = useState<string[]>(defaultValue ?? []);
  const formRowRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const textboxRef = useRef<HTMLInputElement>(null);

  const classes = classnames('select form__element', {
    'select--is-open': isOpen,
  });

  useKeyPressEvent('Escape', (e) => {
    e.preventDefault();
    setIsOpen(false);
  });

  useEffect(() => {
    const handleDocumentClick = (e: Event) => {
      if (!formRowRef.current?.contains(e.target as unknown as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('click', handleDocumentClick);

    return () => {
      document.removeEventListener('click', handleDocumentClick);
    };
  }, []);

  useEffect(() => {
    const value = selectedTags.join();
    if (textboxRef.current != null && textboxRef.current.value !== value) {
      textboxRef.current.value = value;
      dispatchChangeEvent(textboxRef.current);
    }
    if (onTagSelected) {
      onTagSelected(singleLabel && normalizeDelugeLabel(selectedTags) === null ? [] : selectedTags);
    }
  }, [selectedTags, onTagSelected, singleLabel]);

  return (
    <FormRowItem ref={formRowRef}>
      <div className={classes}>
        <Textbox
          autoComplete={isOpen ? 'off' : undefined}
          id={id || 'tags'}
          addonPlacement="after"
          defaultValue={defaultValue}
          label={label}
          readOnly={readOnly}
          onChange={() => {
            if (textboxRef.current != null) {
              if (singleLabel) {
                const value = textboxRef.current.value.toLowerCase();
                setSelectedTags(value ? [value] : []);
                return;
              }
              let selectedTagsArray = textboxRef.current.value
                .split(',')
                .map((tag) => tag.trim())
                .filter((tag) => tag.length > 0);

              if (textboxRef.current.value.trimEnd().endsWith(',')) {
                // Ensures that the trailing ',' does not get removed automatically.
                selectedTagsArray.push('');

                // Deduplicate
                selectedTagsArray = [...new Set(selectedTagsArray)];
              }

              setSelectedTags(selectedTagsArray);
            }
          }}
          placeholder={placeholder}
          ref={textboxRef}
        >
          {!readOnly && (
            <FormElementAddon
              ariaLabel={i18n._('torrents.tags.choose')}
              onClick={() => {
                setIsOpen(!isOpen);
              }}
              className="select__indicator"
            >
              <Chevron />
            </FormElementAddon>
          )}
          <Portal>
            <ContextMenu
              isIn={isOpen && !readOnly}
              onClick={(event) => {
                if (!singleLabel && SettingStore.floodSettings.UITagSelectorMode !== 'single') {
                  event.nativeEvent.stopImmediatePropagation();
                }
              }}
              overlayProps={{isInteractive: false}}
              ref={menuRef}
              triggerRef={textboxRef}
            >
              {singleLabel && (
                <SelectItem
                  id="deluge:clear-label"
                  key="deluge-clear-label"
                  isSelected={selectedTags.length === 0}
                  onClick={() => {
                    setSelectedTags([]);
                    setIsOpen(false);
                  }}
                >
                  <Trans id="filter.untagged" />
                </SelectItem>
              )}
              {[
                ...new Set([
                  ...(singleLabel ? [] : ['untagged']),
                  ...sort([
                    ...(SettingStore.clientTags ?? []),
                    ...Object.keys(TorrentFilterStore.taxonomy.tagCounts).filter((tag) => tag !== 'untagged'),
                  ]).asc(),
                  ...selectedTags,
                ]),
              ].reduce((accumulator: Array<ReactElement>, tag) => {
                if (tag === '') {
                  return accumulator;
                }

                accumulator.push(
                  <SelectItem
                    id={tag}
                    key={tag}
                    isSelected={selectedTags.includes(tag)}
                    onClick={() => {
                      if (singleLabel) {
                        setSelectedTags([tag]);
                        setIsOpen(false);
                      } else if (tag === 'untagged') {
                        setSelectedTags([]);
                      } else if (selectedTags.includes(tag)) {
                        setSelectedTags(selectedTags.filter((key) => key !== tag && key !== ''));
                      } else {
                        setSelectedTags([...selectedTags.filter((key) => key !== ''), tag]);
                      }
                    }}
                  >
                    {!singleLabel && tag === 'untagged' ? <Trans id="filter.untagged" /> : tag}
                  </SelectItem>,
                );
                return accumulator;
              }, [])}
            </ContextMenu>
          </Portal>
        </Textbox>
      </div>
    </FormRowItem>
  );
};

export default observer(TagSelect);
