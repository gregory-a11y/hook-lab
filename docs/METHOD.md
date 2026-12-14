# How Hook Lab measures reels

> **Fork note.** This fork reads Instagram through [treg](https://treg.to), not Apify. Sign in once with `treg login` (or set `TREG_TOKEN`, plus `TREG_ORG` for a personal token); Hook Lab picks that up. Where this page says Apify, read treg: runs are made and kept on this computer, and there is no Apify Console link to paste. See the README and `hooklab/treg.py`.

A post can have excellent distribution and an ordinary opening. Hook Lab calls the measured outcome **views**. A view count cannot establish what kept someone watching or whether a hook caused the result.

## From an Apify run to a reel

The local server verifies the connected user with the [Apify API](https://docs.apify.com/api/v2), reads the run record and checks both the owner and the actor ID. The allowed actor is [apify/instagram-reel-scraper](https://apify.com/apify/instagram-reel-scraper). The run must succeed before any dataset rows enter the library. It reads up to 1,000 items in pages of 100. Rows with errors, no valid shortcode or no owner are skipped. Each observation is keyed by shortcode and run ID.

For counts the parser tries `videoPlayCount`, `playCount` and `videoViewCount` in that order. Providers can differ in how plays and views are counted. Zero is a measurement. A missing or negative count is unknown. The app uses the latest reading for its headline counts and retains earlier observations. A transcript can survive a later run that did not buy the transcript add-on.

A capture is dated by the run’s **completion** time. Imported runs keep their original timestamps. Starting a new run is always a manual choice. Historical counts cannot be reconstructed from a recent observation.

## A worked example

A creator posts a 40-second reel. Its first available reading in the seven-day window is 36,000 views. Three earlier reels from that creator ran for 31, 42 and 54 seconds. At comparable ages their views were 8,000, 12,000 and 96,000.

```text
Median of earlier views     12,000
Reel views                  36,000
Relative views              36,000 / 12,000 = 3.00×
```

These numbers illustrate the formula. Open **Breakdown → Inspect the comparisons** to see the actual denominator and individual posts. The dashboard may show a newer total above an older comparison. The calculation lists the reading it used.

### Comparison rules

1. Group observations by shortcode. Exclude known paid partnerships, pinned reels, invalid publish dates and missing view counts from baselines. Unknown sponsorship can still affect results.
2. Prefer the earliest reading between 144 and 192 hours after publication. Next try the latest observation's eligible band, then an available 18–30 hour observation. Repeated later readings never replace the first fixed-window reading. Importing additional older evidence can change a comparison.
3. Compare with earlier posts by that same creator in the same age band. In a fixed window, a peer’s observation must already exist by the measurement time. A post never contributes to its own baseline.
4. Prefer the same duration band. Short means under 30 seconds, medium means 30 to under 60 seconds, and long means at least 60 seconds. Use up to 20 recent eligible peers. Three are required. When insufficient, try mixed durations and label the result as context.
5. Divide the selected reading by the median. Leave the reel unrated if the median is zero or if there are too few peers. The other age bands are 72 to under 144 hours, over 192 hours to under 31 days, 31 to under 91 days and 91 days or older. Broad bands are descriptive only.

A **fixed-age** comparison has matched duration and either a 24-hour or seven-day observation window. All broader comparisons are marked as context. Readings younger than three days are otherwise excluded. To collect stronger evidence, open a new, confirmed run for the same public link around day one and day seven. Simply reopening the old run cannot provide new counts.

The research profile lists up to five reels at or above 1.5× and up to three below 0.75× per creator. These thresholds help with navigation. They are not statistical significance tests or forecasts.

## Reading the Content Lab

**The Field.** Each dot represents one reel with positive views and at least one known engagement counter. Known paid partnerships and pinned posts are excluded. Breakout ratio uses the reading selected by the comparison rules above. Views uses the latest reading, even if no baseline exists. With fewer than two eligible ratio dots, the chart starts in Views. A larger dot means more views. The axes use logarithmic spacing so an unusually large post leaves room for the others.

Depth is the sum of available likes and comments divided by views at that same reading. If either counter is missing, depth can be understated. A genuine zero is retained. Depth does not measure watch time.

The lines are medians across all eligible dots on the selected axes. Selecting a creator, opening format, period or quadrant keeps these references fixed. A value equal to the median counts on the higher side.

| Quadrant | Across | Depth |
| --- | --- | --- |
| Ideal | Higher | Higher |
| Loyal | Lower | Higher |
| Clickbait | Higher | Lower |
| Dud | Lower | Lower |

These labels describe positions within this library. They cannot establish intent or audience loyalty. **Dual-High** requires at least 3× the creator baseline and at least 3× the median view count of three or more rated posts by other creators in the same age window and duration band. This second comparison uses one reading per eligible post. It can include later posts and creators with more reels have more weight. It is a description of this collection, not an industry benchmark.

**Your posts** marks the profiles you selected and any specific cuts you confirmed in Ledger. The date filters use publication times and count backwards from the latest recorded capture. **Today** compares median multiples for two consecutive 30-day periods, using your rated posts when available. The second card counts rated reels at 3× or higher in the most recent seven days versus the seven before. A dash means no suitable readings. No background run occurs.

**Radar** uses spoken openings from the past 12 weeks, excluding pinned and sponsored posts. It groups repeated words of four or more characters, skips common words and displays up to seven terms found in at least two reels. A term counts once per reel in its publication week, doubled for a reel at 3× or more. The counts beside words are distinct reels. These are patterns in your own selection of profiles.

## What counts as an opening

Hook Lab takes the first sentence of an available transcript and stops at 26 whitespace-separated words. Where speech is absent it may display the post caption, labeled separately. Caption-only entries are excluded from spoken research, including blind comparisons.

Opening labels use the first matching feature in this order. A question mark wins, then warning terms, digits, direct address, first-person pronouns, then a statement. These are simple English-language heuristics. A post can contain other relevant features.

**Blind comparison** pairs different spoken openings from one account, preferring similar duration and age when available. The reveal uses latest recorded views. **Patterns to test** requires at least three rated spoken reels in a category and three in the comparison group from the same creator with the same comparison label. The two numbers are medians of relative views. Groups can overlap across analyses. Do not infer causation.

## Reading the video

- The timing of a transcript cue is estimated from its share of the word count and the available duration. It cannot identify exact spoken timestamps. Speech rate is words divided by full reel duration, including silence.
- Story labels are suggestions from phrasing. The first sentence is the opening. Later sentences are checked for action language, contrast or questions, outcome terms and process steps. A phrase like “I found” can suggest a payoff without delivering one.
- **Match my video** accepts optional corresponding footage only after a real Apify record is open. A browser canvas compares sampled frames locally. The interval is the larger of 0.25 seconds or duration divided by 320. Changes in average sampled RGB channels above 16% are marked for review. A pan, flash or exposure change can register. Fast edits can fall between samples. Review before using a timestamp.
- **Structure to borrow** stores private notes for this reel. Describe the promise and proof in your own words. The optional Claude API can use notes to adapt a structure. Do not reuse a creator’s distinctive language.

## Writing and evaluation

The local writer transforms the topic and user-supplied spoken outcome into three editable starting points. It orders them with the user's voice profile and the chosen reference. The optional Claude API can generate alternatives and make two revision passes. [Claude Code](https://github.com/brodyautomates/hook-lab/blob/main/docs/CLAUDE.md) also supports the project skills.

The [14 questions](https://github.com/brodyautomates/hook-lab/blob/main/.claude/skills/write-hooks/gate.md) combine script checks and editorial judgment. Missing figures, conflicting measurement words, near copies and some writing issues block saving. The number checker looks for exact numeric tokens and selected English number words in the proof note. It does not authenticate the note or establish that a number refers to the same event. Lexical similarity combines sequence matching and overlapping word pairs. At 0.8 or higher a copy is flagged. Synonyms, translations and paraphrases can evade a lexical test. See the [reproducible review exercise](https://github.com/brodyautomates/hook-lab/blob/main/docs/CASE-STUDY.md).

An opening gets a matched reference only when the selected example is spoken, measured in a fixed window, belongs to the same labeled form and reached at least 1.5×. Even then the creator must verify the reasoning. Other ideas remain labeled as tests.

## Blind comparison

Two different spoken openings from one creator go head to head. Caption fallbacks, paid partnerships, pinned posts and posts without a view count stay out of this exercise. Repeated wording is grouped even when punctuation or capitalization differs. The most recent post with that wording represents it. The first round starts with a highly viewed example. Hook Lab favors a similar age and duration, then a visible difference in views. It shuffles the side of the leading example. The choice reveals raw views and the age bands. Topic, delivery and audience can also explain the difference.

## Following a published cut

A saved brief records its wording, source observation, earlier drafts, editorial review and proof note. An outcome links the draft to a published Apify reel. Enter three-second retention, saves and qualified leads only from the owner's own records. These fields are optional and never included in scraped data. Record comparable reading dates and mention changes to your test in notes.

The personal playbook reports median retention by opening form once at least three distinct published posts have a value. The most recently entered known retention for a post wins. Differences in exposure, audience, topic, age and posting time can still explain the gap. The next practical test is to hold the body, target audience and offer steady while changing one element of the opening.
