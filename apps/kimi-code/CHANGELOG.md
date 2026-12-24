# Changelog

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