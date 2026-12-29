# @reactedge/listenintent

Import `Widget` from `@reactedge/listenintent` to mount the widget.
Import `WidgetComponent` from `@reactedge/listenintent/ssr` for server rendering.
Import `@reactedge/listenintent/styles.css` for styling.

Use the public contract in `public/default.json` with `integration.requires` set to
`["listenintentApi"]`. For browser use pass `bootstrap: undefined` and provide full
HTTP or HTTPS URLs in `runtime.integrations.listenintentApi`.

```json
{
  "evaluateUrl": "https://example.test/practice/review",
  "journeyUrl": "https://analytics.example.test/events/listening"
}
```

The widget posts answers to `evaluateUrl`. The JSON body contains the story, level
and answer. Query parameters carry a per-submission `evaluationId` reused on
retry and, when tracking is active, the journey's `correlationId`.
The preview needs only `contract`. Optional `contract.translations` maps French
interface strings to their translations. Exercise content and submitted answers stay French.

## Game visibility

Mount once per container. After the exercise renders, dispatch events directly
on its container without a payload and only with analytics consent. Send
`game-seen` on Play or Resume and `game-hidden` on Back. Both produce a
ReactEdge visibility activity. Send `game-exit` before hiding or removing
the game on explicit Exit, including while paused.

The widget posts ordered milestones to `journeyUrl` and
keeps the journey in memory until Exit or reload. Withhold signals on consent
rejection and reload on withdrawal. Practice still works without analytics.
