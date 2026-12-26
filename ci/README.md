# CI Catalog & Fast Mutation Testing

## Safe Landing for `ci/mandatory-checks.json`

Never overwrite `ci/mandatory-checks.json` wholesale when landing concurrently onto `main`/`origin/main`. Use the union-merge helper under `.git/gs-land.lock`:

```bash
scripts/gs-land-catalog.sh "ci: register my-check" \
  --catalog-fragment /tmp/my-check.json \
  scripts/test-my-check.py
```

Direct validator commands:

```bash
python3 scripts/verify-mandatory-catalog.py --self-test
python3 scripts/verify-mandatory-catalog.py --no-discovery
python3 scripts/verify-mandatory-catalog.py --merge-catalog /tmp/incoming.json --repair-moved-inputs --write-out /tmp/merged.json --lock .git/gs-land.lock
```

## Fast Targeted Mutation Testing

Full suite (`212` mutants across 17 domains) preserves compatibility with CI, while local development runs targeted domains in seconds:

```bash
python3 scripts/test-cross-module-mutations.py --list-domains
python3 scripts/test-cross-module-mutations.py --domain session_loop --jobs 4
python3 scripts/test-cross-module-mutations.py --changed-files scripts/gs_mini_lower.py --jobs 4
python3 scripts/test-cross-module-mutations.py --changed-since origin/main --jobs 4
```
