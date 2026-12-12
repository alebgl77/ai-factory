# When a draft is saved and the response is lost

[Français](fr/ERP_BENCHMARK.md) · [Try the 90-second scenario](https://alebgl77.github.io/ai-factory/docs/agent-approval.html) · [Connector contract](ADAPTIVE_WORKBENCH.md#connect-a-draft-erp-adapter)

An agent requests a draft order. The CRM amount changes after approval. Once the revised
amount is approved, the ERP commits the draft but the caller times out. What survives a restart?

## Reproduce the result

From the repository root, use a fresh Python 3.12 virtual environment.

```sh
python -m pip install --require-hashes -r api/requirements.txt
python scripts/benchmark_erp.py
```

The [script](../scripts/benchmark_erp.py) runs the repository's Workbench SDK in
`protected_demo` mode with the [example ERP](../examples/adaptive_workbench.py).
It uses a fixed clock, synthetic records and separate temporary SQLite files.
After installation the run requires no network, credentials or running services.
It prints JSON to stdout and exits with a nonzero status if a check fails.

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

This deterministic example covers one failure sequence. Before enabling a real connector,
verify target-side uniqueness, durable read-back and concurrent retries against that system.
The browser exercise is a simulation. Its score is independent of this script.
