# Data and account boundaries

> **Fork note.** This fork reads Instagram through [treg](https://treg.to), not Apify. Sign in once with `treg login` (or set `TREG_TOKEN`, plus `TREG_ORG` for a personal token); Hook Lab picks that up. Where this page says Apify, read treg: runs are made and kept on this computer, and there is no Apify Console link to paste. See the README and `hooklab/treg.py`.

Hook Lab is a local, single-user application for your own computer. Use only accounts and material you are allowed to study. Keep the loopback server private. Do not expose it through a tunnel, proxy or shared host.

| Item | Where it goes |
| --- | --- |
| Apify token | Entered on the local page or inherited from `APIFY_TOKEN`. The Python process sends it in authorization headers to `api.apify.com`. It is never written to the app database. |
| Apify request | The selected public handles or reel URLs, result limit, requested add-ons and charge cap go to the official Apify actor. |
| Run data | A subset of each row is stored in a local SQLite file, including post IDs, handles, available counts, text, timing and capture date. Apify has its own run history and retention. |
| Video file | Optional matching footage is read in the browser tab for playback and frame analysis. The application does not upload it, persist a copy or send it to a model. |
| Profile rings | The Instagram profiles you select stay in the local database for the connected Apify account. This is a display preference. It grants no access to Instagram accounts or private metrics. |
| Notes, voice and briefs | Stored in that account's local database. Downloaded Markdown and JSON copies go to your browser's download folder. |
| Optional Claude use | See the [Claude guide](https://github.com/brodyautomates/hook-lab/blob/main/docs/CLAUDE.md) for the direct API payload and separate Claude Code workflow. |
| Usage analytics | No Hook Lab telemetry, advertising pixels, third-party fonts or tracking scripts. External links open the named services when you choose them. |

The server accepts a local origin, JSON requests and a session identifier. It checks the Apify user on login, periodically and before sensitive actions. Run reads require a matching Apify actor ID and owning account. A refresh is always an explicit new request. The CLI verifies Apify each time it reads a workspace. Public source code is inspectable and modifiable. The connection requirement applies to this distribution.

## Remove your information

- Save any reports you want to retain. Disconnect, then stop the terminal process. Close a terminal that holds credentials in environment variables. Revoke exposed tokens at [Apify](https://console.apify.com/settings/integrations).
- The per-account database lives in `~/.hooklab` on macOS and Linux or `%USERPROFILE%\\.hooklab` on Windows. It is ordinary SQLite with no app-level encryption. Before disconnecting you can run `python3 hooklab.py account` with your token to identify the file. Back it up before removal. With the app stopped, move the file and any adjacent journal for that account to your trash or recycle bin.
- Remove any exports you made separately. Removing local data has no effect on the original Instagram post, Apify dataset or third-party model service history.

Your profile may include creator text and private editorial notes. Inspect every export before sharing. Never include tokens, raw provider responses or a local database in a public issue.
