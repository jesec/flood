import {FC, useEffect, useRef, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {useLingui} from '@lingui/react';

import {confirmTorrentTags, parseTorrentTags} from '@client/util/confirmTorrentTags';
import {Form, FormHandle, FormRow} from '@client/ui';
import TorrentActions from '@client/actions/TorrentActions';
import SettingStore from '@client/stores/SettingStore';
import TorrentStore from '@client/stores/TorrentStore';
import UIStore from '@client/stores/UIStore';

import Modal from '../Modal';
import TagSelect from '../../general/form-elements/TagSelect';

const SetTagsModal: FC = observer(() => {
  const formRef = useRef<FormHandle>(null);
  const {i18n} = useLingui();
  const [isSettingTags, setIsSettingTags] = useState<boolean>(false);

  const tagsEnabled = SettingStore.clientCapabilities?.tags;
  useEffect(() => {
    if (tagsEnabled === false && UIStore.activeModal?.id === 'set-taxonomy') {
      UIStore.setActiveModal(null);
    }
  }, [tagsEnabled]);

  if (!tagsEnabled) {
    return null;
  }

  return (
    <Modal
      heading={i18n._('torrents.set.tags.heading')}
      content={
        <div className="modal__content inverse">
          <Form ref={formRef}>
            <FormRow>
              <TagSelect
                defaultValue={TorrentStore.torrents[TorrentStore.selectedTorrents[0]]?.tags.slice()}
                id="tags"
                placeholder={i18n._('torrents.set.tags.enter.tags')}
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
          content: i18n._('torrents.set.tags.button.set'),
          clickHandler: async () => {
            if (formRef.current == null) {
              return;
            }

            const {selectedTorrents} = TorrentStore;
            const formData = formRef.current.getFormData() as {tags: string};
            const tags = parseTorrentTags(formData.tags);

            if (selectedTorrents?.length > 0) {
              setIsSettingTags(true);
              try {
                const allowCreate = confirmTorrentTags(tags);
                if (allowCreate !== null) {
                  await TorrentActions.setTags({hashes: selectedTorrents, tags}, allowCreate);
                }
              } finally {
                setIsSettingTags(false);
              }
            }
          },
          isLoading: isSettingTags,
          triggerDismiss: false,
          type: 'primary',
        },
      ]}
    />
  );
});

export default SetTagsModal;
