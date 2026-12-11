# Promotion and verification gates

Normal release path: feature/fix branch → develop → staging → main. Never merge with failing, pending, canceled, or missing required checks. All promotion PRs must test the resulting merge candidate, including changes already present in the destination branch.

## Required checks

The following stable job names must be required by repository branch protection or rulesets on develop, staging, and main:

| Workflow | Job |
| --- | --- |
| Verify | verify |
| Browser QA | support-layout |
| Browser QA | service-e2e |
| PR metadata | metadata |

Verify runs npm ci, TypeScript checking, regression tests, and the production build on Ubuntu with Node 24. Browser QA runs the existing five-width layout suite plus the three-browser synthetic end-to-end service. The recorded test build substitutes synthetic directory names in its isolated checkout. The run identifies the exact checked-out merge-candidate SHA.

## Repository settings checklist

The workflows alone cannot prevent a direct push or force a PR to wait for successful checks. A repository administrator must confirm settings for all three protected branches:

- Require a pull request before merging.
- Require all four checks above (select the actual reported check contexts from successful runs).
- Require branches to be up to date before merging.
- Block force pushes and branch deletion.
- Apply requirements to administrators where supported and review bypass permissions.
- Confirm a test PR with a failing or pending check cannot merge. Do not intentionally break production or deploy unsafe code to test protections.

Do not mark branch-protection acceptance complete until settings are independently verified. The current GitHub integration cannot read or write branch protection or rulesets. If new check contexts are not yet selectable, first run a successful promotion PR against the destination branch, then configure them before merging.

See [release standards](release-standards.md) for the mandatory PR metadata.

## After a merge

Confirm the push Verify workflow and Pages deployment succeeded. The Pages workflow independently runs typecheck, tests and build for each environment before publishing. A successful Pages deployment does not establish physical-device acceptance. Preserve production promotion as a separate decision.

## Rollback

Revert the offending change via a reviewed PR. Do not force push or overwrite service storage. Apply the same checks to the revert.
