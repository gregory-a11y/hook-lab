# Terminal reference

> **Fork note.** This fork reads Instagram through [treg](https://treg.to), not Apify. Sign in once with `treg login` (or set `TREG_TOKEN`, plus `TREG_ORG` for a personal token); Hook Lab picks that up. Where this page says Apify, read treg: runs are made and kept on this computer, and there is no Apify Console link to paste. See the README and `hooklab/treg.py`.

Use the local app by running `python3 hooklab.py`. On Windows replace `python3` with `py -3`. For the single-file release replace `hooklab.py` with `hooklab.pyz`. No pip install is needed.

Account commands verify Apify. Set `APIFY_TOKEN` through a [hidden prompt](CLAUDE.md) or enter it when asked. The terminal prompt is separate from the running browser session. Never include a token on the command line or in a Git commit.

| Command after `python3 hooklab.py` | Result |
| --- | --- |
| `doctor` | Check local Python and the built application without connecting |
| `--no-browser` | Start locally and print the address |
| `--port 4567` | Set the loopback port for this launch |
| `account` | Verify the token and print the current account's database path |
| `runs` | List recent Apify Reel Scraper runs |
| `sync RUN_ID` | Read an owned Apify run by ID or quoted Apify Console run link and store results when complete |
| `profile` | Summarize creators, strong and weak openings, pattern groups and personal results |
| `report` | Print the entire private workspace in JSON |
| `study SHORTCODE` | Print the transcript, beat map and comparison cohort for an existing record |
| `evidence --file data/brief.json` | Prepare reference and voice context for a brief |
| `review --file data/brief.json` | Review the top-level `line` against your proof note and references |

### Start a new Apify run

```sh
python3 hooklab.py scrape creator_one creator_two --limit 6 --transcripts --cap 1.00
```

Replace the placeholders. The command shows an itemized per-run estimate and requires a typed `RUN` in a terminal before charging. `--shares` is a paid-plan add-on. Use one or more direct reel links in place of handles for a targeted refresh. The spending cap is per run, in USD. A stopped CLI does not stop the actor. Use `sync` with the printed run ID to resume checking.

### Review input

Use **your own** source note in a private file. The `data/` folder is ignored by Git. A verified account with Apify records is required. This is a writing brief, not a dataset import.

```json
{
  "brief": {
    "viewer": "Editors",
    "idea": "The hidden pause in a screen recording",
    "payoff": "I removed the pause without losing the example.",
    "proof": "Side-by-side timeline and playback of the two cuts",
    "frame": "Show the waveform and point to the pause",
    "cta": "Try this on your own clip",
    "reference": ""
  },
  "line": "I cut the pause and kept the example."
}
```

For a specific reference, set `reference` to its Apify reel shortcode. CLI results are private working data. Review before sharing.
