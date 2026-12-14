# Use Claude with Hook Lab

> **Fork note.** This fork reads Instagram through [treg](https://treg.to), not Apify. Sign in once with `treg login` (or set `TREG_TOKEN`, plus `TREG_ORG` for a personal token); Hook Lab picks that up. Where this page says Apify, read treg: runs are made and kept on this computer, and there is no Apify Console link to paste. See the README and `hooklab/treg.py`.

**Apify is required on every path.** Start by loading your own Instagram Reel Scraper run. You can complete the whole editorial review using just Hook Lab and Apify.

## Choose a writing path

| Path | What you need | What leaves your computer |
| --- | --- | --- |
| Local drafts | Connected Apify workspace | Apify verification and requests. Drafts stay local. |
| Claude Code | Extracted full ZIP or clone, [Claude Code](https://code.claude.com/docs/en/quickstart), existing Claude access | Your selected research and conversation go through your Claude configuration. |
| Claude API button | An Anthropic API key and a supported model ID | Your brief, selected opening excerpts, structure and voice context go directly to Anthropic when confirmed. |

## Claude Code

Download and extract the **full** [Hook Lab ZIP](https://github.com/brodyautomates/hook-lab/releases/latest/download/Hook-Lab.zip). The smaller single-file download is for the app and CLI. The ZIP also includes both project skills.

In the extracted folder, open a terminal. Give the current shell an Apify token using a hidden prompt. Pasting a token in a chat or command line can expose it. Use the prompt instead.

**macOS, default zsh**

```zsh
read -rs 'APIFY_TOKEN?Apify token (hidden) '
echo
export APIFY_TOKEN
python3 -B hooklab.py account
claude
```

**Linux, bash**

```bash
read -rs -p 'Apify token (hidden) ' APIFY_TOKEN
echo
export APIFY_TOKEN
python3 -B hooklab.py account
claude
```

**Windows, PowerShell**

```powershell
$token = Read-Host "Apify token" -AsSecureString
$env:APIFY_TOKEN = [System.Net.NetworkCredential]::new("", $token).Password
py -3 -B hooklab.py account
claude
```

The variable is available to programs started from this terminal. Close the terminal after use. If you prefer to keep a token out of your Claude process, use the local app instead.

Start Claude Code **in this folder**. Review the project files before trusting the workspace. Project [skills](https://code.claude.com/docs/en/skills) live under `.claude/skills/`. No global skill install is needed.

```text
/write-hooks My viewers are freelance editors. I filmed a screen recording of
the same timeline before and after removing 17 pauses. The edit log lists all 17.
I want viewers to try this on one of their own recordings.
```

Or type `/study-reel` with an existing reel shortcode. A shortcode is the part of an Instagram link after `/reel/`. You can see the reel's link on the Breakdown page. The skill should first read your Apify-backed evidence. If asked to review a command, inspect it and approve only the expected read or review step. Keep keys out of all prompts.

Use **Write → Write my own** in the app to check a proposed line, add the source note, and record your editorial decisions. The skills have no publishing step.

## Optional direct API

Use this if you prefer a button in the app. You need a separate [Anthropic API account](https://platform.claude.com/) and an available [model ID](https://platform.claude.com/docs/en/about-claude/models/overview). Claude Code sign-in alone does not configure this button.

Set `ANTHROPIC_API_KEY` through a hidden prompt like the one above, substituting this variable name for `APIFY_TOKEN`. Set `ANTHROPIC_MODEL` to your model ID in the same terminal, then launch Hook Lab from there. In zsh or bash, use `export ANTHROPIC_MODEL='your-model-id'`. In PowerShell, use `$env:ANTHROPIC_MODEL = 'your-model-id'`.

After connecting Apify and opening a completed run, fill in the brief and select **Draft with Claude**. Review the disclosure before confirming. One click can send up to three [Messages API](https://platform.claude.com/docs/en/api/messages/create) requests, including correction passes for failed mechanical checks. Each request allows up to 1,350 output tokens. Anthropic costs are separate from the Apify cap. There is no background model activity.

Hook Lab sends up to five reference openings and their shortcodes, summary measurements, the first reference's notes and structure, up to eight voice examples and voice preferences, aggregate retention by opening type when available, and your brief. Correction passes include prior drafts and failed checks. Avoid confidential material. No video, Apify token or entire reel dataset is included.

Hard failures stay visible if two correction passes cannot fix them. A matching figure can still be misleading. Verify what it measured, where it came from and what the shot really proves.
