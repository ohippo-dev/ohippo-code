# Ohippo

Ohippo is an AI coding agent that runs in your terminal and in a desktop app. It reads and edits code, runs shell commands, and works with the model provider of your choice using your own API key.

## Build from source

Requires Node 24.16 or newer and pnpm 10.

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm --filter "@moonshot-ai/kimi-code" build
node apps/kimi-code/dist/main.mjs
```

## First run

Run `ohippo` in your project folder, then type `/provider` and add your API key.

## Desktop app

```bash
cd apps/desktop
pnpm dev
```

## Acknowledgements

Ohippo is built on Kimi Code by Moonshot AI, released under the MIT license. See LICENSE.
