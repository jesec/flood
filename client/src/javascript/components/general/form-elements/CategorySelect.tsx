import classnames from 'classnames';
import {FC, ReactNode, useEffect, useRef, useState} from 'react';
import {useKeyPressEvent} from 'react-use';
import {useLingui} from '@lingui/react';

import {ContextMenu, FormElementAddon, FormRowItem, Portal, SelectItem, Textbox} from '@client/ui';
import {Chevron} from '@client/ui/icons';
import SettingStore from '@client/stores/SettingStore';
import TorrentFilterStore from '@client/stores/TorrentFilterStore';

interface CategorySelectProps {
  id?: string;
  label?: ReactNode;
  defaultValue?: string;
  placeholder?: string;
}

const CategorySelect: FC<CategorySelectProps> = ({defaultValue = '', placeholder, id = 'category', label}) => {
  const {i18n} = useLingui();
  const existingOnly = SettingStore.clientCapabilities?.client === 'Deluge';
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<string>(defaultValue);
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
    if (textboxRef.current != null) {
      textboxRef.current.value = selectedCategory;
    }
  }, [selectedCategory]);

  const suggestions = Array.from(
    new Set([
      ...SettingStore.clientCategories,
      ...Object.keys(TorrentFilterStore.taxonomy.categoryCounts).filter((category) => category !== ''),
    ]),
  ).sort((a, b) => a.localeCompare(b));

  return (
    <FormRowItem ref={formRowRef}>
      <div className={classes}>
        <Textbox
          autoComplete={isOpen ? 'off' : undefined}
          id={id}
          addonPlacement="after"
          defaultValue={defaultValue}
          label={label}
          readOnly={existingOnly}
          onClick={existingOnly ? () => setIsOpen(!isOpen) : undefined}
          onChange={() => {
            if (textboxRef.current != null) {
              setSelectedCategory(textboxRef.current.value);
            }
          }}
          placeholder={placeholder}
          ref={textboxRef}
        >
          <FormElementAddon
            onClick={() => {
              setIsOpen(!isOpen);
            }}
            className="select__indicator"
          >
            <Chevron />
          </FormElementAddon>
          <Portal>
            <ContextMenu isIn={isOpen} overlayProps={{isInteractive: false}} ref={menuRef} triggerRef={textboxRef}>
              <SelectItem
                id=""
                isSelected={selectedCategory === ''}
                onClick={() => {
                  setSelectedCategory('');
                  setIsOpen(false);
                }}
              >
                {i18n._('filter.uncategorized')}
              </SelectItem>
              {suggestions.map((category) => (
                <SelectItem
                  id={category}
                  key={category}
                  isSelected={selectedCategory === category}
                  onClick={() => {
                    setSelectedCategory(category);
                    setIsOpen(false);
                  }}
                >
                  {category}
                </SelectItem>
              ))}
            </ContextMenu>
          </Portal>
        </Textbox>
      </div>
    </FormRowItem>
  );
};

export default CategorySelect;
