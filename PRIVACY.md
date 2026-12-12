# Privacy

Countersign runs entirely on Atlassian's Forge platform.
It has no servers of its own and sends no data outside your Atlassian site.

## What it keeps

For each countersign request, Countersign keeps:

- the Atlassian account ID and display name of the person who asked
- the name of the agent they asked through, if any
- what the request would change, such as a Jira status move, a runbook step, a deploy or a merge
- the account ID and display name of the teammate who countersigned or turned it down, and the reason they gave
- the times each of these happened

For runbook runs it also keeps the Confluence page, the page version the run started from and which steps were recorded.

## Where it keeps it

Requests and runs are kept in the app's Forge storage, which Atlassian hosts for your site.
A record of each request and decision is also written to the Jira work item as an issue property, so it stays with the issue.

Requests expire after 24 hours, and an expired request can no longer be approved.
The record of what happened stays, so a team can see later who asked for what and who signed off.

## What it doesn't do

Countersign doesn't copy your data to any other system, doesn't use it for anything other than showing and checking requests, and doesn't share it with anyone.

## Contact

Questions about this policy go to [github.com/Daniel-Brai](https://github.com/Daniel-Brai).
