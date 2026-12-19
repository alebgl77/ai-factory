# When a draft is saved and the response is lost

[Français](fr/ERP_BENCHMARK.md) · [Replay five paths on the 3D floor](https://alebgl77.github.io/ai-factory/?lang=en&replay=erp) · [Try the 90-second scenario](https://alebgl77.github.io/ai-factory/docs/agent-approval.html) · [Connector contract](ADAPTIVE_WORKBENCH.md#connect-a-draft-erp-adapter)

A reviewer approves €1,289. The CRM price rises to €1,299, and the ERP saves a draft
but loses its response. Move the price change across the write. Which amount did the
reviewer authorize, what did the ERP store, and who needs to act after the restart?

## Reproduce the result

From the repository root, use a fresh Python 3.12 virtual environment.

```sh
python -m pip install --require-hashes -r api/requirements.txt
python scripts/benchmark_erp.py
python scripts/build_erp_replay.py --json
python scripts/build_erp_replay.py --check
```

The [three-path benchmark](../scripts/benchmark_erp.py) runs the repository's Workbench SDK in
`protected_demo` mode with the [example ERP](../examples/adaptive_workbench.py).
It uses a fixed clock, synthetic records and separate temporary SQLite files.
After installation the run requires no network, credentials or running services.
It prints JSON to stdout and exits with a nonzero status if a check fails.

The [replay generator](../scripts/build_erp_replay.py) repeats those three paths and
injects two late corrections. Use `--json` to print the five traces and `--check`
to compare a fresh run to the [browser data](../dashboard/assets/erp-replay-data.js).
Both commands leave the file alone. Run the generator without options to update it
after reviewing a change.

## Observed draft counts

Each row starts with a clean store. The ERP records the same €1,299 draft in each run
before dropping its response. The final replay keeps the reference used for recovery.

| Recovery path | After timeout | After recovery | After replay |
|---|---:|---:|---:|
| Workbench reconciles the approved revision | 1 | 1 | 1 |
| Direct adapter call, same reference | 1 | 1 | 1 |
| Direct adapter call, new reference | 1 | 2 | 2 |

The two direct calls isolate the effect of the reference. The example ERP enforces
uniqueness on that field. A new reference describes a second draft to this ERP.
The benchmark counts persisted drafts, including their fields, independently of how
many requests were attempted.

## What Workbench checks in addition

1. A reviewer approves €1,289. Execution is deferred. A CRM correction to €1,299 invalidates the queued work. The old approval is rejected with `stale_proposal`. Reconciliation returns `no_pending_execution` and the ERP has zero drafts.
2. The reviewer approves revision 2. After the simulated timeout, the SDK reopens both stores, finds the pending execution and reconciles it using the original reference.
3. The next replay returns the same receipt. Its identity and state match the ERP read-back. The decision history binds each approval to its revision, proposal hash, reviewer and rationale.

In the JSON, inspect `workbench`, `same_key_control` and `fresh_key_control`. Amounts are in
euro cents. The [regression tests](../api/tests/test_erp_benchmark.py) also inject failures
such as altered receipts, duplicate drafts and an incorrect approval hash.

## What if the price changes after the ERP write?

The two additional runs start with a single approved draft at €1,289. A callback
delivers the €1,299 correction after the ERP commits but before the timeout. The
test reopens the two databases, inspects the recovery queue, attempts recovery,
then reads back the draft independently. Neither path authorizes the new price.

| Correction path | After restart | After the recovery attempt | ERP read-back |
|---|---|---|---|
| Direct `submit()` | Initial execution pending | Initial receipt recovered, queue empty | 1 × €1,289 |
| CRM `sync_opportunities()` | Reconciliation required | Hold persists, automatic recovery denied | 1 × €1,289 |

With direct submission, the caller receives `409 reconciliation_required` and
must track that rejected update separately. An empty recovery queue says nothing
about whether someone resolved the price difference. With polling, the Workbench
keeps the hold visible. In either case, check the existing draft before taking
another action.

## How to verify a replay

The browser reads synthetic results offline. It cannot change a draft or issue an
approval. A value of `null` means the path did not test that property. For example,
the two direct adapter controls exercise reference reuse without testing approval.

The SHA-256 covers the compact UTF-8 JSON object with recursively sorted keys and
the top-level `sha256` field removed. This checksum lets readers compare copies.
It does not authenticate the publisher. Run `--check` from the same source revision
for an independent reproduction. The [replay tests](../api/tests/test_erp_replay.py)
also exercise stale data, a missing hold and a mismatched approval revision.

The callback models an ordering of events in one process. A production connector
still needs tests for real outages, concurrent retries, target-side uniqueness
and durable read-back. The separate quiz score only reflects the visitor's choices.
