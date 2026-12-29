import {expect, test, type Locator, type Page} from "@playwright/test";
import contract from "../public/default.json" with {type: "json"};

const evaluateUrl = "https://example.test/practice/review";
const journeyUrl = "https://analytics.example.test/events/listening";
const runtime = {integrations: {listenintentApi: {evaluateUrl, journeyUrl}}};
const endpoint = (url: URL) => url.origin + url.pathname === evaluateUrl;
const evaluation = {
    accepted: true,
    painPoints: ["Des horaires imprévisibles"],
    feedback: "Vous avez repéré le manque de visibilité."
};
const description = "Camille ne peut pas organiser ses journées.";
const question = "Comment ces changements vous affectent-ils ?";

test.beforeEach(async ({page}) => {
    await page.route("**/reactedge-runtime.json*", route => route.fulfill({
        json: runtime
    }));
    await page.route(endpoint, route => route.fulfill({json: evaluation}));
    await page.route(journeyUrl, route => route.fulfill({status: 204}));
});

async function open(page: Page) {
    await page.goto("/?reactedge_debug=eager");
    const root = page.locator("listenintent-widget");
    return {
        root,
        story: root.locator("blockquote"),
        beginner: root.getByRole("radio", {name: "Débutant"}),
        intermediate: root.getByRole("radio", {name: "Intermédiaire"}),
        advanced: root.getByRole("radio", {name: "Avancé"}),
        choices: root.getByRole("group", {name: /principale difficulté/}).getByRole("radio"),
        input: root.getByRole("textbox"),
        submit: root.getByRole("button", {name: "Analyser ma réponse"}),
        next: root.getByRole("button", {name: "Autre histoire"})
    };
}

test("Read a short first-person story in French.", async ({page}) => {
    const {root, story} = await open(page);
    await expect(root.getByRole("heading", {name: "Écoute active"})).toBeVisible();
    await expect(story).toContainText(/je |j’/i);
    const lines = (await story.innerText()).split(/\n+/).filter(Boolean);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.length).toBeLessThanOrEqual(5);
});

test("At beginner level, choose the main difficulty from three options.", async ({page}) => {
    const {beginner, choices, submit, story} = await open(page);
    await expect(beginner).toBeChecked();
    await expect(choices).toHaveCount(3);
    await expect(submit).toBeDisabled();
    const selected = choices.nth(1);
    await selected.check();
    const request = page.waitForRequest(request => endpoint(new URL(request.url())));
    await submit.click();
    const payload = (await request).postDataJSON();
    expect(payload.level).toBe("beginner");
    expect(await selected.evaluate(el => el.closest("label")?.textContent)).toContain(payload.answer);
    expect(payload.story.split("\n")).toEqual((await story.innerText()).split(/\n+/));
});

test("At intermediate level, describe the main difficulties in your own words.", async ({page}) => {
    const {intermediate, choices, input, submit} = await open(page);
    await intermediate.check();
    await expect(choices).toHaveCount(0);
    await input.fill("   ");
    await expect(submit).toBeDisabled();
    await input.fill(description);
    const request = page.waitForRequest(request => endpoint(new URL(request.url())));
    await submit.click();
    expect((await request).postDataJSON()).toMatchObject({level: "intermediate", answer: description});
});

test("At advanced level, explore a difficulty with an open question without suggesting a solution.", async ({page}) => {
    const {advanced, root, input, submit} = await open(page);
    await advanced.check();
    await expect(root).toContainText(/question ouverte/i);
    await expect(root).toContainText(/solution/i);
    await input.fill(question);
    const request = page.waitForRequest(request => endpoint(new URL(request.url())));
    await submit.click();
    expect((await request).postDataJSON()).toMatchObject({level: "advanced", answer: question});
    await expect(root).toContainText("Bien vu");
});

test("Changing level clears the answer and feedback while keeping the story.", async ({page}) => {
    const {story, intermediate, advanced, input, submit, root} = await open(page);
    await intermediate.check();
    const original = await story.innerText();
    await input.fill(description);
    await submit.click();
    await expect(root).toContainText(evaluation.feedback);
    await advanced.check();
    await expect(input).toHaveValue("");
    await expect(root).not.toContainText(evaluation.feedback);
    expect(await story.innerText()).toBe(original);
});

test("Switch stories to start a fresh exercise at the same level.", async ({page}) => {
    const {story, advanced, input, next} = await open(page);
    await advanced.check();
    const first = await story.innerText();
    await input.fill(question);
    await next.click();
    await expect(advanced).toBeChecked();
    await expect(input).toHaveValue("");
    expect(await story.innerText()).not.toBe(first);
});

test("See a pending state while the service evaluates the story and answer together.", async ({page}) => {
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    await page.route(endpoint, async route => {
        await pending;
        await route.fulfill({json: evaluation});
    });
    const {choices, submit, root} = await open(page);
    await choices.first().check();
    await submit.click();
    try {
        await expect(root.getByRole("button", {name: /Analyse en cours/})).toBeDisabled();
    } finally {
        finish();
    }
    await expect(root).toContainText(evaluation.feedback);
});

test("Review the difficulties and feedback returned by the service and revise the answer.", async ({page}) => {
    await page.route(endpoint, route => route.fulfill({
        json: {...evaluation, accepted: false, feedback: "Explorez ce qui lui pèse."}
    }), {times: 1});
    const {advanced, input, submit, root} = await open(page);
    await advanced.check();
    await input.fill("Demandez un planning fixe.");
    await submit.click();
    await expect(root).toContainText("À approfondir");
    await expect(root).toContainText("Explorez ce qui lui pèse.");
    await expect(root).toContainText(evaluation.painPoints[0]!);
    await input.fill(question);
    await submit.click();
    await expect(root).toContainText(evaluation.feedback);
});

test("Retry a failed evaluation without losing the answer.", async ({page}) => {
    const failures = [
        {name: "Service unavailable", response: {status: 503}},
        {name: "Invalid evaluation", response: {json: {...evaluation, accepted: "yes"}}}
    ];
    for (const {name, response} of failures) {
        await test.step(name, async () => {
            await page.route(endpoint, route => route.fulfill(response), {times: 1});
            const {intermediate, input, submit, root} = await open(page);
            await intermediate.check();
            await input.fill(description);
            await submit.click();
            await expect(root.getByRole("alert")).toBeVisible();
            await expect(input).toHaveValue(description);
            await root.getByRole("button", {name: "Réessayer"}).click();
            await expect(root).toContainText(evaluation.feedback);
        });
    }
});

test("See an error if required runtime configuration is missing.", async ({page}) => {
    await page.route("**/reactedge-runtime.json*", route => route.fulfill({json: {integrations: {}}}));
    const requests: string[] = [];
    page.on("request", req => { if (req.method() === "POST") requests.push(req.url()); });
    const {root, submit} = await open(page);
    await expect(root.getByRole("alert")).toBeVisible();
    await expect(submit).toHaveCount(0);
    expect(requests).toEqual([]);
});

test("Use the exercise with a keyboard and on narrow screens.", async ({page}) => {
    await page.setViewportSize({width: 320, height: 720});
    const {beginner, intermediate, input, submit, root} = await open(page);
    await beginner.press("ArrowRight");
    await expect(intermediate).toBeChecked();
    await input.pressSequentially(description);
    await submit.press("Enter");
    await expect(root).toContainText(evaluation.feedback);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("Read translated interface labels with French fallback.", async ({page}) => {
    const translations = {"Analyser ma réponse": "Review my answer", "Bien vu !": "Well spotted!"};
    await page.route("**/default.json*", route => route.fulfill({json: {...contract, translations}}));
    const {root, intermediate, input} = await open(page);
    await intermediate.check();
    await input.fill(description);
    const request = page.waitForRequest(request => endpoint(new URL(request.url())));
    await root.getByRole("button", {name: "Review my answer"}).click();
    await expect(root).toContainText("Well spotted!");
    expect((await request).postDataJSON()).toMatchObject({level: "intermediate", answer: description});
});

type VisibilitySignal = "game-seen" | "game-hidden";
type Entry = "runtime" | "package";

interface RuntimeApi {
    mount(host: HTMLElement, config: unknown, bootstrap: undefined, runtime: unknown): void;
}

async function renderHost(host: Locator, entry: Entry, title: string) {
    await host.evaluate(async (container, options) => {
        if (!(container instanceof HTMLElement)) throw new Error("Missing host");
        const {entry, title, contract, runtime} = options;
        const config = {...contract, data: {title}};
        if (entry === "package") {
            const path = "/api/package.ts";
            const api = await import(path);
            api.Widget({container, contract: config, bootstrap: undefined, runtime});
        } else {
            const api = (window as typeof window & {ReactEdge_listenintent: RuntimeApi}).ReactEdge_listenintent;
            api.mount(container, config, undefined, runtime);
        }
    }, {entry, title, contract, runtime});
    await expect(host.getByRole("heading", {name: title, exact: true})).toBeVisible();
}

async function checkActivity(root: Locator, signal: VisibilitySignal, instance: string) {
    const activities = await root.evaluate((host, type) => {
        const records: unknown[] = [];
        const record = (event: Event) => records.push((event as CustomEvent<unknown>).detail);
        window.addEventListener("reactedge:activity", record);
        host.querySelector("blockquote")?.dispatchEvent(new CustomEvent(type, {bubbles: true}));
        const descendantCount = records.length;
        host.dispatchEvent(new CustomEvent(type));
        window.removeEventListener("reactedge:activity", record);
        return {descendantCount, records};
    }, signal);
    expect(activities.descendantCount).toBe(0);
    expect(activities.records).toEqual([expect.objectContaining({
        widget: "listenintent", instance, phase: "visibility", message: signal
    })]);
}

async function expectVisibilityActivity(page: Page, signal: VisibilitySignal) {
    const {root, story} = await open(page);
    await expect(story).toBeVisible();
    const primaryInstance = await root.getAttribute("data-instance") ?? "listenintent";
    await checkActivity(root, signal, primaryInstance);
    const {project, config} = test.info();
    if (project.name !== "local" && !config.configFile?.endsWith("playwright.dev.config.ts")) return;

    for (const entry of ["runtime", "package"] as const) {
        await test.step(`Verify ${entry} mount and update`, async () => {
            await page.evaluate(instance => {
                const host = document.createElement("section");
                host.dataset.instance = instance;
                document.body.append(host);
            }, entry);
            const other = page.locator(`[data-instance="${entry}"]`);
            await renderHost(other, entry, "Première écoute");
            await checkActivity(other, signal, entry);
            await renderHost(other, entry, "Deuxième écoute");
            await checkActivity(other, signal, entry);
            await checkActivity(root, signal, primaryInstance);
        });
    }

    await test.step("Hydrate the npm preview without replacing the heading", async () => {
        await page.goto(`/tests/activity-lifecycle.html?signal=${signal}`);
        await expect(page.locator("body")).toHaveAttribute("data-heading-preserved", "true");
        await checkActivity(page.locator('[data-instance="hydrated"]'), signal, "hydrated");
    });

    await test.step("Keep one listener for the newest widget root until it unmounts", async () => {
        const counts = JSON.parse(await page.locator("#counts").innerText());
        expect(counts).toEqual({mounted: 1, replaced: 1, olderUnmounted: 1, bothUnmounted: 0});
    });
}

test("Record an activity when the host notifies the widget that the game has been revealed.", async ({page}) => {
    await test.step("records activity when game-seen is received", () => expectVisibilityActivity(page, "game-seen"));
});

test("Record an activity when the host notifies the widget that the game has been hidden.", async ({page}) => {
    await test.step("records activity when game-hidden is received", () => expectVisibilityActivity(page, "game-hidden"));
});

type Game = Awaited<ReturnType<typeof open>>;
type Milestone = {event: string; sequence: number; correlationId: string};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function observeGame(page: Page) {
    const milestones: Milestone[] = [];
    const submissions: URLSearchParams[] = [];
    page.on("request", request => {
        if (request.method() !== "POST") return;
        const url = new URL(request.url());
        if (url.href === journeyUrl) milestones.push(request.postDataJSON());
        if (endpoint(url)) submissions.push(url.searchParams);
    });
    const game = await open(page);
    await expect(game.story).toBeVisible();
    return {...game, milestones, submissions};
}

// The host only dispatches visibility signals after analytics consent.
async function signal(game: Game, name: VisibilitySignal | "game-exit") {
    await game.root.evaluate((host, type) => { host.dispatchEvent(new Event(type)); }, name);
}

async function submitAnswer(game: Game) {
    await game.submit.click();
    await expect(game.root).toContainText(evaluation.feedback);
}

async function expectJourney(milestones: Milestone[], events: string[]) {
    await expect.poll(() => milestones.map(item => item.event), {timeout: 2000}).toEqual(events);
    const correlationId = milestones[0]!.correlationId;
    expect(correlationId).toMatch(uuid);
    expect(milestones).toEqual(events.map((event, index) => ({event, correlationId, sequence: index + 1})));
    return correlationId;
}

test("Report one journey reveal when the host first shows the game with analytics consent.", async ({page}) => {
    const game = await observeGame(page);
    expect(game.milestones).toEqual([]);
    await signal(game, "game-seen");
    await signal(game, "game-seen");
    await expectJourney(game.milestones, ["revealed"]);
});

test("Report the first interaction, Back and Resume in sequence within the same game journey.", async ({page}) => {
    const game = await observeGame(page);
    await signal(game, "game-seen");
    await game.choices.first().check();
    await signal(game, "game-hidden");
    await signal(game, "game-seen");
    await expect(game.choices.first()).toBeChecked();
    await game.choices.last().check();
    await expectJourney(game.milestones, ["revealed", "started", "paused", "resumed"]);
});

function expectSubmission(params: URLSearchParams) {
    const journey = params.get("correlationId");
    const attempt = params.get("evaluationId");
    expect({correlationId: journey, evaluationId: attempt}).toEqual({
        correlationId: expect.stringMatching(uuid),
        evaluationId: expect.stringMatching(uuid)
    });
    expect(attempt).not.toBe(journey);
    return {journey, attempt};
}

test("Associate each submitted answer with its game journey and a distinct evaluation ID even after an accepted answer.", async ({page}) => {
    const game = await observeGame(page);
    await signal(game, "game-seen");
    await game.choices.first().check();
    await submitAnswer(game);
    await game.choices.last().check();
    await submitAnswer(game);
    expect(game.submissions).toHaveLength(2);
    const first = expectSubmission(game.submissions[0]!);
    const second = expectSubmission(game.submissions[1]!);
    expect(second.attempt).not.toBe(first.attempt);
    expect(second.journey).toBe(first.journey);
    expect(await expectJourney(game.milestones, ["revealed", "started", "submitted", "submitted"])).toBe(first.journey);
});

test("Keep both the journey ID and the evaluation ID when retrying a failed submission.", async ({page}) => {
    await page.route(endpoint, route => route.fulfill({status: 503}), {times: 1});
    const game = await observeGame(page);
    await signal(game, "game-seen");
    await game.choices.first().check();
    await game.submit.click();
    await expect(game.root.getByRole("alert")).toBeVisible();
    await game.root.getByRole("button", {name: "Réessayer"}).click();
    await expect(game.root).toContainText(evaluation.feedback);
    expect(game.submissions).toHaveLength(2);
    const original = expectSubmission(game.submissions[0]!);
    expect(expectSubmission(game.submissions[1]!)).toEqual(original);
    expect(game.milestones[0]?.correlationId).toBe(original.journey);
});

test("Report whether the learner played or submitted an answer on explicit Exit and start a new journey on the next Play.", async ({page}) => {
    const game = await observeGame(page);
    const journeys = new Set<string>();
    await signal(game, "game-seen");
    for (const exit of ["exited_unplayed", "exited_before_submission", "exited_after_submission"]) {
        await test.step(exit, async () => {
            const events = ["revealed"];
            if (exit !== "exited_unplayed") {
                await game.choices.nth(exit === "exited_before_submission" ? 0 : 1).check();
                events.push("started");
            }
            if (exit === "exited_after_submission") {
                await submitAnswer(game);
                events.push("submitted");
            }
            await signal(game, "game-exit");
            const id = await expectJourney(game.milestones, [...events, exit]);
            journeys.add(id);
            game.milestones.length = 0;
            await signal(game, "game-seen");
            expect(journeys.has(await expectJourney(game.milestones, ["revealed"]))).toBe(false);
        });
    }
});

test("Start a fresh game journey after a page reload with analytics consent.", async ({page}) => {
    const game = await observeGame(page);
    await signal(game, "game-seen");
    const original = await expectJourney(game.milestones, ["revealed"]);
    await page.reload();
    await expect(game.story).toBeVisible();
    await signal(game, "game-seen");
    await expect.poll(() => game.milestones.filter(item => item.event === "revealed")).toHaveLength(2);
    const fresh = await expectJourney(game.milestones.slice(-1), ["revealed"]);
    expect(fresh).not.toBe(original);
});

async function playWithoutConsent(game: Awaited<ReturnType<typeof observeGame>>) {
    const count = game.milestones.length;
    await game.choices.first().check();
    await submitAnswer(game);
    expect(game.submissions).toHaveLength(1);
    expect(game.submissions[0]!.has("correlationId")).toBe(false);
    expect(game.submissions[0]!.has("journeyId")).toBe(false);
    expect(game.milestones).toHaveLength(count);
}

test("Allow answers without journey tracking when analytics consent is rejected.", async ({page}) => {
    const game = await observeGame(page);
    await playWithoutConsent(game);
    expect(game.milestones).toEqual([]);
});

test("Stop journey tracking and allow further answers when analytics consent is withdrawn.", async ({page}) => {
    const game = await observeGame(page);
    await signal(game, "game-seen");
    await expectJourney(game.milestones, ["revealed"]);
    // The host reloads on withdrawal and no longer sends game-seen.
    await page.reload();
    await expect(game.story).toBeVisible();
    await playWithoutConsent(game);
});
