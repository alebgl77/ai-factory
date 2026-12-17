# Product design: project layer

This folder holds this product's accepted design decisions. The portable method lives in the `product-design` skill. This folder is what makes that method specific to this product. It is reviewed like code.

## Load order

1. `references/product-context.md`: users, jobs, canonical sources, markets, constraints. Always.
2. `references/surfaces.md`: find the surface you are working on, then load its `references/surfaces-{surface}.md` if one exists.
3. `references/glossary.md` for any user-facing wording. `references/copy.md` for voice, form of address and canonical verbs.
4. `references/rules.md` when the task touches a surface or component it covers.
5. `references/patterns.md` for interactions reused across surfaces.
6. `exemplars/` when a similar change has shipped before. Read the known flaws as well as the decisions.
7. `references/coverage-gaps.md` before inventing a convention. A topic listed there has no standard yet: say so and ask.

Load what the task needs, not the whole folder.

## Precedence

The user's explicit goal comes first, then verified product behaviour, then the canonical sources named in `product-context.md`, then the accepted decisions and rules here, then adjacent shipped patterns, then the skill's core rules. A rule here that overrides a core rule says which one.

## Validation

Run after any change to this folder, from the repo root:

```bash
python <path-to-skill>/scripts/project_layer.py check --repo .
```

## Governance

- Nothing here changes without a person accepting it. Agents draft with `Status: proposed`. They do not approve their own proposals.
- Every decision records scope, rationale, evidence, exceptions and one bad and one good example.
- Rule IDs (`rule/...`) are stable. Never rename or reuse one.
- One screenshot, one shipped file or one reviewer comment is not a rule.
- Each accepted change gets a line in `decision-log.md`.
- This folder describes this product only. Do not import decisions from other projects, and do not export these.
- Summarise private feedback and link to it. Do not paste emails, personal data or commercial terms here.

## In your summary

List the files from this folder and the skill references you loaded. Findings should cite a `rule/`, `decision/` or `core/` ID, or a canonical document.
