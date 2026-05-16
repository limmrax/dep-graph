# Tool Dependency Graph

A tool that maps and visualizes dependency relationships between 1,309 API tools across two Composio toolkits — **Google Super** and **GitHub**.

## What it does

- Fetches all tools from the `googlesuper` and `github` Composio toolkits
- Analyzes which tools depend on each other (e.g. you must call `List Events` before `Get Event` to obtain the `event_id`)
- Generates an interactive HTML visualization of the dependency graph with 280+ edges

## How to run

```bash
npm install
node --experimental-strip-types src/buildGraph.ts
```

Then open `graph.html` in your browser.

## Output files

- `graph.html` — Interactive dependency graph visualization
- `dependencies.json` — All dependency edges between tools
- `tools_info.json` — Structured tool data from Composio

## Tech stack

- TypeScript / Node.js
- Composio SDK
- HTML5 Canvas for visualization
