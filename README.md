# Ohippo

Ohippo is an AI coding agent that runs in your terminal and in a desktop app. It reads and edits code, runs shell commands, and works with the model provider of your choice using your own API key.

## Build from source

Requires Node 24.16 or newer and pnpm 10.

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm --filter "ohippo" build
node apps/ohippo-code/dist/main.mjs
```

## First run

Run `ohippo` in your project folder, then type `/provider` and add your API key.

## Desktop app

```bash
cd apps/desktop
pnpm dev
```

## Privacy

Ohippo sends usage telemetry to the Ohippo telemetry server. Events include a device ID, a session ID, timestamps and details about the event. Telemetry is on by default. To turn it off, set `telemetry = false` in `~/.ohippo/config.toml`, or set the environment variable `KIMI_DISABLE_TELEMETRY=1`.

## Acknowledgements

Ohippo is built on Kimi Code by Moonshot AI, released under the MIT license. See LICENSE.
