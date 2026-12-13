# Countersign

Countersign is a Forge app that puts a second person between an AI agent and a risky change in Jira, Confluence or Bitbucket.
The agent asks, a teammate reads the request and countersigns it, and only then does the change go through.

No tool can approve anything.
The person who asked can't approve their own request either, so an agent working for you can't sign off on itself through you.

It guards four kinds of change:

- moving a Jira work item to a status that needs sign-off, such as Mitigated or Resolved
- a risky step in a Confluence runbook that an agent is following during an incident
- a Bitbucket Pipelines deploy to an environment such as Production
- merging a Bitbucket pull request

Every request waits in a Countersign panel, on the Jira work item or on the Bitbucket repository.
The panel shows who asked, through which agent, what will change and a few checks that make a bad approval harder.
Requests expire after 24 hours.

## Install

**[Install Countersign for Jira and Confluence](https://developer.atlassian.com/console/install/a6158fb1-1546-4378-9e7e-efe0fa40a669?signature=AYABeCcTk81b10xOb3jrTe9mgrcAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucB1PiJywBi5rTy8pFBgZ6C%2BwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDC81q7Gw3lL%2FfJDlmAIBEIA7PXxPxeXb6zwBRiwHMIHkWpPyHHOMmoj%2FrscbqtuU3Nj%2FiHM66yr1GZt7K1g8CDzUxs%2BBzVA7hYLeeHYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgF41jNwhsP9oyZ3ExlOihhWAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMZMRvBSRuSBXoNBfaAgEQgDsDee139muuqdM%2FsF6b1H2Sj8iPVm8ppK0Ensl1iysJQBFpTnDuplRqNWWjt1Sq1sH1hpL0Eiu0gJ%2FppQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAVsxsWiSVvqlIImfBVTuET8AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAz%2FD1GiKZOQEtUdiOICARCAOzOawl%2FvN%2Fup56AECO7H89Caz6nwSJ0jB9fMfc8IuAa5Dqd4TFpaqH%2Bbassykugeusjk%2F7FmHAfisGxIAgAAAAAMAAAQAAAAAAAAAAAAAAAAAOdg9Sg%2FJcWrSJyH1OqJZl%2F%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJV2a6656qmZrGZUlweeFeyJUmqtzji726XZLBZmvnOZ8I10MJEK%2BxXKOsCt5IHfnciuLjLvwJmSG0uKfT0pYWxbxo%3D&product=jira&product=confluence)**

The link installs Countersign on Jira and connects it to Confluence on the same site.
A site admin has to accept it.
After that, follow [Setting it up](#setting-it-up) to guard a transition and give agents the tools.

**[Install Countersign for Bitbucket](https://developer.atlassian.com/console/install/78266b6d-9bc2-46d2-b2a6-4addee05b325?signature=AYABeIHZ3rob41Jl0Z1o5gffyDkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBj8wfj5Q6rdxaDSfjZiuIgwAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDFqfb4BLXdOdZCVAUAIBEIA7xTT%2F8ApJP16PLX7MH%2BhdzHP6P0ry37prVbpmAM6n%2Fkjyr0NBkHBhIO2xxna6zEqEcT%2FCIS2LlGZD1lAAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHXK4FeKFrPR2ItuvFWDIFOAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMgCEUZ5JObqx%2FV5m4AgEQgDvY1WzmsvA%2BvJsC1HM2I%2BJvqCFEBXSelJs11CEGt%2F9Fk0d8IOE2ToQkLoEzOSQfnrEPV0Wovft8uf30WQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEARYPJ67Ai2xxG8etJUHH%2BLAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAx%2BP%2B%2B5XqdWugBDRLQCARCAO%2BtycrbCJmeAFRBfklmtdrASw1RixICfZOsuB5DF34wKLJ5NpUNlnwesaAQ0h%2Fl7SQXbIJoc%2FPmXzI%2FfAgAAAAAMAAAQAAAAAAAAAAAAAAAAANEm%2F1yFxPPplAB%2FOnPiyL3%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKglkd%2BH8on%2BOz6dDvhjUPBBKitVyXQJ0dL5BbMne9qdXiMTsUgHtuiaq8eRIpDDZAsQ1cSOXmIEOXnmzOGYpLTE8A%3D&product=bitbucket)**

The Bitbucket app is a separate install that guards deploys and merges in a workspace.
A workspace admin has to accept it and turn on deployment checks or custom merge checks, as described in [Guard a deploy](#guard-a-deploy) and [Guard merges](#guard-merges).

## How it works

### Jira moves

Countersign adds a workflow validator to the transitions you choose.
Someone who moves a work item through a guarded transition is stopped, and a request opens on the work item.
An agent can ask ahead of time with the `request-countersign` tool instead.

A teammate countersigns in the panel, and the next try at that exact move goes through once.
The approval is used up then, so the same countersign can't be replayed.
Each request and decision is also written to the work item as an entity property, so the record stays with the issue.

The panel checks that the approver isn't the person who asked, that the approver can move the work item and that the work item is still in the status it was in when the request was made.

### Runbook steps

A runbook is a Confluence page with the label `countersign-runbook` and a numbered list of steps.
Mark a step as risky by putting a status lozenge with the text `RISKY` in it.
Everything else counts as safe.

An agent finds runbooks with `find-runbooks` and starts a run on a Jira work item with `start-runbook-run`.
The run keeps the page version it started from, so an edit in the middle of an incident shows up as a failed check instead of quietly changing the steps.
Safe steps are recorded straight away with `record-runbook-step`.
Risky steps need `request-runbook-step` first, and the step can only be recorded once a teammate countersigns it on the work item.

The panel checks that the runbook hasn't changed since the run started and that the earlier steps are done.

### Bitbucket deploys

Countersign for Bitbucket is a deployment check.
A pipeline that reaches a guarded environment waits, and a request opens on the repository's Countersign page.
A countersign there releases the deploy straight away.
Turning it down fails the check with the reason.

The page checks that the pipeline ran on the main branch and that the commit or branch names a Jira work item.

### Bitbucket merges

Countersign for Bitbucket is also a merge check.
Pressing Merge on a pull request opens a request for its latest commit, and the merge is blocked until a teammate countersigns.
Pushing a new commit asks again.

A request whose pull request was merged or declined some other way is closed the next time someone opens the Countersign page.

## Repository layout

The repository holds two Forge apps that share one codebase and one panel.

```text
manifest.yml          Jira and Confluence app: panel, workflow validator and agent tools
src/                  shared domain code and the Jira and Confluence edges
bitbucket/manifest.yml  Bitbucket app: deployment check, merge check and repository page
bitbucket/src/        Bitbucket edges
ui/                   the panel, one React app used by both
test/                 tests and in-memory fakes
```

## Requirements

- Node.js 24 and pnpm 12, as pinned in `.tool-versions`
- the Forge CLI, signed in with `forge login`
- a Jira site with Confluence on the same site
- a Bitbucket workspace for the Bitbucket app

## Building and deploying

```bash
pnpm install
pnpm build:ui
```

`build:ui` builds the panel once and copies it into the Bitbucket app as well.
Run it before every deploy.

Register each app the first time, since the app IDs in the manifests belong to the original developer.

```bash
forge register
```

```bash
cd bitbucket && forge register
```

Deploy and install the Jira and Confluence app from the repository root.

```bash
forge deploy -e development
```

```bash
forge install -e development --site <your-site>.atlassian.net --product jira
```

```bash
forge install -e development --site <your-site>.atlassian.net --product confluence
```

Jira and Confluence share one installation, so the runbook tools and the Jira panel see the same requests.

Deploy and install the Bitbucket app from `bitbucket/`.

```bash
forge deploy -e development
```

```bash
forge install -e development --site https://bitbucket.org/<workspace>/ --product bitbucket
```

## Setting it up

### Guard a Jira transition

Open the Jira workflow you want to guard, edit the transition into the status that needs sign-off and add the Countersign validator to it.
Publish the workflow.

The panel shows up on every work item once the app is installed.

### Give agents the tools

The agent tools reach clients through the Atlassian Rovo MCP server.
An org admin has to turn them on first.
Go to Atlassian Administration, open the site's Connected apps, find Countersign and turn on its MCP tools.

Add the server to any MCP client that supports remote HTTP servers with OAuth, using the app's ID from `manifest.yml`.

```text
https://mcp.atlassian.com/forge/<app-id>
```

Sign in with your own Atlassian account when the client asks, and pick the site.
The agent then works as you, which is how Countersign knows whose request it is.
A call that comes in without a person behind it is refused and creates nothing.

### Guard a deploy

Deployment checks are a beta feature in Bitbucket.
Turn them on in Workspace settings under Workflow, then Deployment checks.
Add the Countersign check and point it at the environment type to guard, such as Production.

### Guard merges

Turn on custom merge checks in Workspace settings under Workflow, then Custom merge checks.
Add the Countersign check for the branch to protect, either for the whole workspace or in a repository's settings.

### Bitbucket plan limits

Only Bitbucket Premium can make a check required.
Both checks run and report on the Free plan, but Bitbucket lets the deploy or merge go ahead without waiting.
Free also limits merge checks to single repositories instead of the whole workspace.

Tick Required on both checks on Premium so nothing gets past a waiting request.

## Agent tools

| Tool | What it does |
| --- | --- |
| `request-countersign` | Asks for a countersign to move a work item to a status |
| `get-countersign-status` | Says whether a request is waiting, approved, turned down, expired or used, and what to do next |
| `get-countersign-record` | Lists who asked for what on a work item and who decided |
| `find-runbooks` | Lists runbook pages you can see |
| `start-runbook-run` | Starts a run of a runbook on a work item |
| `get-runbook-run` | Shows each step of a run and whether it can go ahead |
| `record-runbook-step` | Records a step as done, refusing risky steps that aren't countersigned |
| `request-runbook-step` | Asks for a countersign on a risky step |

Every tool that asks returns an approval ID and runs nothing.
The agent checks back with `get-countersign-status` or `get-runbook-run`.

## Development

```bash
pnpm test
```

```bash
pnpm typecheck && npx tsc --noEmit -p bitbucket
```

```bash
pnpm lint
```

`pnpm preview:ui` serves the panel with sample requests on port 5191, so you can work on it without a Forge tunnel.

The domain code is written with Effect.
Each approval is a small state machine in `src/approvals/approval.machine.ts`, and everything that talks to Atlassian sits behind a service with a live version and a test fake.
Stored requests carry a version number, so two people deciding at once can't both win.

## Known gaps

- The Countersign page closes a request for a pull request merged elsewhere only when someone opens it.
- A deploy whose release Bitbucket didn't accept stays marked as failed until the check is retried.

## License

MIT, see [LICENSE](LICENSE).
