import {FC, useState} from 'react';
import {Trans} from '@lingui/react';

import {css} from '@client/styled-system/css';
import {AddMini, RemoveMini} from '@client/ui/icons';
import {Button, FormElementAddon, FormRow, FormRowGroup, FormRowItem, Textbox} from '@client/ui';
import SettingStore from '@client/stores/SettingStore';
import ToggleList from '@client/components/general/ToggleList';

import {defaultRatioColorLevels} from '@shared/schema/FloodSettings';
import type {FloodSettings} from '@shared/types/FloodSettings';

type RatioColorLevels = FloodSettings['UIRatioColorLevels'];
type EditableLevels = Array<RatioColorLevels[number] & {key: number}>;

const colorInputClassName = css({
  width: '100%',
  height: '38px',
  padding: '2px',
  cursor: 'pointer',
});

// Stable React keys for rows, which have no identity of their own.
let nextLevelKey = 0;
const withKeys = (levels: RatioColorLevels): EditableLevels =>
  levels.map((level) => {
    nextLevelKey += 1;
    return {...level, key: nextLevelKey};
  });

interface RatioColorsSettingsProps {
  onSettingsChange: (changedSettings: Partial<FloodSettings>) => void;
}

const RatioColorsSettings: FC<RatioColorsSettingsProps> = ({onSettingsChange}: RatioColorsSettingsProps) => {
  const [enabled, setEnabled] = useState<boolean>(SettingStore.floodSettings.UIRatioColorsEnabled);
  const [levels, setLevels] = useState<EditableLevels>(() => withKeys(SettingStore.floodSettings.UIRatioColorLevels));

  const updateLevels = (nextLevels: EditableLevels) => {
    setLevels(nextLevels);
    onSettingsChange({UIRatioColorLevels: nextLevels.map(({min, light, dark}) => ({min, light, dark}))});
  };

  const updateLevel = (index: number, changes: Partial<RatioColorLevels[number]>) => {
    const nextLevels = levels.slice();
    nextLevels[index] = {...nextLevels[index], ...changes};
    updateLevels(nextLevels);
  };

  return (
    <FormRowGroup>
      <FormRow>
        <ToggleList
          items={[
            {
              label: 'settings.ui.ratio.colors.enabled',
              checked: enabled,
              onClick: () => {
                setEnabled(!enabled);
                onSettingsChange({UIRatioColorsEnabled: !enabled});
              },
            },
          ]}
        />
      </FormRow>
      {enabled &&
        levels.map((level, index) => (
          <FormRow key={level.key}>
            <Textbox
              addonPlacement="after"
              id={`ratio-color-min-${level.key}`}
              defaultValue={level.min}
              label={index === 0 && <Trans id="settings.ui.ratio.colors.min" />}
              wrapperClassName="textbox-repeater"
              onChange={(event) => {
                const min = Number(event.target.value.replace(',', '.'));
                if (event.target.value.trim() !== '' && Number.isFinite(min) && min >= 0) {
                  updateLevel(index, {min});
                }
              }}
            >
              <FormElementAddon
                onClick={() => {
                  const nextLevels = levels.slice();
                  nextLevels.splice(index + 1, 0, ...withKeys([{...level, min: level.min + 1}]));
                  updateLevels(nextLevels);
                }}
              >
                <AddMini />
              </FormElementAddon>
              {levels.length > 1 ? (
                <FormElementAddon
                  onClick={() => {
                    const nextLevels = levels.slice();
                    nextLevels.splice(index, 1);
                    updateLevels(nextLevels);
                  }}
                >
                  <RemoveMini />
                </FormElementAddon>
              ) : null}
            </Textbox>
            {(['light', 'dark'] as const).map((theme) => (
              <FormRowItem key={theme} width="one-quarter">
                {index === 0 ? (
                  <label className="form__element__label" htmlFor={`ratio-color-${theme}-${level.key}`}>
                    <Trans id={`settings.ui.ratio.colors.${theme}`} />
                  </label>
                ) : null}
                <input
                  className={`input form__element ${colorInputClassName}`}
                  id={`ratio-color-${theme}-${level.key}`}
                  type="color"
                  value={level[theme]}
                  onChange={(event) => updateLevel(index, {[theme]: event.target.value})}
                />
              </FormRowItem>
            ))}
          </FormRow>
        ))}
      {enabled ? (
        <FormRow>
          <Button priority="tertiary" onClick={() => updateLevels(withKeys(defaultRatioColorLevels))}>
            <Trans id="settings.ui.ratio.colors.reset" />
          </Button>
        </FormRow>
      ) : null}
    </FormRowGroup>
  );
};

export default RatioColorsSettings;
