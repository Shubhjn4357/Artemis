# Use Artemis's local coder from DeepSeek Harness

Artemis exposes a local Qwen coder through an OpenAI Chat Completions API. Coding prompts go to the Artemis backend and are inferred with a complete model snapshot already in its Hugging Face cache. The bridge does not fall back to OpenAI, DeepSeek API, Hugging Face Inference Providers, or another hosted model API.

The API key authenticates access to your Artemis backend; it is not a model-provider token. Inference still consumes CPU/GPU resources on the backend host, and hosted compute providers may impose their own usage limits or fees.

## Prepare Artemis

1. Sign in to Artemis and open **Settings → API Keys**.
2. Under **Local Coder API · DeepSeek Harness**, confirm the active coder model is detected.
3. If no model is detected, download **Qwen 2.5 Coder 7B Instruct** (recommended) or **Qwen 2.5 Coder 1.5B Instruct** in **Settings → GPU Models & /data Cache**. Wait for the cache-integrity check to report a complete snapshot.
4. Generate a coder key. Artemis stores only its hash; copy the one-time secret when it is shown. Revoke it from the same card if it is exposed.
5. Copy the Base URL shown by the card. It ends in `/v1` and must be reachable from the machine running DeepSeek Harness. Use the backend's public HTTPS URL or a secured Cloudflare Tunnel URL, not the frontend site URL when the backend is hosted separately.

The Qwen 2.5 Coder 7B model has a 32K default input limit in this bridge and needs roughly 15.2 GB of cached BF16 weights. The bridge verifies the snapshot before exposing it, prefers the configured coder, and falls back to another complete coder snapshot if needed. It never downloads weights during a request.

## Configure DeepSeek Harness

In **Settings → Models → Custom model API**, enter:

- **Provider ID:** `artemis-local`
- **Base URL:** the Artemis Base URL ending in `/v1`
- **API protocol:** OpenAI Chat Completions
- **API key:** the generated Artemis coder key
- **Models:** select **Fetch available models**, then choose the listed Qwen coder

DeepSeek Harness documents this custom-provider flow and the `openai-completions` protocol in its [provider guide](https://deepseek-harness.github.io/deepseek-harness/user/guide/providers/). It can also be configured in the active profile's `cordis.patch.yml`; keep the key in the Harness environment rather than committing it to a repository:

```yaml
- id: llm-pi-ai
  config:
    providers:
      artemis-local:
        apiKeyEnv: ARTEMIS_CODER_API_KEY
        api: openai-completions
        baseURL: https://YOUR-ARTEMIS-BACKEND/v1
        models:
          - id: Qwen/Qwen2.5-Coder-7B-Instruct
```

Set `ARTEMIS_CODER_API_KEY` in the Harness launch environment (or its private environment file), then restart or reload the Harness profile. Replace the model ID with the exact ID returned by `GET /v1/models`.

## API routes

All routes require `Authorization: Bearer <coder-key>` or `x-api-key: <coder-key>`.

| Route | Purpose |
| --- | --- |
| `GET /v1/models` | Lists the complete local coder model selected by Artemis. |
| `POST /v1/chat/completions` | Accepts OpenAI Chat Completions messages, `tools`/`tool_choice`, `max_tokens`, `temperature`, and `stream`; returns standard completion JSON or SSE chunks. SSE output is emitted after local inference completes, so it is protocol compatible but does not provide live token-by-token generation yet. |

Example model discovery:

```sh
curl https://YOUR-ARTEMIS-BACKEND/v1/models \
  -H "Authorization: Bearer YOUR_ARTEMIS_CODER_KEY"
```

Example request:

```sh
curl https://YOUR-ARTEMIS-BACKEND/v1/chat/completions \
  -H "Authorization: Bearer YOUR_ARTEMIS_CODER_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"Qwen/Qwen2.5-Coder-7B-Instruct","messages":[{"role":"user","content":"Explain this repository's entry point."}],"stream":true,"max_tokens":1200}'
```

The local coder is text-only. The bridge limits output to 4096 tokens per request, one generation at a time, and the selected model's supported context. Agent tools run in DeepSeek Harness; Artemis returns tool-call records and never executes remote-agent shell commands.

If `GET /v1/models` reports that no coder is ready, finish downloading a coder snapshot in Artemis settings. If requests time out from outside the backend network, expose the backend using a reachable HTTPS URL and configure its host's request timeout for local model inference.
