import type {FloodSettings} from '@shared/types/FloodSettings';

type RatioColorLevel = FloodSettings['UIRatioColorLevels'][number];

// A ratio uses the level with the highest `min` it reaches, so levels can be stored in any order.
export const getRatioColorLevel = (ratio: number, levels: Array<RatioColorLevel>): RatioColorLevel | null => {
  if (!Number.isFinite(ratio) || ratio < 0) {
    return null;
  }

  return levels.reduce<RatioColorLevel | null>(
    (match, level) => (ratio >= level.min && (match == null || level.min >= match.min) ? level : match),
    null,
  );
};
