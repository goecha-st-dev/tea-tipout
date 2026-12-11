# Pull request and release standards

## Pull requests

Every PR uses the repository Markdown template. Summarize the change, link the issue, group changes, state acceptance criteria, attach synthetic UI evidence when applicable, record exact CI evidence and describe limitations. Do not close tickets until their acceptance criteria are met.

The Release plan must include current and target semantic versions, a version impact, destination branch and a concrete rollback action. The PR metadata workflow validates these fields on creation, updates and body edits without rebuilding the app. It is an additional required check; administrators must configure branch protection to enforce it. Metadata completeness is not proof of functional correctness or approval.

## Version impact

| Impact | Meaning |
| --- | --- |
| none | Internal work or documentation with no planned release-version impact |
| patch | Backward-compatible fix |
| minor | Backward-compatible capability |
| major | Breaking change |
| release | Dedicated version/changelog release PR |
| promotion | Promote an approved revision to the next environment |

Use the package version as the current baseline. A feature PR may retain its current target version while documenting its planned semantic impact; only the dedicated release workflow changes the package version and creates release tags. For a release PR, record the intended version explicitly. Do not invent a new version for every commit.

## Conventional Commits

Use `type(scope): concise description` for commit and PR titles, for example:

- `fix(settlement): preserve exact cent allocation`
- `feat(export): add analytics-ready data export`
- `refactor(ui): reuse workspace grid`
- `test(qa): cover mobile receipt layout`
- `docs(release): clarify rollback process`
- `ci(qa): verify promotion branches`
- `chore(release): prepare next version`

Use `!` or a `BREAKING CHANGE:` footer to identify a breaking change. Never label a financial behavior change as an internal refactor. Keep PRs focused and version impact explicit.

## Promotion and rollback

Follow [promotion gates](promotion-gates.md): feature branch → develop → staging → main. Review the exact tested revision and all current checks. No pending, failing, canceled or missing required checks. Record environment deployment results after merging. Native-device and financial acceptance remain separate from automated verification.

Revert via a reviewed PR with the same gates. Do not force-push branches or delete local service history. A version or tag identifies a release; it does not authorize deployment.
