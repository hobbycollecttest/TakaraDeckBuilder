"""Prints the SQL that swaps every saved deck's alternate art for the normal art (Jeff 2026-12-19).
Run only after Jeff says yes. It first copies the whole decks table to a backup table.
The site owner's decks are left alone (that account has every alternate art).
Run: python3 scripts/downgrade_saved_decks.py > /tmp/downgrade.sql
"""
import json, os

ALT = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'src', 'alt-art.json')))
OWNER = '4eed4a2b-da3c-4917-9f44-0ea1e41d2265'
pairs = ','.join(f"('{g}','{a}','{b}')" for g, m in sorted(ALT.items()) for a, b in sorted(m.items()))
print(f"""BEGIN;
CREATE TABLE takaradecks_decks_backup_20261219 AS SELECT * FROM takaradecks_decks;
CREATE TEMP TABLE alt_map (game text, alt text, base text) ON COMMIT DROP;
INSERT INTO alt_map VALUES {pairs};
UPDATE takaradecks_decks d SET
  cards = (SELECT jsonb_object_agg(k, n) FROM (
    SELECT coalesce(m.base, e.key) AS k, sum(e.value::int) AS n FROM jsonb_each_text(d.cards) e
    LEFT JOIN alt_map m ON m.game = d.game AND m.alt = e.key GROUP BY 1) x),
  cover = coalesce((SELECT base FROM alt_map m WHERE m.game = d.game AND m.alt = d.cover), d.cover)
WHERE d.user_id <> '{OWNER}' AND EXISTS (SELECT 1 FROM jsonb_object_keys(d.cards) k JOIN alt_map m ON m.game = d.game AND m.alt = k);
COMMIT;""")
