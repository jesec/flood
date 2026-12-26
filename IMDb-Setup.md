# Flood with IMDb ratings and Filmweb links

Local modification of [Flood 4.20.1](https://github.com/jesec/flood/tree/ac674b9a6e31b1d6e3c4c7383b9fa70629e73af9) under GPL-3.0-only. The bundle contains the server and UI. Use Node.js 22 or newer and, only for the optional file exporter, Python 3.9 or newer. The existing rTorrent daemon stays in place. The bundle runs as a separate Flood instance for testing.

## Automatic mode without cron

Use this fork's updated server. Set `FLOOD_IMDB_AUTO=1` in the environment of the Flood process, keep its existing arguments and runtime directory, then restart it. For systemd add `Environment=FLOOD_IMDB_AUTO=1` under `[Service]` in the unit override. For a container set the environment variable on a build of this fork. No ratings file or Python process is required. In Settings → User Interface enable IMDb and Filmweb and save.

This is a server-wide opt-in. Parsed titles from existing and new recognizable torrents (including private torrents) go to Cinemeta and Filmweb. No torrent hashes, tracker URLs or directories are needed. Names with a year, an episode or season marker, or a supported video extension are candidates. Matching can miss unusual release names. An episode links to its series. Unmatched fields show a dash.

Flood queues the work on its next successful torrent-list poll, even during download. The default interval is 2 seconds with an active UI and 15 minutes when idle. To detect additions from other clients sooner while idle, add `--clientpollidle 30000` to Flood's command for 30-second polling. A magnet may need to acquire a title first. New titles take priority over queued work. Results appear on a subsequent poll without reloading the browser.

Matching runs one title at a time and shares lookups across episodes. The cache is under `db/media-ratings` in the Flood runtime directory. Complete matches refresh after 24 hours, incomplete results after 6 hours and failures after 15 minutes while listed. Leave `FLOOD_IMDB_FILE` unset unless you want local fallback data. Remove the old cron job after checking automatic mode, or keep it for the separate HTML page. Disable automatic lookups by removing the variable and restarting.

## Try it on Ubuntu

Extract the bundle as a regular user and run from its directory. This example uses a separate test database. For an existing installation, preserve its own runtime directory and arguments.

```sh
node --version
FLOOD_IMDB_AUTO=1 node flood-imdb.mjs --host 127.0.0.1 --port 3100 --rundir "$HOME/flood-imdb/data/test-instance"
```

From your Mac, forward the test port over SSH. Replace the username and server address if needed.

```sh
ssh -N -L 3100:127.0.0.1:3100 user@server.example.com
```

Open http://127.0.0.1:3100/ on the Mac. Create the first Flood account in the isolated test instance and configure the same rTorrent socket or SCGI endpoint used by your existing Flood. Your test instance controls the same live torrents, so avoid changing them during inspection. Keep your original Flood database separate. Stop the test with Ctrl+C.

In Settings → User Interface, enable IMDb in the torrent list columns, drag it next to Name, and save. Use the column heading or sort menu to sort. A dash means no confirmed rating. A series uses one score across episodes. The number comes from Cinemeta's IMDb rating field. Automatic mode performs the API requests on the server.

## Optional file mode instead of automatic lookups

For the previous workflow, set `FLOOD_IMDB_FILE` to the absolute index path and omit `FLOOD_IMDB_AUTO`. Use the same user for cron and Flood.

Use the updated Flood build and Python script together. Add `--filmweb` to the index command below and to your daily job only if you want to send parsed titles to Filmweb. The flag is optional. Leave it out to keep the original numeric IMDb index.

```sh
python3 ratings.py /media/rtorrent --flood-json "$HOME/flood-imdb/data/ratings.json" --filmweb
```

In Settings → User Interface, enable Filmweb in the torrent list columns and save. Tap Filmweb ↗ to open a new tab. Episodes link to the series page. The job checks title, release year and media type. A dash means no unique match or a lookup failed. Flood reads the local file every minute. It makes no requests to Filmweb while scrolling. Filmweb can change its search API, so links may be unavailable even for titles on the site.

### Daily updates for file mode

Add one line to the same user's crontab. Replace any previous ratings job if you want to avoid duplicate lookups. Keep --html /tmp/index.html only if you still run the web page. The new script retains --serve and Filmweb links.

```cron
0 4 * * * /usr/bin/python3 "$HOME/flood-imdb/ratings.py" /media/rtorrent --flood-json "$HOME/flood-imdb/data/ratings.json" --html /tmp/index.html
```

The Python job sends parsed titles to Cinemeta as in the original script. It writes the score index locally with mode 0640. The keys are exact top-level file or directory names, including extensions. Renamed torrents, incomplete file names and nested downloads can miss. The job skips ambiguous matches and preserves an existing output on lookup errors. Check cron output if scores stop changing. Run the command manually to refresh sooner.

Flood reloads this index every minute. A missing or malformed file leaves the most recent valid scores in memory. Scores appear on the next torrent poll. Flood sends matched scores and optional Filmweb paths with the corresponding torrents. Keep the index outside public web directories. For Docker, mount the data directory read-only into the custom Flood container, set FLOOD_IMDB_FILE to the container path, and ensure the container account can read it. Mount the directory because updates replace the file atomically. The stock Flood image does not include this change.

## Source and verification

The matching source archive includes scripts/ratings.py and the OpenSpec notes. To rebuild with the package manager pinned in package.json, run pnpm install --frozen-lockfile and pnpm run build. Copy dist/index.js as flood-imdb.mjs. The runtime package includes the GPL license.

Run `python3 scripts/test_ratings.py` and `pnpm exec vitest run --project app server/services/mediaLookup.test.ts server/services/imdbRatings.test.ts` to check the exporter and index reader offline.
