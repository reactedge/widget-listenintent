# Écoute active

Read a short story in French and identify what is difficult for the speaker.
Switch levels to practise a different listening skill on the same story.

| Level | Task |
| --- | --- |
| Débutant | Choose the main difficulty from three descriptions. |
| Intermédiaire | Describe the difficulty in your own words. |
| Avancé | Explore the difficulty without prescribing a solution. |

For example, if a speaker cannot plan childcare because shifts change at short
notice, try « Comment ces changements affectent-ils votre vie de famille ? »
An instruction such as « Demandez un planning fixe » jumps to advice.

## Game visibility

With analytics consent, dispatch a `game-seen` or `game-hidden` event on the mounted `<listenintent-widget>`
element when the host reveals or hides it. Each notification produces one
`reactedge:activity` event on `window` with `detail.phase` set to `visibility`
and `detail.message` set to the notification name.

Mount the widget once per element. Hiding the game keeps it mounted.
If the host mounts again on the same element, only the latest mount records
visibility events.

The first `game-seen` starts an in-memory journey. Back sends `game-hidden`
and Resume sends `game-seen`. For explicit Exit, dispatch `game-exit` before
hiding or removing the widget, even if it is already paused. The next Play
or page reload starts a fresh journey. All three signals need no payload.

The host gates these signals on analytics consent. Withhold them on rejection
and reload the page on withdrawal. The widget posts milestones to
`journeyUrl` with `correlationId`, `sequence` and `event`.
Analytics failures do not block answer evaluation.

## Run locally

Check out this widget at `widgets/listenintent` inside a ReactEdge platform
checkout with its dependencies installed. The build loads shared presets from
`../../packages/widget-build`.

Start the ListenIntent API on
`http://localhost:8035`. Set `OPENAI_API_KEY` only in the engine’s environment.
Allow the Vite origin (normally `http://localhost:5173`) in the engine’s CORS
configuration.

From the platform root, start the widget in another terminal.

```sh
cd widgets/listenintent
npm ci --workspaces=false
npm run dev
```

Open the URL Vite prints. If the port changes, update the allowed origin in
the engine.

## Configure the API

Supply both full HTTP or HTTPS endpoint URLs in the host runtime. Paths and
origins can differ. Keep credentials, query strings and fragments out of these
URLs. Keep the OpenAI key on the server.

For local development, `public/reactedge-runtime.json` contains the following
settings.

```json
{
  "integrations": {
    "listenintentApi": {
      "evaluateUrl": "http://localhost:8035/v1/listenintent/evaluate",
      "journeyUrl": "http://localhost:8035/v1/listenintent/journey"
    }
  }
}
```

Existing hosts that supply only `baseUrl` retain the default routes shown above.
Submitting posts the displayed story, level and answer to `evaluateUrl`.
Query parameters include a new `evaluationId`
per submission, reused on retry, and the active journey's `correlationId` when
available. An accepted answer leaves the journey open for further practice.
The API sends the exercise to OpenAI. Use fictional
examples and keep personal information out of answers. The SSR and npm previews need only the public contract.

## Verify

From the platform root run `mise run widget-test -- listenintent` for Chromium.
The browser suite intercepts journey and evaluation requests and needs no API key.
From the widget directory run `TSX_TSCONFIG_PATH=tsconfig.app.json node --import tsx --test tests/*.test.ts`
for configuration and preview tests.
