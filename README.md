<p align="center"><a href="https://brodyautomates.github.io/hook-lab/"><img src="docs/assets/cover.jpg" alt="FounderOS Hook Lab. Study real reels. Write a better first line. By Brody Glanville." width="100%"></a></p>

# Hook Lab

**Which reels beat a creator’s usual views?** Look for the outliers in Breakouts. Pick a dot to see what the creator said, where the story changed and how the reel compared with earlier posts. Turn that research into an opening you can back up on camera.

[**Download Hook Lab ↓**](https://github.com/brodyautomates/hook-lab/releases/latest/download/Hook-Lab.zip) &nbsp; · &nbsp; [Watch the walkthrough](https://brodyautomates.github.io/hook-lab/#watch) &nbsp; · &nbsp; [Installation guide](docs/START.md)

> **This fork reads Instagram through [treg](https://treg.to) instead of Apify.** treg holds the provider keys and bills each call to your team's prepaid balance: about $0.002 per page of 12 reels and $0.002 per transcript (Apify: $0.0026 per reel and $0.048 per transcript). Share counts come free with each reel.

Free, open-source software for Mac, Windows and Linux. **Requires Python 3.9+ and a [treg](https://treg.to) account.** treg usage costs money. The app previews the price and asks you to confirm a cap for each new run. Claude is optional.

<a href="https://brodyautomates.github.io/hook-lab/"><picture><source media="(max-width: 590px)" srcset="docs/assets/field-mobile.jpg"><img src="docs/assets/field.jpg" width="100%" alt="The green FounderOS Content Lab. Breakouts maps each reel’s relative views against its engagement per view."></picture></a>

*Screenshots and the walkthrough use fictional reels. Your workspace starts with your own treg run.* [Preview Breakouts, Today and Radar](https://brodyautomates.github.io/hook-lab/)

<p align="center"><img src="docs/assets/quick-start.jpg" width="100%" alt="01. Start with treg"></p>

1. [Download the ZIP](https://github.com/brodyautomates/hook-lab/releases/latest/download/Hook-Lab.zip) and extract the whole folder. Install [Python](https://www.python.org/downloads/) if you need it.
2. Open **Start Hook Lab.command** on Mac or **Start Hook Lab.cmd** on Windows. On Linux run `python3 hooklab.py` in the extracted folder. Keep the terminal open.
3. Sign in once with the treg CLI (`treg login`): Hook Lab finds that sign-in on its own. You can also set `TREG_TOKEN` (and `TREG_ORG` for a personal token) or paste a token into the local app at **127.0.0.1**. Never paste it into GitHub or chat.
4. Select **Choose reels** and try one public handle, six reels and speech transcripts. Review the cost before starting. A run works inside Hook Lab, so keep the terminal open until it finishes. **Open existing run** reopens a run made on this computer.

No Node, pip, database setup or separate model key is needed to get started. The full ZIP includes two Claude Code skills. For the smallest download, grab [hooklab.pyz](https://github.com/brodyautomates/hook-lab/releases/latest/download/hooklab.pyz) and run `python3 hooklab.pyz` or `py -3 hooklab.pyz`.

<details>
<summary>Clone and run from a terminal</summary>

```sh
git clone https://github.com/brodyautomates/hook-lab.git
cd hook-lab
python3 hooklab.py
```

On Windows use `py -3 hooklab.py` for the last command. The interface is already built. Run `python3 hooklab.py doctor` to check the installation.

</details>

[First run and troubleshooting](docs/START.md) · [Privacy and local storage](docs/PRIVACY.md) · [treg](https://treg.to)

<p align="center"><img src="docs/assets/research.jpg" width="100%" alt="02. Find the opening"></p>

### Read the field

- **Breakouts** plots one dot per eligible reel. Look to the right for a high view multiple and up for more engagement per view. Filter by creator, opening format, quadrant or time. With a small library, start with raw views.
- **Your posts** puts rings around profiles you manage. **Today** compares the last 30 days with the 30 before and counts recent posts that hit 3× their baseline.
- **Radar** shows recurring words in spoken openings across 12 weeks. Select a word to see the reels that used it. **Creatorverse** lets you choose which profiles to refresh and review the price first.

<details>
<summary>See the Today and Radar views</summary>

![Recent view multiples and breakout counts for the selected profiles](docs/assets/today.jpg)

![Topic tide shows which words keep appearing in spoken openings](docs/assets/radar.jpg)

</details>

### Which opening got more views?

![Hook Lab's reel library, including a blind comparison of two spoken opening lines](docs/assets/workspace.jpg)

- **Reel library** keeps the counts hidden while you choose between spoken hooks from one creator. Explore the strongest and weakest examples or bookmark a reel.
- **Breakdown** shows exactly which earlier posts contributed to the median. See when each number was measured and which comparisons have too little evidence.
- **Story beats** aligns the transcript with an estimated timeline. Match your own copy of the video to inspect frames and possible cuts locally. Compare the opening, turn and payoff against a second reel.

A post with 36,000 views against a median of 12,000 reached **3.00×** its baseline. That result alone cannot tell you why people watched. [Inspect the calculation and its limits](docs/METHOD.md).

<details>
<summary>See the transcript and comparison view</summary>

![The selected post with estimated story beats and the earlier reels behind the baseline](docs/assets/breakdown.jpg)

</details>

<p align="center"><img src="docs/assets/write.jpg" width="100%" alt="03. Write, review, film"></p>

### Catch a line that sounds right and still gets the facts wrong

> My best reel got 10,000 saves.

This invented example passed every wording check. The proof check stopped it because the number had no source. [Read the 24-line test and reproduce it](docs/CASE-STUDY.md).

**Studio** (Write in the sidebar) gives you three editable starting points. Add your viewer, the outcome, the opening shot and the evidence you can show. Review [14 questions](.claude/skills/write-hooks/gate.md), keep revisions and export a Markdown shoot brief. A claim that matches a number still needs a human to verify the context.

![Writing and reviewing a hook against the research and the creator's evidence](docs/assets/writing.jpg)

**Voice** uses your own opening lines to measure typical length, identify recurring starts and apply your avoid list. **Ledger** (Results in the sidebar) connects a published cut to its saved draft. Record first-party retention, leads and saves separately. After three distinct posts of a given opening type have retention readings, your personal playbook shows the median. The **Playbook** tab also shows which spoken formats have enough examples to compare.

**Use Claude if you want deeper rewrites.** In this fork, **Draft with Claude** runs through Claude Code on your computer (`claude`, signed in with `claude auth login`), so it uses your Claude plan and needs no API key. Set `HOOKLAB_CLAUDE_MODEL` to change the model (default `sonnet`), or `HOOKLAB_CLAUDE_CODE=off` to turn it off. An API key, if set, still takes priority. In Claude Code, try `/study-reel` and `/write-hooks` from the full project directory. The app also supports an optional direct Claude API connection. [Configure Claude](docs/CLAUDE.md).

<p align="center"><img src="docs/assets/build.jpg" width="100%" alt="04. Inside the repo"></p>

| If you want to… | Start here |
| --- | --- |
| Open an existing run or troubleshoot setup | [Getting started](docs/START.md) |
| Understand an opening score | [Methodology](docs/METHOD.md) · [Research code](hooklab/research.py) |
| Use the app from your terminal | [CLI reference](docs/CLI.md) |
| Inspect the proof and originality checks | [Writing engine](hooklab/writing.py) · [Test cases](tests/test_quality.py) |
| See what leaves your computer | [Privacy](docs/PRIVACY.md) · [treg client](hooklab/treg.py) |
| Build, test or contribute | [Development guide](CONTRIBUTING.md) |

The Python service binds to loopback, stores observations in an account-specific SQLite file and serves the bundled React interface. Each new scrape requires a fresh confirmation. Past observations survive a refresh. Runs are recorded in `~/.hooklab/treg-runs/`. The data does not include watch time or retention.

**treg sources** (see [hooklab/treg.py](hooklab/treg.py)): a creator's reels come from `anyapi.instagram.user.reels`, a direct reel link from `scrapecreators.x.v1-instagram-post`, transcripts from `anyapi.instagram.media_transcript` with `scrapecreators.x.v2-instagram-media-transcript` as backup. Pinned reels are detected and skipped. The run stops before a call would pass its cap.

Built by [Brody Glanville](https://github.com/brodyautomates). [MIT](LICENSE) · [Notices](NOTICE.md) · [Security](SECURITY.md)

<a href="https://founderos.sh/"><img src="docs/assets/founderos.jpg" alt="Explore FounderOS" width="100%"></a>
