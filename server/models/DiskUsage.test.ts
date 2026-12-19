import {afterEach, describe, expect, it, vi} from 'vitest';

const LONG_PATH = '/mnt/a-mount-point-with-a-very-long-path';

const getReportedTargets = async (watchMountPoints?: string[]) => {
  vi.resetModules();
  vi.doMock('../../config', () => ({default: {watchMountPoints}}));
  vi.doMock('../util/diskUsageUtil', () => ({
    isPlatformSupported: () => true,
    diskUsage: {
      [process.platform]: async () => ['/', LONG_PATH].map((target) => ({target, size: 2, used: 1, avail: 1})),
    },
  }));

  const {default: DiskUsage} = await import('./DiskUsage');
  await vi.waitFor(() => expect(DiskUsage.getDiskUsage().disks).not.toHaveLength(0));
  return DiskUsage.getDiskUsage().disks.map(({target}) => target);
};

describe('DiskUsage', () => {
  afterEach(() => {
    vi.doUnmock('../../config');
    vi.doUnmock('../util/diskUsageUtil');
    vi.resetModules();
  });

  it('reports mount points with a very long path by default', async () => {
    expect(await getReportedTargets()).toEqual(['/', LONG_PATH]);
  });

  it('reports mount points with a very long path when they are selected with --watch-mount-point', async () => {
    expect(await getReportedTargets(['/', LONG_PATH])).toEqual(['/', LONG_PATH]);
  });
});
