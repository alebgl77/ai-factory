## What and why

## How it was tested

- [ ] `cd api && python -m pytest -q`
- [ ] `python scripts/validate_config.py`
- [ ] `node tests/e2e/run.mjs` (if the dashboard changed)
- [ ] `python scripts/check_licenses.py` (if dependencies or images changed)

## Review

For changes to permissions, dependencies or deployments, identify the affected
boundary, the regression test and how to roll back. Request an independent review
on the final commit when another maintainer is available. Record outstanding
review needs here and keep private security reports out of the PR.

## Checklist

- [ ] Fictional data only, no secret, no real person or customer
- [ ] English and French texts updated (docs/CONTRACT.md, section 9)
- [ ] `docs/CONTRACT.md` updated if an interface changed
