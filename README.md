# stats-watch

Daily scores for the Stats Watch face on my Garmin.

`stats.txt` holds one line, rewritten each morning by the Daily Stats nudge from the Character Stats dashboard. The watch face downloads it every 30 minutes through the Garmin Connect app.

Format: `1|updated|level|change|STAT:score:prior|...`, where `-` means no data yet.

`scripts/score.js` makes the line. It runs the dashboard's own scoring code on each day's Strava and athletedata answers, so the watch matches the dashboard.
