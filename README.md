# Physlib Upstreaming Dashboard

[Open the Register](https://physlib-community.github.io/Physlib-Upstreaming-Dashboard/) · [Explore Roadmaps](https://physlib-community.github.io/Physlib-Upstreaming-Dashboard/roadmaps.html)

Use the dashboard to plan how to move files from PhyslibAlpha into Physlib Core. It reads [Physlib](https://github.com/leanprover-community/physlib) and leaves the source repository unchanged.

1. **Register** — Search by Lean file or declaration. Select a file to inspect its authors, time in staging, dependencies and dependants. Select a declaration for its direct references and API map.
2. **Roadmaps** — Start with all waves visible. Select a wave to highlight it, or search for a target to see its prerequisites. The physics atlas shows connections between fields.
3. **Planner** — Choose **Plan this for Upstreaming** from a file or roadmap to open the board. Use the return link to resume your previous view. Assignments, status and notes stay in the current browser on this site. They do not transfer from the old domain. GitHub export is disabled.

## Scope and semantics

- **Alpha modules**: every `PhyslibAlpha/**/*.lean` source file from a pinned Physlib checkout.
- **Candidate to assess**: no detected `sorry`/`admit`, no Alpha imports and no same-path Core file. This is a **heuristic**, not a proof of readiness.
- **Alpha imports**: source-level imports under `PhyslibAlpha.*`, possibly requiring work to migrate.
- **Proof placeholder**: textual `sorry`/`admit` token outside comments/strings (heuristic, not a compiled proof check).
- **Core path overlap**: `Physlib/<relative path>.lean` already exists. Does not imply equivalent mathematics.
- **PR matches**: open Physlib pull requests that modify the Alpha file path or its mapped Core path. Other open Physlib PRs are shown separately.
- **City imports**: optional when its graph revision exactly matches the Physlib checkout; mismatches are reported and not combined.

The dashboard is advisory only and is not an official promotion, provenance, or review-certification system. Frontier is deliberately out of scope for v0.1; the architecture permits another source later without imposing dependencies.

## Run locally

Use Node.js 20+, Python 3, Git and a full [Physlib](https://github.com/leanprover-community/physlib) clone with its Lean toolchain available through Elan. Run these commands from the dashboard repository with an absolute path to Physlib.

```bash
export PHYSLIB_DIR=/path/to/physlib
npm test
(cd "$PHYSLIB_DIR" && lake build -KCI Physlib PhyslibAlpha)
npm run build
node scripts/build-register.mjs
npm run serve
```

Open http://localhost:4173/ after generation. The snapshot alone is insufficient for the Register. The second build step generates the file index, declaration details, roadmaps and planner data.

The scanner builds an offline snapshot without a token, but reports PR information as **unavailable** (rather than saying no PRs). To include actual PR data, run `GITHUB_TOKEN=... node scripts/fetch-prs.mjs prs.json` and then `PRS_JSON=prs.json PHYSLIB_DIR=/path/to/physlib npm run build`. To use an existing Physlib City snapshot, pass `CITY_GRAPH_JSON=/path/to/graph.json` too. The City snapshot must match the exact Git SHA. The scheduled workflow does not fetch City data.

## Automated build and deployment

`.github/workflows/pages.yml` checks out the latest Physlib, fetches all open Physlib PRs and changed filenames with pagination, builds and validates the snapshot, and publishes the site using GitHub Pages Actions. Scheduled refresh runs every six hours; a manual `workflow_dispatch` is also available. Refreshes fail closed on missing PR data or malformed snapshots.

**First-time Pages setup:** Repository **Settings → Pages → Build and deployment → Source: GitHub Actions**. Then run the *Build upstreaming dashboard* workflow. GitHub Pages publishing depends on repository settings; committing this workflow does not by itself verify that deployment is live.

See [workflow runs](https://github.com/physlib-community/Physlib-Upstreaming-Dashboard/actions) for refresh and deployment status.

## Data contract

The `site/data/snapshot.json` generated file has `schemaVersion: 1`, the source repository and 40-character revision SHA, generated timestamp, availability for PR data, counts, module records, and open PRs. A missing graph or an outdated City graph never falsely claims to represent the same revision.

The source scanner is not Lean's parser or elaborator and cannot establish correct proofs, declaration-level dependencies, semantic duplication, style compliance, or maintainer approval. It is a discovery aid, not a CI replacement.

## Attribution

The scope and candidate classification follow patterns from [leanprover-community/upstreaming-dashboard-action](https://github.com/leanprover-community/upstreaming-dashboard-action), with local adaptation for Physlib. Source identity and revision-aware import semantics follow ideas documented in the [Physlib City graph contract](https://github.com/physlib-community/Physlib-City/blob/master/docs/graph-data-contract.md). No third-party source files are vendored.

## Alpha staging register

The default page is a file register with on-demand declaration details. Creation and latest edits use first-parent Git history at each path. Inactivity requires no edits and no net decrease in transitive Alpha imports between the window endpoints. The default is 30 days, with 60, 90, 180 and 365+ day options. A review flag never deletes a file. Each successful refresh contains a separately
generated `site/data/register.json`, built from the **same** Physlib checkout as
the module snapshot. The extractor imports the compiled Lean environment and
records direct type/value constant references, with module ownership determined
by Lean. It does not infer dependency edges from identifiers or imports. The
register displays named, non-internal declarations whose recorded source ranges
match their explicit declaration header; hidden/generated Alpha constants can
still contribute to the dependency inspector and coupling count.

File coupling counts distinct directly linked Alpha files, including peers that must move together. At declaration level, the unique union of direct Alpha outgoing and incoming references (excluding the
declaration itself) is the coupling score. Each level uses its own threshold. Green is zero; yellow is positive
and at or below the median of positive scores; red is above that median.
These are structural signals, not a determination that Core CI or review will pass.
Proof placeholders and path overlap are separate module-level warning signals.

Git dates use the earliest observed matching added header in the current staging
file's full history. Author date and commit author are shown as creation
provenance; the first-parent commit date on the checked-out branch measures staging duration. A path move or duplicate
header may limit accuracy, and absent evidence remains unknown.
API map inference requires an explicit exact declaration name and matching file
in a Physlib API map. Manual labels take precedence and are stored in
[`config/api-maps.json`](config/api-maps.json) as an object mapping exact declaration IDs to labels.
From the inspector, propose a prefilled issue or edit the registry through
GitHub. Maintainers merge registry changes via PR; the Pages workflow runs on
registry modifications and every six hours. No upstream changes are required.

## Upstream Roadmaps

Field and API map filters select goals. The planner retains prerequisites across field boundaries. Within each wave you can rank tasks by impact, direct dependants, declaration count or age. This ranking is a suggestion. Follow dependency arrows and check overlapping PRs before merging. Proposed Core destinations require review.

The six-hour register build emits data/roadmaps.json from the same Physlib revision. File imports and exported type and body references determine the edges. Iterative Kosaraju groups cycles, then Kahn scheduling assigns the earliest dependency wave. Weak components define separate workstreams. These graph passes take O(V + E) time and space. The browser sorts selected units by wave and computes downstream reach only on demand. Unlocks count global files with a single last prerequisite after earlier waves.

Whole-file planning can overestimate the work for an isolated theorem. Missing Alpha modules block the affected routes. Check PR links, shared imports, destination files and Core CI before moving code. Wave independence covers known dependencies and distinct default paths only.

Run npm test for correctness. For a synthetic two-predecessor DAG, run the following separately from the Lean build.

```sh
for n in 100000 500000 1000000; do
  node --max-old-space-size=4500 scripts/benchmark-roadmaps.mjs "$n"
done
```
