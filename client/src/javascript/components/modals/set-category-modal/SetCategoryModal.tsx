import {FC, useRef, useState} from 'react';
import {useLingui} from '@lingui/react';

import {Form, FormHandle, FormRow} from '@client/ui';
import TorrentActions from '@client/actions/TorrentActions';
import TorrentStore from '@client/stores/TorrentStore';

import Modal from '../Modal';
import CategorySelect from '../../general/form-elements/CategorySelect';

const SetCategoryModal: FC = () => {
  const formRef = useRef<FormHandle>(null);
  const {i18n} = useLingui();
  const [isSettingCategory, setIsSettingCategory] = useState<boolean>(false);

  const defaultCategory =
    TorrentStore.selectedTorrents.map((hash: string) => TorrentStore.torrents[hash]?.category ?? '')[0] ?? '';

  return (
    <Modal
      heading={i18n._('torrents.set.category.heading')}
      content={
        <div className="modal__content inverse">
          <Form ref={formRef}>
            <FormRow>
              <CategorySelect
                defaultValue={defaultCategory}
                id="category"
                placeholder={i18n._('torrents.set.category.enter.category')}
              />
            </FormRow>
          </Form>
        </div>
      }
      actions={[
        {
          content: i18n._('button.cancel'),
          clickHandler: null,
          triggerDismiss: true,
          type: 'tertiary',
        },
        {
          content: i18n._('torrents.set.category.button.set'),
          clickHandler: () => {
            if (formRef.current == null) {
              return;
            }

            const {selectedTorrents} = TorrentStore;
            const formData = formRef.current.getFormData() as {category?: string};
            const category = formData.category ?? '';

            if (selectedTorrents.length === 0) {
              return;
            }

            setIsSettingCategory(true);
            TorrentActions.setCategory({
              hashes: selectedTorrents,
              category,
            }).then(
              () => setIsSettingCategory(false),
              () => setIsSettingCategory(false),
            );
          },
          isLoading: isSettingCategory,
          triggerDismiss: false,
          type: 'primary',
        },
      ]}
    />
  );
};

export default SetCategoryModal;
