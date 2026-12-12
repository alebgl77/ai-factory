"""Collect live inputs from the connectors. Every collector fails soft (returns None)."""

from __future__ import annotations

import datetime as dt
import hashlib
import logging
import math
from collections import Counter, defaultdict
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable

from .connectors import Connectors, SourceError
from .util import UNATTRIBUTED

log = logging.getLogger("factory.live")

# Requests for different date ranges still share a fixed worker budget for this API process.
_LIVE_POOL = ThreadPoolExecutor(max_workers=12, thread_name_prefix="factory-live")

DCGM = {
    "util_pct": "DCGM_FI_DEV_GPU_UTIL",
    "temp_c": "DCGM_FI_DEV_GPU_TEMP",
    "power_w": "DCGM_FI_DEV_POWER_USAGE",
    "fb_used": "DCGM_FI_DEV_FB_USED",
    "fb_free": "DCGM_FI_DEV_FB_FREE",
}


def _soft(fn: Callable[[], Any], what: str) -> Any:
    try:
        return fn()
    except (SourceError, ValueError, KeyError, TypeError) as exc:
        log.info("live source %s unavailable: %s", what, exc.__class__.__name__)
        return None
    except Exception:  # never let a connector crash the snapshot
        log.warning("live source %s failed", what, exc_info=False)
        return None


def gpu_from_prometheus(conns: Connectors, now: dt.datetime) -> dict[str, Any] | None:
    """DCGM metrics (real dcgm-exporter or sim/gpu-sim). The ``gpu_source`` label set by the
    Prometheus relabelling (sim | dcgm | dcgm-remote) tells simulated telemetry apart."""
    def device_key(metric: dict[str, Any]) -> tuple[str, str, str]:
        return (str(metric.get("gpu_source") or "dcgm"), str(metric.get("gpu", "0")),
                str(metric.get("instance") or ""))

    def reading(value: float | None) -> float | None:
        return round(value, 1) if value is not None else None

    devices: dict[tuple[str, str, str], dict[str, Any]] = {}
    for key, metric in DCGM.items():
        for s in conns.prometheus.query(f"max by (gpu, modelName, gpu_source, instance) ({metric})"):
            identity = device_key(s["metric"])
            d = devices.setdefault(identity, {"name": s["metric"].get("modelName") or f"GPU {identity[1]}"})
            d[key] = s["value"]
    if not devices:
        return None
    gids = Counter(g for _src, g, _host in devices)
    duplicates = Counter((src, g) for src, g, _host in devices)
    device_ids = {}
    out = []
    for (src, gid, host), d in sorted(devices.items()):
        dev_id = f"gpu{gid}" if gids[gid] == 1 else f"gpu{gid}-{src}"
        if duplicates[src, gid] > 1:
            # Disambiguate exporters without putting hostnames or IPs in the snapshot.
            dev_id += "-" + hashlib.sha256(host.encode()).hexdigest()[:12]
        device_ids[src, gid, host] = dev_id
        used = d["fb_used"] / 1024.0 if "fb_used" in d else None
        total = used + d["fb_free"] / 1024.0 if used is not None and "fb_free" in d else None
        out.append({"id": dev_id, "name": d["name"], "util_pct": reading(d.get("util_pct")),
                    "temp_c": reading(d.get("temp_c")), "power_w": reading(d.get("power_w")),
                    "mem_used_gb": reading(used), "mem_total_gb": reading(total), "sensitive_sessions": 0,
                    "telemetry": "sim" if src == "sim" else "dcgm"})
    series = []
    # Keep 24 hourly samples even when the factory's clock changes for daylight saving.
    start = now.astimezone(dt.timezone.utc) - dt.timedelta(hours=23)
    util = conns.prometheus.query_range(f"avg by (gpu, gpu_source, instance) ({DCGM['util_pct']})", start, now, 3600)
    power = conns.prometheus.query_range(f"avg by (gpu, gpu_source, instance) ({DCGM['power_w']})", start, now, 3600)
    pmap = {(device_key(s["metric"]), ts): v for s in power for ts, v in s["values"]}
    for s in util:
        identity = device_key(s["metric"])
        if identity not in device_ids:  # A previous exporter may have used the same GPU number.
            continue
        for ts, v in s["values"]:
            t = dt.datetime.fromtimestamp(ts, tz=now.tzinfo).replace(microsecond=0).isoformat()
            series.append({"t": t, "device": device_ids[identity], "util_pct": round(v, 1),
                           "power_w": reading(pmap.get((identity, ts)))})
    source = "sim" if all(src == "sim" for src, _g, _host in devices) else "dcgm"
    return {"devices": out, "series": series, "source": source}


def targets_from_prometheus(conns: Connectors) -> dict[str, dict[str, Any]] | None:
    """Per-deployment health (cloud | vps | local) from the gateway callback metrics."""
    window = "15m"
    reqs = conns.prometheus.query(f"sum by (deployment) (increase(factory_llm_requests_total[{window}]))")
    errs = conns.prometheus.query(
        f'sum by (deployment) (increase(factory_llm_requests_total{{status!="success"}}[{window}]))')
    lat = conns.prometheus.query("histogram_quantile(0.95, sum by (le, deployment) "
                                 f"(rate(factory_llm_latency_seconds_bucket[{window}])))")
    out: dict[str, dict[str, Any]] = {}
    for s in reqs:
        dep = str(s["metric"].get("deployment"))
        if dep in ("cloud", "vps", "local"):
            out.setdefault(dep, {})["requests"] = s["value"]
    for s in errs:
        dep = str(s["metric"].get("deployment"))
        if dep in out:
            out[dep]["errors"] = s["value"]
    for s in lat:
        dep = str(s["metric"].get("deployment"))
        if dep in out:
            out[dep]["latency_ms_p95"] = round(s["value"] * 1000.0)
    for v in out.values():
        total = float(v.get("requests") or 0)
        ratio = float(v.get("errors") or 0) / total if total else 0.0
        v["error_ratio"] = round(ratio, 4)
        v["status"] = "down" if total and ratio > 0.5 else ("degraded" if ratio > 0.05 else "up")
    return out or None


def _usage_windows(today: dt.date, days: int, tz: dt.tzinfo) -> list[tuple[dt.datetime, dt.datetime, int]]:
    """Batch consecutive local days with the same elapsed length into one range query."""
    midnight = dt.datetime.combine(today - dt.timedelta(days=days - 1), dt.time(), tzinfo=tz)
    windows: list[tuple[dt.datetime, dt.datetime, int]] = []
    for _ in range(days):
        end = midnight + dt.timedelta(days=1)
        seconds = int(end.timestamp() - midnight.timestamp())
        # Prometheus evaluates at the right boundary of each increase() window.
        if windows and windows[-1][2] == seconds:
            windows[-1] = (windows[-1][0], end, seconds)
        elif seconds > 0:
            windows.append((end, end, seconds))
        midnight = end
    return windows


def usage_from_prometheus(conns: Connectors, today: dt.date, days: int, tz: dt.tzinfo) -> list[dict[str, Any]] | None:
    """Daily records from the LiteLLM custom callback metrics (factory_llm_*)."""
    windows = _usage_windows(today, days, tz)

    def daily(group: str, metric: str) -> Iterator[dict[str, Any]]:
        for start, end, seconds in windows:
            span = "1d" if seconds == 86400 else f"{seconds}s"
            query = f"sum by ({group}) (increase({metric}[{span}]))"
            yield from conns.prometheus.query_range(query, start, end, seconds)

    def day_of(ts: float) -> str:
        return dt.datetime.fromtimestamp(ts - 1, tz=tz).date().isoformat()

    rows: dict[tuple[str, str], dict[str, Any]] = defaultdict(lambda: {"requests": 0, "retries": 0, "tokens_in": 0,
                                                                       "tokens_out": 0, "llm_eur": 0.0,
                                                                       "_model_cost": defaultdict(float)})
    for s in daily("usecase, model", "factory_llm_cost_eur_total"):
        uc = str(s["metric"].get("usecase") or UNATTRIBUTED)
        for ts, v in s["values"]:
            r = rows[(day_of(ts), uc)]
            r["llm_eur"] += v
            r["_model_cost"][str(s["metric"].get("model") or "")] += v
    for s in daily("usecase, direction", "factory_llm_tokens_total"):
        uc = str(s["metric"].get("usecase") or UNATTRIBUTED)
        key = "tokens_in" if s["metric"].get("direction") in ("in", "input", "prompt") else "tokens_out"
        for ts, v in s["values"]:
            rows[(day_of(ts), uc)][key] += int(round(v))
    for s in daily("usecase", "factory_llm_requests_total"):
        uc = str(s["metric"].get("usecase") or UNATTRIBUTED)
        for ts, v in s["values"]:
            rows[(day_of(ts), uc)]["requests"] += int(round(v))
    out = []
    for (d, uc), r in sorted(rows.items()):
        mc = r.pop("_model_cost")
        model = max(mc, key=lambda m: mc[m]) if mc else None
        out.append({"date": d, "usecase": uc, "model_alias": model or None, **r})
    return out if any(r["llm_eur"] or r["requests"] or r["tokens_in"] or r["tokens_out"] for r in out) else None


def collect_live(conns: Connectors, sources: dict[str, bool], *, today: dt.date, now: dt.datetime, days: int,
                 tz: dt.tzinfo, cost_fx: float = 1.0) -> dict[str, Any]:
    tasks: dict[str, Callable[[], Any]] = {}
    if sources.get("prometheus"):
        tasks["gpu"] = lambda: gpu_from_prometheus(conns, now)
        tasks["usage"] = lambda: usage_from_prometheus(conns, today, days, tz)
        tasks["targets"] = lambda: targets_from_prometheus(conns)
    if sources.get("langfuse"):
        tasks["agent_samples"] = lambda: conns.langfuse.agent_samples(now - dt.timedelta(hours=1)) or None
    if sources.get("qdrant"):
        # Orphan detection needs names only. Avoid one extra HTTP request per collection.
        tasks["qdrant_collections"] = lambda: conns.qdrant.collections(details=False)
    if sources.get("grafana"):
        tasks["grafana_dashboards"] = conns.grafana.dashboards
    if sources.get("litellm"):
        tasks["litellm_models"] = conns.litellm.models
    if not tasks:
        return {}

    # Independent sections overlap. Only spend logs depend on a Prometheus result.
    pending = {name: _LIVE_POOL.submit(_soft, task, name) for name, task in tasks.items()}
    usage = pending["usage"].result() if "usage" in pending else None
    spend_job = None
    if sources.get("litellm") and not usage:
        start = today - dt.timedelta(days=days - 1)
        spend_job = _LIVE_POOL.submit(_soft, lambda: conns.litellm.spend_daily(start, today), "litellm-spend")
    live = {name: job.result() for name, job in pending.items()}
    spend = spend_job.result() if spend_job else None
    if spend:
        # The gateway callback already converts the Prometheus costs. Convert only the raw fallback.
        converted = [{"date": r["date"], "usecase": r["usecase"], "requests": r["requests"],
                      "tokens_in": r["tokens_in"], "tokens_out": r["tokens_out"],
                      "llm_eur": r["spend"] * cost_fx} for r in spend]
        if all(math.isfinite(r["llm_eur"]) for r in converted):
            live["usage"] = converted
            live["usage_origin"] = "litellm_spend_logs"
        else:
            log.warning("live source litellm-spend returned a non-finite amount")
    return {k: v for k, v in live.items() if v is not None}
