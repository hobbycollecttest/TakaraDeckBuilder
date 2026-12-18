# Reading finished games for the study (since 2026-12-18)

Jeff (2026-12-18): study all the replays; the separate "recorded games" were removed from every game.
Every finished match against the CPU is saved as a replay in the Neon table `takaradecks_replays` (project square-sea-90623507):
`id` (the link id, tcgsimu.vercel.app/replay/<id>), `game`, `data` (setup, answers, winner, me, level, vs, ended), `created_at`.
Online matches have level `online`; a match given up has ended `conceded`.

The study tools (study.ts, swing.ts) read a JSON list of `{ id, note, match }`. One run_sql query gives it in one cell:

```sql
select '[' || string_agg(json_build_object(
  'id', id,
  'note', 'winner=' || case when data->>'winner' is null then 'none' when data->>'winner' = coalesce(data->>'me','0') then 'player' else 'cpu' end
          || ' level=' || coalesce(data->>'level','') || coalesce(' ' || nullif(data->>'ended',''), ''),
  'created_at', created_at,
  'match', json_build_object('setup', data->'setup', 'answers', data->'answers', 'me', coalesce((data->>'me')::int, 0), 'level', data->>'level', 'winner', data->'winner')
)::text, ',' order by created_at) || ']'
from takaradecks_replays
where game = 'cookierun' and coalesce(data->>'level','') <> 'online' and created_at > '<last studied created_at>';
```

Replays have no numbers, so "new since last time" goes by `created_at`. The last studied time goes in NOTES.md with each study.
Jeff's review answers are still rows in `takaradecks_reports` whose note starts with `[review]`; their `record` is now the replay id (old ones: the old record number).
Then: `npx tsx tools/cookierun/swing.ts replays.json all > swing.jsonl` and `python3 tools/cookierun/swing-sum.py swing.jsonl`.
