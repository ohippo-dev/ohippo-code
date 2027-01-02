# Changelog

## 1.0.6 (2027-01-02)

### Features

- Added Ohippo account login, so you can now sign in.

## 1.0.5 (2026-12-29)

- The add provider page now offers Anthropic, OpenAI, OpenRouter, Google, xAI, Mistral and Groq as one-click presets.
- Remove the blinking mascot from chat replies.

## 1.0.4 (2026-12-26)

- The context usage popover now shows free space and the auto-compaction buffer.
- Show running background tasks first, with the newest tasks on top.
- Speed up SSH host and terminal connections.
- Fix just-sent messages disappearing or appearing late.
- Fix session renaming, composer auto-focus, and loading older sessions in the sidebar.
- Fix side chats closing when an idle session is reclaimed.
- Fix SSH hosts on this computer being replaced by a connected host's list.
- Fix worktree recovery, stale Git status, and hanging worktree cancellation.
- Improve update restart prompts when background sessions are running.
- Warn when folders are dropped into a remote session.
- Fix long pasted text not wrapping and mobile composer text alignment.
- Allow local HTML pages to copy to the clipboard.
- Keep Markdown responsive and large local images previewable.
- Show clearer errors for oversized prompts, provider failures, and broken config files.
- Improve compaction so conversation history is not lost to invalid summaries.
- Fix MCP tools missing from long lists or being retried after failed replies.
- Keep every edit when agents change the same file at once.
- Improve file search and apply `.gitignore` changes without a restart.
- Improve how shell and background processes stop, especially on Windows.

## 1.0.3 (2026-12-24)

- The app is now named Ohippo Desktop in the title bar.
- The interface is English only.
- Themes are now called Light and Dark.
- Fix the desktop log missing from session exports.
- Telemetry no longer sends your login token.

## 1.0.2 (2026-12-22)

- Fix auto-update so users can update the desktop app and it automatically fetches the latest version.
- Fix desktop fetching release data from the server.
- Add telemetry feature.

## 1.0.1 (2026-12-22)

- Point update and telemetry defaults to the Loophole AI servers.
- Publish desktop updater metadata for Windows, macOS, and Linux.
- Fix desktop release packaging and update feed wiring.

## 1.0.0 (2026-12-22)

- Initial Ohippo Desktop release.