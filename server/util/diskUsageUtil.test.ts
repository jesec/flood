import {describe, expect, it} from 'vitest';

import {parseDf} from './diskUsageUtil';

const disk = (target: string, size: number, used: number, avail: number) => ({
  target,
  size: size * 1024,
  used: used * 1024,
  avail: avail * 1024,
});

describe('parseDf', () => {
  it('reads the output of Linux and FreeBSD', () => {
    expect(
      parseDf(`Filesystem     1K-blocks     Used Available Use% Mounted on
/dev/vda1       61713920 37914112  21242052  65% /
/dev/sdb1           1000      400       600  40% /mnt/my disk
//nas/my movies     2000      500      1500  25% /mnt/movies
/dev/ada0p2         1000     1010       -10 101% /full
`),
    ).toEqual([
      disk('/', 61713920, 37914112, 21242052),
      disk('/mnt/my disk', 1000, 400, 600),
      disk('/mnt/movies', 2000, 500, 1500),
      disk('/full', 1000, 1010, -10),
    ]);
  });

  it('reads the output of macOS', () => {
    expect(
      parseDf(`Filesystem    1024-blocks      Used Available Capacity iused      ifree %iused  Mounted on
/dev/disk3s1s1  482797652  10000000 200000000     5%  350000 2000000000    0%   /
map auto_home           0         0         0   100%       0          0  100%   /System/Volumes/Data/home
/dev/disk4s1         1000       400       600    40%       1         99    1%   /Volumes/My Disk
`),
    ).toEqual([
      disk('/', 482797652, 10000000, 200000000),
      disk('/System/Volumes/Data/home', 0, 0, 0),
      disk('/Volumes/My Disk', 1000, 400, 600),
    ]);
  });

  it('ignores lines that are not file systems', () => {
    expect(parseDf('')).toEqual([]);
    expect(parseDf('Filesystem 1K-blocks Used Available Use% Mounted on\n')).toEqual([]);
  });
});
