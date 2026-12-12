"""GPU identity and hourly FinOps alerts across multiple Prometheus exporters."""

import datetime as dt
from types import SimpleNamespace

from app.engines.costs import waste_alerts
from app.live import gpu_from_prometheus

NOW = dt.datetime(2026, 10, 25, 4, tzinfo=dt.timezone.utc)


def idle_alerts(points):
    cfg = {"waste_rules": {"idle_gpu": {"max_util_pct": 10, "min_hours": 4}},
           "rates": {"local_gpu": {"kwh_eur": 0.25}}}
    return waste_alerts({}, [], [], [], cfg, [], days=30, today=NOW.date(), gpu_series=points)


def test_current_and_historical_gpu_samples_share_ids_and_power_by_source():
    local = {"gpu": "0", "gpu_source": "dcgm"}
    remote = {"gpu": "0", "gpu_source": "dcgm-remote"}
    single = {"gpu": "1"}  # Older exporters omit gpu_source.
    stale = {"gpu": "0", "gpu_source": "sim"}

    def query(expr):
        return [{"metric": m, "value": 5.0} for m in (local, remote, single)]

    def query_range(expr, start, end, step):
        assert "by (gpu, gpu_source, instance)" in expr
        assert end.timestamp() - start.timestamp() == 23 * 3600 and step == 3600
        readings = ([(local, 5), (remote, 95), (single, 40), (stale, 1)] if "GPU_UTIL" in expr
                    else [(remote, 200), (single, 100), (local, 40), (stale, 20)])
        return [{"metric": metric, "values": [(end.timestamp() - n * step, value) for n in range(4)]}
                for metric, value in readings]

    prom = SimpleNamespace(query=query, query_range=query_range)
    gpu = gpu_from_prometheus(SimpleNamespace(prometheus=prom), NOW)
    assert {d["id"] for d in gpu["devices"]} == {"gpu0-dcgm", "gpu0-dcgm-remote", "gpu1"}
    assert len(gpu["series"]) == 12
    assert {(p["device"], p["util_pct"], p["power_w"]) for p in gpu["series"]} == {
        ("gpu0-dcgm", 5, 40), ("gpu0-dcgm-remote", 95, 200), ("gpu1", 40, 100)}
    assert [(a["device"], a["value"], a["saving_eur_month"]) for a in idle_alerts(gpu["series"])] == [
        ("gpu0-dcgm", 4, 1.2)]


def test_same_number_on_two_exporters_with_partial_readings():
    a, b = ({"gpu": "0", "gpu_source": "dcgm-remote", "instance": host}
            for host in ("first.example:9400", "second.example:9400"))

    def query(expr):
        assert "instance" in expr
        if "GPU_UTIL" in expr:
            return [{"metric": a, "value": 0.0}]
        if "GPU_TEMP" in expr:
            return [{"metric": b, "value": 65.0}]
        return []

    def query_range(expr, start, end, step):
        return [{"metric": b, "values": [(end.timestamp(), 75)]}] if "GPU_UTIL" in expr else []

    gpu = gpu_from_prometheus(SimpleNamespace(prometheus=SimpleNamespace(query=query, query_range=query_range)), NOW)
    first, second = gpu["devices"]
    assert first["id"] != second["id"] and ".example" not in str(gpu)
    assert first["util_pct"] == 0 and first["temp_c"] is None
    assert second["util_pct"] is None and second["temp_c"] == 65
    assert second["mem_total_gb"] is None and second["power_w"] is None
    assert gpu["series"][0]["device"] == second["id"] and gpu["series"][0]["power_w"] is None


def test_idle_gpu_needs_distinct_consecutive_hours_with_known_utilisation():
    series = [{"t": (NOW - dt.timedelta(hours=i)).isoformat(), "device": "gpu0", "util_pct": 0, "power_w": 40}
              for i in range(5)]
    assert not idle_alerts(series[:2] + series[3:])  # A missed scrape splits the run.
    assert not idle_alerts(series[:3] + [series[0]])
    assert not idle_alerts(series + [dict(series[2], util_pct=90)])
    for bad in ({"t": None}, {"t": "invalid"}, {"util_pct": None}, {"util_pct": float("nan")}, {"util_pct": -1}):
        assert not idle_alerts(series[:2] + [dict(series[2], **bad)] + series[3:])


def test_idle_gpu_counts_elapsed_hours_when_clocks_go_back():
    stamps = ["2026-10-25T01:00:00+02:00", "2026-10-25T02:00:00+02:00",
              "2026-10-25T02:00:00+01:00", "2026-10-25T03:00:00+01:00"]
    points = [{"t": stamp, "device": "gpu0", "util_pct": 3, "power_w": 40} for stamp in stamps]
    points[2].pop("power_w")
    alert, = idle_alerts(points[::-1] + [points[0]])
    assert alert["value"] == 4 and alert["saving_eur_month"] == 0.9
