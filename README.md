# stats-watch

Daily scores for the Stats Watch face on my Garmin.

`stats.txt` is rewritten each morning by the Daily Stats nudge from the Character Stats dashboard. The watch face downloads it every 30 minutes through the Garmin Connect app. Its lines:

- `1|updated|level|change|STAT:score:prior|...`: the scores, where `-` means no data yet.
- `K|training kcal|rest kcal`: the day's calorie targets from athletedata. The watch shows the training-day goal on days with a workout scheduled and the rest-day goal on Rest days, between DEF and INT.
- `W|YYYY-MM-DD|workout,workout,...`: the training plan, one workout per day starting on that date (Lift, Run, Run + Lift, Run + Climb, Ride, Rest, or a race name).
- `R|YYYY-MM-DD|race name`: one line per race.

The watch shows today's workout between DEF and STR, and the days until the next race between CON and WILL. On a race day the workout is the race name and the countdown says Today. It works these out from the watch's own date, so they stay right even on a day the scores don't update.

`plan.txt` holds the `W` and `R` lines. Edit it when the plan changes; the next morning's update carries it to the watch. The current plan runs through Feb 21, 2027.

`scripts/score.js` makes the file: the scores line, the calorie targets, then `plan.txt`. It runs the dashboard's own scoring code on each day's Strava and athletedata answers, so the watch matches the dashboard.
