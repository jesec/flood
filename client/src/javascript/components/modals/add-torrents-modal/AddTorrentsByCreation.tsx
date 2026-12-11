import {FC, useRef, useState} from 'react';
import {observer} from 'mobx-react-lite';
import {useLingui} from '@lingui/react';

import {Checkbox, Form, FormHandle, FormRow, Textbox} from '@client/ui';
import {parseTorrentTags} from '@client/util/confirmTorrentTags';
import {saveAddTorrentsUserPreferences} from '@client/util/userPreferences';
import TorrentActions from '@client/actions/TorrentActions';
import SettingStore from '@client/stores/SettingStore';
import UIStore from '@client/stores/UIStore';

import AddTorrentsActions from './AddTorrentsActions';
import FilesystemBrowserTextbox from '../../general/form-elements/FilesystemBrowserTextbox';
import TagSelect from '../../general/form-elements/TagSelect';
import TextboxRepeater, {getTextArray} from '../../general/form-elements/TextboxRepeater';

type AddTorrentsByCreationFormData = {
  [trackers: string]: string;
} & {
  name: string;
  sourcePath: string;
  comment: string;
  infoSource: string;
  isPrivate: boolean;
  start: boolean;
  tags: string;
};

const AddTorrentsByCreation: FC = observer(() => {
  const capabilities = SettingStore.clientCapabilities;
  const formRef = useRef<FormHandle>(null);
  const {i18n} = useLingui();
  const [isCreatingTorrents, setIsCreatingTorrents] = useState<boolean>(false);

  return (
    <Form className="inverse" ref={formRef}>
      <FilesystemBrowserTextbox id="sourcePath" label={i18n._('torrents.create.source.path.label')} />
      <TextboxRepeater
        id="trackers"
        label={i18n._('torrents.create.trackers.label')}
        placeholder={i18n._('torrents.create.tracker.input.placeholder')}
        defaultValues={[{id: 0, value: ''}]}
      />
      <FormRow>
        <Textbox
          id="name"
          label={i18n._('torrents.create.base.name.label')}
          placeholder={i18n._('torrents.create.base.name.input.placeholder')}
        />
      </FormRow>
      <FormRow>
        <Textbox
          id="comment"
          label={i18n._('torrents.create.comment.label')}
          placeholder={i18n._('torrents.create.comment.input.placeholder')}
        />
      </FormRow>
      <FormRow>
        <Textbox
          id="infoSource"
          label={i18n._('torrents.create.info.source.label')}
          placeholder={i18n._('torrents.create.info.source.input.placeholder')}
        />
      </FormRow>
      <FormRow>
        <Checkbox grow={false} id="isPrivate">
          {i18n._('torrents.create.is.private.label')}
        </Checkbox>
      </FormRow>
      {capabilities?.tags && (
        <FormRow>
          <TagSelect
            id="tags"
            label={i18n._('torrents.add.tags')}
            placeholder={i18n._('torrents.create.tags.input.placeholder')}
          />
        </FormRow>
      )}
      <AddTorrentsActions
        onAddTorrentsClick={() => {
          if (formRef.current == null) {
            return;
          }

          const formData = formRef.current.getFormData() as Partial<AddTorrentsByCreationFormData>;
          if (formData.sourcePath == null) {
            return;
          }

          setIsCreatingTorrents(true);
          TorrentActions.createTorrent({
            name: formData.name,
            sourcePath: formData.sourcePath,
            trackers: getTextArray(formData, 'trackers'),
            comment: formData.comment,
            infoSource: formData.infoSource,
            isPrivate: formData.isPrivate || false,
            start: formData.start || false,
            tags: parseTorrentTags(formData.tags),
          }).then((submitted) => {
            if (submitted === false) {
              setIsCreatingTorrents(false);
              return;
            }
            UIStore.setActiveModal(null);

            saveAddTorrentsUserPreferences({
              start: formData.start,
              destination: formData.sourcePath,
              tab: 'by-creation',
            });
          });
        }}
        isAddingTorrents={isCreatingTorrents}
      />
    </Form>
  );
});

export default AddTorrentsByCreation;
