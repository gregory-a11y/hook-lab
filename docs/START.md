# Your first reel comparison

> **Fork note.** This fork reads Instagram through [treg](https://treg.to), not Apify. Sign in once with `treg login` (or set `TREG_TOKEN`, plus `TREG_ORG` for a personal token); Hook Lab picks that up. Where this page says Apify, read treg: runs are made and kept on this computer, and there is no Apify Console link to paste. See the README and `hooklab/treg.py`.

**You need an Apify account and Python 3.9 or newer.** Choose a current Python release for a new install. The browser app runs on your computer. It does not require Node, pip, Docker, Claude or a FounderOS subscription.

## 1. Open the app

[Download the full Hook Lab ZIP](https://github.com/brodyautomates/hook-lab/releases/latest/download/Hook-Lab.zip) and extract the whole folder. Keep the files together.

| System | Open the app | Terminal alternative inside the extracted folder |
| --- | --- | --- |
| Mac | Double-click **Start Hook Lab.command** | `python3 hooklab.py` |
| Windows | Double-click **Start Hook Lab.cmd** | `py -3 hooklab.py` or `python hooklab.py` |
| Linux | Open a terminal in the extracted folder | `python3 hooklab.py` |

On a Mac, right-click the extracted **Hook Lab** folder in Finder and choose **Services → New Terminal at Folder**. On Windows, open the extracted folder in File Explorer, click the address bar, type `powershell` and press Enter. On Linux, use the file manager’s **Open in Terminal** option.

If Python is missing, [download Python](https://www.python.org/downloads/), finish the installer and open a new terminal. On Windows include the Python launcher when offered. If a launcher is blocked, keep your security settings in place, review the source and use the terminal alternative.

The terminal prints a local address beginning with `http://127.0.0.1:`. Keep the terminal open. If your browser doesn't open, copy the complete address into it. The port can change each time.

<details>
<summary>Prefer one file or a Git checkout?</summary>

[Download the single-file app](https://github.com/brodyautomates/hook-lab/releases/latest/download/hooklab.pyz). From the folder containing the download run `python3 hooklab.pyz` or `py -3 hooklab.pyz`. This option includes the local app and CLI. Choose the full ZIP for the Claude Code skills.

Or use Git on macOS or Linux.

```sh
git clone https://github.com/brodyautomates/hook-lab.git
cd hook-lab
python3 hooklab.py
```

On Windows use `py -3 hooklab.py` for the last line. The repository includes the built interface.

</details>

## 2. Connect your own Apify account

1. [Create an Apify account or sign in](https://console.apify.com/).
2. Open [Settings → Integrations](https://console.apify.com/settings/integrations). Use an API token that can verify your account, access your Reel Scraper runs and read their datasets. Starting new runs also requires permission to run the actor.
3. Check the browser address. It should be the local address printed in your terminal. Paste the token in **Apify API token** and click **Connect Apify**.
4. Select **Open existing run** for a previous collection, or **Choose reels** to price a new one.

Do not paste a token into GitHub, a chat, a support ticket or a public website. The app holds the token in memory. If you already exported `APIFY_TOKEN` before launching, choose **Connect Apify** to use it.

![Local connection screen](https://raw.githubusercontent.com/brodyautomates/hook-lab/main/docs/assets/connect.jpg)

## 3. Choose a run

**Already use Apify?** Select **Open existing run** or the **Existing run** tab. Choose a completed [Instagram Reel Scraper](https://apify.com/apify/instagram-reel-scraper) run owned by your connected account. You can also paste the run ID or copy the full run link from Apify Console. Hook Lab reads the ID locally and verifies the run with Apify. Dataset links and shared exports will not work. Hook Lab reads up to 1,000 results. This path never launches a new actor run.

**Starting fresh?** Select **New run**.

1. Enter one public Instagram creator you can study, preferably an account with recent spoken reels. Start with six reels. You can paste multiple handles separated by commas or use direct reel links in a separate run.
2. Leave **Speech transcripts** on for the first comparison. Leave **Share counts** off. The [actor input guide](https://apify.com/apify/instagram-reel-scraper/input-schema) describes both add-ons.
3. Set your **Run cap** in USD. Select **Review estimated cost**. The preview separates the cost of the reels, speech and share counts. It assumes one started minute of audio per reel when speech is on. A long video can cost more than the estimate.
4. Review [current Apify pricing](https://apify.com/apify/instagram-reel-scraper/pricing) and the total charge cap. Change the settings or explicitly confirm **Start Apify run**. Only confirmation starts a new job. Your Apify account pays for usage.
5. When it completes, select **Explore reels**. Closing the browser does not stop a cloud run. Manage a running job in [Apify Console](https://console.apify.com/). Return through **Existing run** to read it.

One direct reel is enough for a breakdown. Blind comparison needs two distinct spoken openings with views from one creator. An account with few comparable posts may have no multiples yet. You can still use the transcript, visual analysis and writing tools.

## 4. Explore your reels

Hook Lab opens **Content Lab → Breakouts** after your first import. Click a dot to inspect the opening and the comparison behind it. With the chart focused, use an arrow key to move and Enter to open a reel. On a small screen, swipe the filter rows or open the menu at the top left for the library.

- **Views** shows recorded views. **Breakout ratio** shows how the reel performed against the same creator’s earlier median. If there are too few suitable comparisons, Hook Lab starts with Views.
- **Depth** uses the available likes and comments per view. A reel without enough engagement data stays in **Reel library**. Select **All time** if you loaded older posts.
- Choose **Your posts** below the chart to identify the profiles you manage. **Mine only** narrows the chart to those profiles and your confirmed cuts.
- **Today** shows recent results. **Radar** shows recurring words. **Creatorverse** lists the sources you imported. Use **Add source** for another handle or **Run history** for a prior run. Reviewing a price never starts a scrape.

[How these numbers work](https://github.com/brodyautomates/hook-lab/blob/main/docs/METHOD.md)

## 5. Make your first brief

1. **Reel library** — Choose A or B under **Blind comparison**, reveal the counts, then select **Study A** or **Study B**. A different subject or publish date can affect the outcome.
2. **Breakdown** — Click a story beat. Compare it with another reel by the same creator. Optional **Match my video** reads a copy you have permission to use directly in this tab. Note the first frame, promise and payoff. Click **Write from this**.
3. **Studio** (Write in the sidebar) — Enter a short topic, a spoken outcome, your viewer, a concrete source note and the first frame. Use exact figures and units from the record you can show. Draft three options or write one yourself.
4. **Review** — Choose a line, keep revisions and resolve any flagged checks. Read each editorial question and tick it only when satisfied. An unproven format stays marked as a test. Select **Save shoot brief**, then **Download shoot brief**.
5. **Ledger** (Results in the sidebar) — After publishing, use **Add source** to read your own URL via Apify. Choose **Record a cut** on the matching brief. Add optional three-second retention, leads and saves only when you have first-party evidence. New readings preserve the old ones.

**Voice** is optional. Save opening lines you wrote and phrases you avoid. This changes the order of local drafting options and the review. [Claude setup](https://github.com/brodyautomates/hook-lab/blob/main/docs/CLAUDE.md) explains the separate model paths.

## 6. Close, reopen and update

Save your brief before closing the tab. Use **Apify → Disconnect** and then press **Ctrl+C** in the terminal to stop the server. Reopen the launcher and reconnect the same Apify account on the same computer to resume. Your local database sits outside the install folder. For updates, extract the new release into a fresh folder. Keep the old folder until you verify the update.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Window disappears | Open a terminal in the extracted folder and run `python3 hooklab.py doctor`. On Windows try `py -3 hooklab.py doctor`. |
| Python is missing | Install a current [Python release](https://www.python.org/downloads/) and reopen the terminal. |
| Bundle missing | Extract the whole ZIP or download the single file. Never double-click `app.html` directly. |
| Browser lost connection | Reopen the app and use the new address it prints. Close stale tabs. |
| Certificate error | Check the system clock and Python certificate installation. The python.org macOS installer includes **Install Certificates.command**. Keep TLS verification on. |
| Apify rejects a token | Check token access, expiry and account in Console. Remove spaces. For new runs check actor permissions and plan limits. |
| No matching run | Only your account’s Instagram Reel Scraper runs work. Check that its dataset still exists. A manually uploaded export cannot substitute for an actor run. |
| No speech | Select **Review transcript cost** for the specific reel. Silent videos can still have no spoken text. |
| Blank video or no frames | Use a local H.264 MP4 you can play in your browser. Mobile browsers and unusual codecs may limit frame seeking. |
| Results are partial | Check actor status, spend cap, public visibility and dataset size. Look for the existing run before starting a second one. |
| I already paid, but closed the app | Select **Existing run** and use the ID from Apify Console. Reopening the same completed run does not duplicate readings. |

[Methodology](https://github.com/brodyautomates/hook-lab/blob/main/docs/METHOD.md) · [Privacy](https://github.com/brodyautomates/hook-lab/blob/main/docs/PRIVACY.md) · [Report a problem](https://github.com/brodyautomates/hook-lab/issues)
