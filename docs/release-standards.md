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

## Reviewed semantic release procedure

The starting package version is 1.1.0 across all three branches; CI inventories the actual Git tags. Do not invent or backdate a release tag. Before the first release, verify the existing tags/releases and select the exact prior released commit or explicitly reviewed baseline SHA containing the current package version. If it is not an ancestor of develop, reconcile history before continuing.

1. Update local develop, fetch remote tags (`git fetch --tags origin`), and create a clean `release/*` branch from the approved revision.
2. Run `node scripts/prepare-release.mjs patch|minor|major <verified-tag-or-full-sha>` (choose exactly one bump). The command updates package and lockfile versions and generates a categorized changelog from conventional commit subjects. It does not commit, tag or publish.
3. Review the changelog for accuracy and sensitive data, run typecheck/tests/build, and open a release PR into develop using the metadata template. Verify all gates and merge only after review. Promote the reviewed revision through staging and main with physical/financial acceptance.
4. After the exact main commit has successful push Verify and Pages deployment runs, explicitly dispatch **Publish reviewed release** on main with the stable package version and full main commit SHA. The workflow validates package/lockfile/changelog, verifies that main still matches, and rejects an existing version tag before creating the stable GitHub release. This workflow publishes metadata only, never promotes or deploys a branch. Do not dispatch until repository owner approves the stable release.
5. If release publication fails after a tag is created, inspect that tag and release state; never overwrite or automatically delete the tag. Complete or correct the release only after review. Roll back application code via the ordinary reviewed PR and use a new patch version for corrections rather than moving a published tag.

Develop and Staging expose SemVer-compatible prerelease build IDs (for example `1.1.0-dev.g12345678`) in Settings & About, using the actual checked-out commit. This is build identification, not an automatically published prerelease or version increment.
