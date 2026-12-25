#!/usr/bin/env python3
"""Pure decision model for MyVPN hybrid egress routing.

No sockets, nftables or service mutations live here.  The runtime router feeds this
module measurements and receives a deterministic choice.  Keeping policy pure lets
us prove failover/stickiness semantics before any production dataplane can use it.

Rules:
* RU -> foreign proxy paths are eligible only when WARP-carried; no native RU foreign fail-open is eligible.
* A healthy sticky path is retained unless another path is materially better.
* A failed current path is replaced immediately by the best healthy alternative.
* country mode may fail over to another exit only inside the selected country.
* exact-IP mode may move the SAME exit across RU/DE paths/nodes but must never
  silently substitute a different exit/IP.
"""
from __future__ import annotations

from dataclasses import dataclass, replace
from typing import Iterable, List, Optional, Sequence, Tuple


@dataclass(frozen=True)
class PathMetric:
    path_id: str
    exit_id: str
    cc: str
    ip: str
    node_id: str
    kind: str  # ru-warp-direct | via-de
    healthy: bool = True
    ewma_ms: float = 9999.0
    success_rate: float = 1.0
    consecutive_failures: int = 0
    warp_carried: bool = True
    provider_direct: bool = False
    load: float = 0.0
    # Smoothed payload rate from the exact-path health probe, in bytes/second.
    # Zero means “not measured yet” and intentionally preserves the legacy
    # latency/reliability decision until real transfer evidence exists.
    throughput_bps: float = 0.0
    # Epoch timestamp of the last exact-path probe. Zero means never measured.
    last_probe_at: float = 0.0
    # None is the legacy in-memory contract (callers that construct metrics);
    # a real health snapshot always supplies explicit successful-proof time.
    last_success_at: Optional[float] = None

    def normalized(self) -> "PathMetric":
        return replace(
            self,
            path_id=str(self.path_id or "").strip(),
            exit_id=str(self.exit_id or "").strip(),
            cc=str(self.cc or "").strip().upper(),
            ip=str(self.ip or "").strip(),
            node_id=str(self.node_id or "").strip(),
            kind=str(self.kind or "").strip().lower(),
            ewma_ms=max(0.0, float(self.ewma_ms or 0.0)),
            success_rate=max(0.0, min(1.0, float(self.success_rate or 0.0))),
            consecutive_failures=max(0, int(self.consecutive_failures or 0)),
            load=max(0.0, float(self.load or 0.0)),
            throughput_bps=max(0.0, float(self.throughput_bps or 0.0)),
            last_probe_at=max(0.0, float(self.last_probe_at or 0.0)),
            last_success_at=None if self.last_success_at is None else max(0.0, float(self.last_success_at or 0.0)),
        )

    @property
    def eligible(self) -> bool:
        p = self.normalized()
        if not p.path_id or not p.exit_id or not p.cc or not p.ip or not p.node_id:
            return False
        if p.kind not in {"ru-warp-direct", "via-de"}:
            return False
        # Foreign/provider traffic originating on RU is never eligible without WARP.
        # provider_direct is retained only as backward-compatible state metadata and
        # must never upgrade an unprotected path into the routable set.
        if not p.warp_carried:
            return False
        return p.healthy and p.consecutive_failures < 2 and p.success_rate >= 0.5


def _throughput_penalty_ms(path: PathMetric) -> float:
    """Translate measured payload rate into an intuitive small-transfer cost.

    The health probe is deliberately only 64 KiB, so its absolute rate is a
    conservative slow-start sample rather than a speed-test result.  Treat it as
    relative evidence: estimate the transfer time for 128 KiB and cap the penalty
    so one bad sample can never dominate reliability forever.  Unknown throughput
    contributes no penalty, preserving backward-compatible bootstrap behaviour.
    """
    p = path.normalized()
    if p.throughput_bps <= 0.0:
        return 0.0
    representative_bytes = 128.0 * 1024.0
    return min(2500.0, representative_bytes * 1000.0 / p.throughput_bps)


def _score(path: PathMetric) -> float:
    p = path.normalized()
    # Selection balances responsiveness, stability, load and measured transfer
    # capacity.  Throughput is already EWMA-smoothed by fast_health before it
    # reaches this pure policy model.
    reliability_penalty = (1.0 - p.success_rate) * 1000.0
    failure_penalty = p.consecutive_failures * 500.0
    load_penalty = min(p.load, 100.0) * 1.5
    return (
        p.ewma_ms
        + reliability_penalty
        + failure_penalty
        + load_penalty
        + _throughput_penalty_ms(p)
    )


def path_quality_score(path: PathMetric) -> float:
    """Return the canonical QoE cost used by automatic route arbitration.

    Lower is better. This exposes the same scoring primitive used by provider
    selection so higher-level Auto logic cannot drift into a second policy.
    """
    return _score(path)


def _material_download_improvement(current: PathMetric, candidate: PathMetric) -> bool:
    """True only for strong, measured evidence worth changing a country pin."""
    cur = current.normalized()
    alt = candidate.normalized()
    if cur.throughput_bps <= 0.0 or alt.throughput_bps <= 0.0:
        return False
    # Require a meaningful bandwidth advantage in addition to the composite score.
    # This prevents latency-only jitter from rotating a healthy country session.
    if alt.throughput_bps < cur.throughput_bps * 1.35:
        return False
    current_score = _score(cur)
    candidate_score = _score(alt)
    gain = current_score - candidate_score
    return gain >= 250.0 and gain / max(current_score, 1.0) >= 0.30


def _material_interactive_improvement(
    current: PathMetric, candidate: PathMetric
) -> bool:
    """Allow a country pin to escape a persistently sluggish interactive path.

    Fast-health already EWMA-smooths the exact-path timing, so a large gap here is
    stronger evidence than one raw timeout.  We still require measured payload
    capacity and refuse candidates that sacrifice more than 25% bandwidth.  This
    keeps country affinity stable during ordinary jitter while preventing a live
    but badly delayed exit from trapping browsers for hours.
    """
    cur = current.normalized()
    alt = candidate.normalized()
    if cur.throughput_bps <= 0.0 or alt.throughput_bps <= 0.0:
        return False
    if alt.throughput_bps < cur.throughput_bps * 0.75:
        return False

    latency_gain = cur.ewma_ms - alt.ewma_ms
    if latency_gain < 180.0:
        return False
    if latency_gain / max(cur.ewma_ms, 1.0) < 0.35:
        return False

    current_score = _score(cur)
    candidate_score = _score(alt)
    score_gain = current_score - candidate_score
    return score_gain >= 150.0 and score_gain / max(current_score, 1.0) >= 0.25


def eligible_paths(paths: Iterable[PathMetric]) -> List[PathMetric]:
    out = []
    seen = set()
    for raw in paths:
        if not isinstance(raw, PathMetric):
            continue
        p = raw.normalized()
        if not p.eligible or p.path_id in seen:
            continue
        seen.add(p.path_id)
        out.append(p)
    out.sort(key=lambda p: (_score(p), p.path_id))
    return out


def choose_path(
    paths: Iterable[PathMetric],
    *,
    current_path_id: str = "",
    min_improvement_ms: float = 45.0,
    min_improvement_ratio: float = 0.18,
) -> Optional[PathMetric]:
    """Choose one path with hysteresis and current-path stickiness.

    A healthy current path survives ordinary measurement noise.  Alternative must
    improve both an absolute and relative threshold; a dead/ineligible current path
    fails over immediately.
    """
    candidates = eligible_paths(paths)
    if not candidates:
        return None
    best = candidates[0]
    current = next((p for p in candidates if p.path_id == str(current_path_id or "")), None)
    if current is None:
        return best
    if current.path_id == best.path_id:
        return current

    current_score = _score(current)
    best_score = _score(best)
    absolute_gain = current_score - best_score
    relative_gain = absolute_gain / max(current_score, 1.0)
    if absolute_gain >= max(0.0, float(min_improvement_ms)) and relative_gain >= max(
        0.0, float(min_improvement_ratio)
    ):
        return best
    return current


def choose_exact_exit_path(
    paths: Iterable[PathMetric],
    *,
    exit_id: str,
    exact_ip: str,
    current_path_id: str = "",
) -> Optional[PathMetric]:
    """Resolve exact-IP selection without ever changing exit/IP behind the user."""
    wanted_exit = str(exit_id or "").strip()
    wanted_ip = str(exact_ip or "").strip()
    if not wanted_exit or not wanted_ip:
        return None
    same_exit = [
        p
        for p in paths
        if isinstance(p, PathMetric)
        and p.exit_id == wanted_exit
        and p.ip == wanted_ip
    ]
    return choose_path(same_exit, current_path_id=current_path_id)


def choose_country_session(
    paths: Iterable[PathMetric],
    *,
    country_code: str,
    pinned_exit_id: str = "",
    current_path_id: str = "",
) -> Tuple[Optional[PathMetric], str]:
    """Choose a country exit and return `(path, exit_id_to_pin)`.

    A healthy pinned exit remains sticky across ordinary latency/throughput noise.
    It may be re-pinned inside the SAME country when smoothed measurements prove a
    materially better download path or a dramatically more responsive interactive
    path without a large bandwidth sacrifice.  A dead pin still fails over immediately.
    No cross-country fallback occurs here.
    """
    cc = str(country_code or "").strip().upper()
    if len(cc) != 2 or not cc.isalpha():
        return None, ""
    country = [p for p in paths if isinstance(p, PathMetric) and p.cc.upper() == cc]
    pin = str(pinned_exit_id or "").strip()
    if pin:
        pinned = [p for p in country if p.exit_id == pin]
        chosen = choose_path(pinned, current_path_id=current_path_id)
        if chosen is not None:
            # Country mode is allowed to move to another IP, but only on strong
            # smoothed QoE evidence. Exact-IP mode never enters this branch.
            best_country = choose_path(country)
            if (
                best_country is not None
                and best_country.exit_id != pin
                and (
                    _material_download_improvement(chosen, best_country)
                    or _material_interactive_improvement(chosen, best_country)
                )
            ):
                return best_country, best_country.exit_id
            return chosen, pin

    healthy = eligible_paths(country)
    if not healthy:
        return None, pin
    # Pick the best path globally, then pin the owning exit.  Subsequent calls stay
    # on that exit until it actually becomes unavailable.
    chosen = choose_path(healthy)
    assert chosen is not None
    return chosen, chosen.exit_id


def update_ewma(previous_ms: Optional[float], sample_ms: float, *, alpha: float = 0.25) -> float:
    sample = max(0.0, float(sample_ms))
    if previous_ms is None:
        return sample
    a = max(0.01, min(1.0, float(alpha)))
    return a * sample + (1.0 - a) * max(0.0, float(previous_ms))
