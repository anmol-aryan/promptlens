# PromptLens

**Multi-LLM token analyzer and prompt optimizer.** Paste a prompt to see how many tokens it uses on Gemini, ChatGPT and Claude and what it costs on each. PromptLens also points out weak spots in the prompt and suggests a clearer version.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fanmol-aryan%2Fpromptlens&project-name=promptlens&repository-name=promptlens)

PromptLens runs without API keys. In that mode, counts come from a local tokenizer and calibrated estimates, and rewrites come from a built-in rule-based optimizer. Add any provider key to get exact counts and LLM-generated rewrites.

## Features

- **Token comparison** across Gemini, OpenAI and Claude, with input cost per 1K/1M tokens, the cost of the current prompt and the cost per 1,000 calls.
- **A label on every count** showing where it came from:

  | Provider | With API key | Without API key |
  |---|---|---|
  | OpenAI | Exact, local (`js-tiktoken`, `o200k_base`) | Exact, local |
  | Claude | Exact, `count_tokens` API | Estimated |
  | Gemini | Exact, `models.countTokens` API | Estimated |

- **Verbosity report:** filler phrases, repeated wording, overused words, long sentences and a redundancy score.
- **Prompt checks:** vague wording, no output format, no constraints, no role, no context or audience, plus checks for each task type (coding, summarization, analysis, creative writing, system prompts).
- **Prompt optimizer:** rewrites the prompt with Claude, OpenAI or Gemini, whichever key is set. If no provider works, the rule-based optimizer takes over. Results show token counts before and after, a list of improvements, **Copy** and **Re-test** buttons.
- **Error handling:** a missing key, an invalid key, a rate limit or a network failure shows a message in the UI instead of a server error.
- **Sample prompts** you can load with one click.

## Tech stack

- [Next.js 16](https://nextjs.org/) (App Router, route handlers) and TypeScript
- [Tailwind CSS 4](https://tailwindcss.com/)
- [`@anthropic-ai/sdk`](https://github.com/anthropics/anthropic-sdk-typescript), [`openai`](https://github.com/openai/openai-node), [`@google/genai`](https://github.com/googleapis/js-genai)
- [`js-tiktoken`](https://github.com/dqbd/tiktoken) for local OpenAI tokenization

## Getting started

You need Node.js 20.9 or later.

```bash
git clone https://github.com/anmol-aryan/promptlens.git
cd promptlens
npm install
cp .env.example .env.local   # optional — add any keys you have
npm run dev
```

Open http://localhost:3000.

| Script | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (includes type checking) |
| `npm start` | Serve the production build |
| `npm run typecheck` | Run `tsc --noEmit` |

## Environment variables

Every variable is optional. Put them in `.env.local` (git ignores this file) and restart the dev server after you change them.

| Variable | Used for |
|---|---|
| `GEMINI_API_KEY` | Exact Gemini counts and the Gemini optimizer |
| `OPENAI_API_KEY` | The OpenAI optimizer |
| `ANTHROPIC_API_KEY` | Exact Claude counts and the Claude optimizer |
| `GEMINI_MODEL` | Model override (default `gemini-2.5-flash`) |
| `OPENAI_MODEL` | Model override (default `gpt-5-mini`) |
| `ANTHROPIC_MODEL` | Model override (default `claude-opus-5-5`) |
| `OPTIMIZER_PROVIDER` | Provider to try first: `anthropic`, `openai` or `gemini` |

Pricing is set by the `INPUT_PRICE_PER_MILLION` constants in [`src/lib/config.ts`](src/lib/config.ts). Update them when provider prices change.

## API

| Route | Method | Body | Returns |
|---|---|---|---|
| `/api/tokens` | POST | `{ prompt, model, task }` | Token counts, costs, text stats, verbosity notes |
| `/api/optimize` | POST | `{ prompt, model, task }` | Detected issues, optimized prompt, improvements, before/after counts |
| `/api/status` | GET | — | Which providers have keys configured (the keys themselves are never returned) |

`model` is `gemini`, `openai`, `anthropic` or `all`. `task` is `general`, `coding`, `summarization`, `analysis`, `creative` or `system`.

```bash
curl -s -X POST http://localhost:3000/api/tokens \
  -H 'content-type: application/json' \
  -d '{"prompt":"write a story about a robot","model":"all","task":"creative"}'
```

## Project structure

```
src/
├── app/
│   ├── page.tsx                # UI
│   └── api/                    # tokens, optimize, status route handlers
├── components/                 # form, token table, optimization panel, badges
└── lib/
    ├── analyzer.ts             # stats, verbosity, prompt checks
    ├── config.ts               # pricing, models, key detection
    ├── optimizer/              # LLM and rule-based optimizers
    └── tokenizers/             # per-provider counting and estimators
```

## Deployment

### Vercel

1. Click **Deploy with Vercel** above, or go to [vercel.com/new](https://vercel.com/new) and import `anmol-aryan/promptlens`. Vercel detects Next.js on its own, so no build settings are needed.
2. Under **Environment Variables**, add whichever of `GEMINI_API_KEY`, `OPENAI_API_KEY` and `ANTHROPIC_API_KEY` you have. Select the Production, Preview and Development environments.
3. Click **Deploy**. Later pushes to `main` redeploy automatically. If you add or change a key afterwards, redeploy from the **Deployments** tab.

Using the CLI instead:

```bash
npm i -g vercel
vercel link
vercel env add ANTHROPIC_API_KEY production   # repeat for each key
vercel --prod
```

### Other hosts

PromptLens is a standard Next.js app, so it runs anywhere Node.js 20.9+ is available. Run `npm run build && npm start` and set the environment variables on that host.

## Troubleshooting

- **Counts still say "Estimated" after I added a key.** Make sure the key is in `.env.local` at the project root, or set in your host's environment variables, and restart or redeploy. The warning under each count shows the provider's error.
- **401, 403 or "Invalid API key".** Create a new key, and check that it has no quotes or trailing spaces.
- **404 model not found.** Your account may not have access to the default model. Set `*_MODEL` to a model you can use.
- **429.** You hit a rate limit or ran out of quota. The app falls back automatically.
- **Claude counts are higher than OpenAI counts.** That's expected: Claude's tokenizer produces more tokens for the same text, and `count_tokens` adds a few tokens for the message wrapper.

## License

[MIT](LICENSE)
