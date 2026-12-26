# Flood with IMDb ratings and Filmweb links

Local modification of [Flood 4.20.1](https://github.com/jesec/flood/tree/ac674b9a6e31b1d6e3c4c7383b9fa70629e73af9) under GPL-3.0-only. The bundle contains the server and UI. Use Node.js 22 or newer and Python 3.9 or newer. The existing rTorrent daemon stays in place. The bundle runs as a separate Flood instance for testing.

## Try it on Ubuntu

Extract the archive into a new directory. Run these commands from that directory as a regular account with read access to /media/rtorrent. Use the same user for cron and Flood so they can share the ratings file. The examples assume your current folder is ~/flood-imdb.

```sh
node --version
mkdir -p -m 700 "$HOME/flood-imdb/data"
python3 ratings.py /media/rtorrent --flood-json "$HOME/flood-imdb/data/ratings.json"
FLOOD_IMDB_FILE="$HOME/flood-imdb/data/ratings.json" node flood-imdb.mjs --host 127.0.0.1 --port 3100 --rundir "$HOME/flood-imdb/data/test-instance"
```

From your Mac, forward the test port over SSH. Replace the username and server address if needed.

```sh
ssh -N -L 3100:127.0.0.1:3100 user@server.example.com
```

Open http://127.0.0.1:3100/ on the Mac. Create the first Flood account in the isolated test instance and configure the same rTorrent socket or SCGI endpoint used by your existing Flood. Your test instance controls the same live torrents, so avoid changing them during inspection. Keep your original Flood database separate. Stop the test with Ctrl+C.

In Settings → User Interface, enable IMDb in the torrent list columns, drag it next to Name, and save. Use the column heading or sort menu to sort. A dash means no confirmed rating. A series uses one score across episodes. The number comes from Cinemeta's IMDb rating field. Flood itself makes no ratings API calls.

## Filmweb column

Use the updated Flood build and Python script together. Add `--filmweb` to the index command below and to your daily job only if you want to send parsed titles to Filmweb. The flag is optional. Leave it out to keep the original numeric IMDb index.

```sh
python3 ratings.py /media/rtorrent --flood-json "$HOME/flood-imdb/data/ratings.json" --filmweb
```

In Settings → User Interface, enable Filmweb in the torrent list columns and save. Tap Filmweb ↗ to open a new tab. Episodes link to the series page. The job checks title, release year and media type. A dash means no unique match or a lookup failed. Flood reads the local file every minute. It makes no requests to Filmweb while scrolling. Filmweb can change its search API, so links may be unavailable even for titles on the site.

## Daily updates

Add one line to the same user's crontab. Replace any previous ratings job if you want to avoid duplicate lookups. Keep --html /tmp/index.html only if you still run the web page. The new script retains --serve and Filmweb links.

```cron
0 4 * * * /usr/bin/python3 "$HOME/flood-imdb/ratings.py" /media/rtorrent --flood-json "$HOME/flood-imdb/data/ratings.json" --html /tmp/index.html
```

The Python job sends parsed titles to Cinemeta as in the original script. It writes the score index locally with mode 0640. The keys are exact top-level file or directory names, including extensions. Renamed torrents, incomplete file names and nested downloads can miss. The job skips ambiguous matches and preserves an existing output on lookup errors. Check cron output if scores stop changing. Run the command manually to refresh sooner.

Flood reloads this index every minute. A missing or malformed file leaves the most recent valid scores in memory. Scores appear on the next torrent poll. Flood sends matched scores and optional Filmweb paths with the corresponding torrents. Keep the index outside public web directories. For Docker, mount the data directory read-only into the custom Flood container, set FLOOD_IMDB_FILE to the container path, and ensure the container account can read it. Mount the directory because updates replace the file atomically. The stock Flood image does not include this change.

## Source and verification

The matching source archive includes scripts/ratings.py and the OpenSpec notes. To rebuild with the package manager pinned in package.json, run pnpm install --frozen-lockfile and pnpm run build. Copy dist/index.js as flood-imdb.mjs. The runtime package includes the GPL license.

Run `python3 scripts/test_ratings.py` and `pnpm exec vitest run --project app server/services/imdbRatings.test.ts` to check the exporter and index reader offline.
