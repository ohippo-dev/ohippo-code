<p align="center">
  <img src="apps/desktop/build/icon.png" width="96" alt="Ohippo logo">
</p>

<h1 align="center">Ohippo</h1>

<p align="center">The open source AI coding agent for your terminal and desktop.</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-24.16%2B-brightgreen?style=flat-square" alt="Node.js 24.16+">
  <img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT license">
</p>

<p align="center">
  <a href="#get-started"><b>Get started</b></a> ·
  <a href="docs/en"><b>Docs</b></a> ·
  <a href="#works-with-your-model"><b>Models</b></a> ·
  <a href="CONTRIBUTING.md"><b>Contributing</b></a>
</p>

Ohippo understands your codebase, edits files, runs shell commands and works through multi-step programming tasks from plain-language instructions. You bring the API key and choose the model.

## Get started

You need Node 24.16 or newer and pnpm 10.

1. Build Ohippo:

   ```bash
   git clone https://github.com/ohippo-dev/ohippo-code.git
   cd ohippo-code
   pnpm install --frozen-lockfile --ignore-scripts
   pnpm --filter "ohippo" build
   ```

2. Start it:

   ```bash
   node apps/ohippo-code/dist/main.mjs
   ```

3. Type `/provider`, add your API key, and ask your first question.

## Choose how you work

<!-- BOX START -->
<div align="center">
<table>
<tr>
<td align="center" width="50%">

### Terminal

Chat with Ohippo in your terminal,
or run a single prompt with `-p`
for scripts.

```bash
pnpm install --frozen-lockfile --ignore-scripts
pnpm --filter "ohippo" build
node apps/ohippo-code/dist/main.mjs
```

<a href="#terminal-commands">Terminal commands</a>
<br><br>

</td>
<td align="center" width="50%">

### Desktop App

Use Ohippo in its own window.
Run a full install first,
then start the app.

```bash
pnpm install --frozen-lockfile
pnpm dev:desktop
```

<a href="#development">Development commands</a>
<br><br>

</td>
</tr>
</table>
</div>
<!-- BOX END -->

## What you can ask

| Task | Example request |
| --- | --- |
| Learn a codebase | “Explain how this project is structured.” |
| Fix bugs | “This test is failing. Find the cause and fix it.” |
| Build features | “Add pagination to the users API.” |
| Write tests | “Add tests for the edge cases in this parser.” |
| Refactor | “Simplify this module without changing its behavior.” |
| Write docs | “Update the docs to match the current code.” |

## Edits code across your project

Ohippo reads and searches your project, makes changes across files, and runs builds and tests. Try “Find why this test fails and fix it.”

## Plan first, stay in control

Use plan mode to review an approach before changes are made. Permission modes set how much Ohippo can do without asking.

## Handles bigger tasks

Set a goal for Ohippo to keep working toward, split work across subagents, or use Git worktrees to keep lines of work separate. Scheduled tasks can repeat a prompt within a session.

## Works with your model

| Provider | Models |
| --- | --- |
| Anthropic | Claude |
| OpenAI and compatible APIs | GPT, DeepSeek, Qwen and more |
| Google Gemini and Vertex AI | Gemini |
| Amazon Bedrock | Models hosted on Bedrock |
| Moonshot | Kimi |

## Make it yours

Add MCP servers, skills, plugins, hooks and custom agents. Coming from Claude Code or Codex? Import your sessions, instructions, skills and MCP settings.

## Headless mode

Run a single prompt from a script:

```bash
node apps/ohippo-code/dist/main.mjs -p "List all TODO comments"
```

## Common commands

Type these inside Ohippo:

| Command | What it does |
| --- | --- |
| `/provider` | Add or remove model providers |
| `/model` | Switch models |
| `/init` | Analyze your codebase and create `AGENTS.md` |
| `/plan` | Turn plan mode on or off |
| `/permission` | Choose a permission mode |
| `/goal` | Start or manage a goal |
| `/sessions` | Resume an earlier session |
| `/compact` | Shorten the conversation to free up context |
| `/mcp` | Check your MCP servers |
| `/plugins` | Manage plugins |
| `/help` | Show all commands and shortcuts |

## Terminal commands

Add these after `node apps/ohippo-code/dist/main.mjs`:

| Command or option | What it does |
| --- | --- |
| `-c` | Continue your last session in this folder |
| `--plan` | Start in plan mode |
| `-m <model>` | Pick a model for this run |
| `-p "<prompt>"` | Run one prompt and print the answer |
| `web` | Run the web interface |
| `acp` | Connect an ACP editor |
| `doctor` | Check your configuration files |
| `export` | Save a session as a ZIP file |
| `--help` | See everything else |

## Development

| Command | What it does |
| --- | --- |
| `pnpm dev:cli` | Run the terminal app from source |
| `pnpm dev:desktop` | Run the desktop app from source |
| `pnpm build` | Build all packages and apps |
| `pnpm test` | Run tests |
| `pnpm typecheck` | Check types |
| `pnpm lint` | Run lint checks |

## Plugins

Plugins add new abilities to Ohippo. Type `/plugins` to manage them.

## Reporting bugs

Found a problem or have an idea? [Open a GitHub issue](https://github.com/ohippo-dev/ohippo-code/issues) with what you did, what you expected and what happened.

## Contributing

See the [Contributing Guide](CONTRIBUTING.md).

## License

[MIT](LICENSE). Ohippo is built on [Kimi Code](https://github.com/MoonshotAI/kimi-code) by Moonshot AI.
