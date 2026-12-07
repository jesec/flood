import {CSSProperties, FC} from 'react';
import {observer} from 'mobx-react-lite';
import {useLingui} from '@lingui/react';

import {formatNumber} from '@client/util/format';
import {getRatioColorLevel} from '@client/util/ratio';
import SettingStore from '@client/stores/SettingStore';

interface RatioValueProps {
  ratio: number;
  formatOptions?: Intl.NumberFormatOptions;
}

const RatioValue: FC<RatioValueProps> = observer(({ratio, formatOptions}: RatioValueProps) => {
  const {i18n} = useLingui();
  const {UIRatioColorsEnabled, UIRatioColorLevels} = SettingStore.floodSettings;
  const level = UIRatioColorsEnabled ? getRatioColorLevel(ratio, UIRatioColorLevels) : null;
  const value = formatNumber(i18n.locale, ratio, formatOptions);

  if (level == null) {
    return <span>{value}</span>;
  }

  return (
    <span
      className="ratio"
      style={{'--ratio-color-light': level.light, '--ratio-color-dark': level.dark} as CSSProperties}
    >
      {value}
    </span>
  );
});

export default RatioValue;
