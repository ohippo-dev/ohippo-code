# Changelog

## 1.0.5 (2027-01-02)

### Features

- Added Ohippo account login, so you can now sign in.

## 1.0.4 (2026-12-26)

- Let `-p` runs finish and save when they edit files or lose their output reader.
- Fix PowerShell injection when opening URLs on Windows.
- Show read-only tool progress in the `/btw` panel.
- Open `/status`, `/usage`, and `/mcp` in a dialog on the new fullscreen renderer.
- Add Ctrl+F search on the new fullscreen renderer.
- Honor `--agent`, `--agent-file`, and `--skills-dir` in ACP mode.
- Show which subagent is asking for approval.
- Keep `$` text in skill and plugin command arguments as typed.
- Fix terminal focus recovery, delayed terminal reports, and Windows exit handling.
- Remove cache files left behind by older versions of the native CLI.
- Improve compaction so conversation history is not lost to invalid summaries.
- Fix MCP tools missing from long lists or being retried after failed replies.
- Keep every edit when agents change the same file at once.
- Improve file search and apply `.gitignore` changes without a restart.
- Improve how shell and background processes stop, especially on Windows.
- Show clearer errors for provider failures and broken config files.

## 1.0.3 (2026-12-24)

- Fix the npm package build so update checks, announcement banners, and telemetry use the Loophole AI servers.
- Load the startup announcement banner from the updates server.
- Stop sending the login token with telemetry events.
- Rename the native cache folder to `ohippo`.

## 1.0.2 (2026-12-22)

- Fix auto-update so users can update the CLI and it automatically fetches the latest version.
- Fix CLI fetching release data from the server.
- Add telemetry feature.

## 1.0.1 (2026-12-22)

- Point update, banner, and telemetry defaults to the Loophole AI servers.
- Fix native update manifest and zstd artifact publishing.
- Add working native installer scripts for Unix and Windows.
- Make the update prompt changelog link point to the updates server.

## 1.0.0 (2026-12-22)

- Initial Ohippo CLI release.