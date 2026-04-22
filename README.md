# claude-spend

See where your Claude Code tokens go. One command, zero setup.

## Problem

 I've been using Claude Code every day for 3 months. I hit the usage limit almost daily, but had zero visibility into which prompts were eating my tokens. So I built claude-spend. One command, zero setup. 

## How does it look


<img width="1910" height="966" alt="Screenshot 2026-02-18 092727" src="https://github.com/user-attachments/assets/11cc7149-d4dd-4e44-a3a0-0b48e935b7bc" />

<img width="1906" height="966" alt="Screenshot 2026-02-18 093529" src="https://github.com/user-attachments/assets/537c3611-5794-41d2-864e-e368e6949812" />

<img width="1908" height="969" alt="Screenshot 2026-02-18 093647" src="https://github.com/user-attachments/assets/aaaa8ce5-2025-407d-8596-ea1965748691" />

<img width="1908" height="969" alt="Screenshot 2026-02-18 093647" src="https://github.com/user-attachments/assets/a9fde5e2-6e52-4bae-9b96-03655109aef6" />



## Install

```
npx claude-spend
```

That's it. Opens a dashboard in your browser.


## What it does

- Reads your local Claude Code session files (nothing leaves your machine)
- Shows token usage per conversation, per day, and per model
- Surfaces insights like which prompts cost the most and usage patterns

## Architecture

- `src/index.js` - CLI entrypoint (args, port handling, browser auto-open)
- `src/server.js` - Express app bootstrap and static asset serving
- `src/server/routes/data.js` - API handlers for `/api/data` and `/api/refresh`
- `src/contracts/api-schema.js` - stable API response normalization (`meta.apiVersion = "1"`)
- `src/parser.js` - session parsing orchestration
- `src/core/parser/pricing.js` - model pricing lookup + query cost math
- `src/core/parser/aggregators.js` - aggregation helpers for session/grand totals
- `src/public/index.html` + `src/public/js/app.js` - dashboard UI

### Data flow

1. CLI starts local server.
2. API reads local Claude files from `~/.claude`.
3. Parser computes sessions, breakdowns, totals, and insights.
4. API normalizes response shape.
5. Frontend fetches `/api/data` and renders charts/tables.

## Development

```bash
npm install
npm start
```

Run tests:

```bash
npm test
```


## Options

```
claude-spend --port 8080   # custom port (default: 3456)
claude-spend --no-open     # don't auto-open browser
```

## Privacy

All data stays local. claude-spend reads files from `~/.claude/` on your machine and serves a dashboard on localhost. No data is sent anywhere.

## License

MIT
