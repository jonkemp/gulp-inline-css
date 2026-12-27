# Dependency maintenance

## Next major release

The 3.x dependency tree pulls in vulnerable selector and HTML parsing packages.
Version 4.0.3 also has production audit findings. This branch pins the 5.0.0-rc.5
candidate for review. Confirm the release version and repeat the checks below
before publishing a new major version. Keep external access opt-in.

1. Run `npm ci`, `npm audit`, `npm audit --omit=dev`, `npm run lint` and `npm run coverage:gate` on Node 24.
2. Check linked files from two separate directories, denied reads, explicit URLs, and serialized email fixtures. Review whitespace, inserted table bodies and declaration order.
3. Install a fresh tarball in a clean project on Node 22.12.0 and verify inline and linked CSS. Development tools require Node 22.13 or later.
4. Recheck the glob and minimatch overrides when upgrading Mocha or c8. Reconcile Dependabot alerts after merge.

## Recurring review

Review Dependabot security pull requests as they arrive. Check the dependency path and severity, prioritize customer-facing and CI exposures, and merge after CI passes. Review the npm and GitHub Actions version update groups weekly. Review major updates individually for runtime, output, and build compatibility.

Use the dependency review check to catch newly introduced high and critical vulnerabilities on pull requests. Check the Dependabot dashboard weekly for new alerts and updates Dependabot could not open. Record each deferred alert's dependency path, reason for deferral, and next review date. Reconcile merged fixes against the default-branch alert list.
