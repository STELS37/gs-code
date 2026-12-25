#!/usr/bin/env python3
"""Resolve physical release replicas from the canonical MyVPN topology.

Output is shell-friendly TSV: ``node_id|public_address|mode``.  ``canonical``
means the node serves the single public hostname with its TLS certificate;
``physical`` is an infrastructure-only replica verified by its local vhost.
No client-facing hostname or physical address is generated here.
"""

from __future__ import annotations

import argparse
import ipaddress
import json
from pathlib import Path


def _is_control(roles: set[str]) -> bool:
    return any(role == "control" or role.startswith("control-") for role in roles)


def resolve_targets(topology: dict, scope: str = "all") -> list[tuple[str, str, str]]:
    if topology.get("schema") != "myvpn-topology/v1":
        raise ValueError("unsupported topology schema")
    if scope not in {"all", "canonical"}:
        raise ValueError(f"unsupported release target scope: {scope}")
    rows: list[tuple[int, int, str, str, str]] = []
    seen_ids: set[str] = set()
    seen_addresses: set[tuple[str, str]] = set()
    for raw in topology.get("nodes") or []:
        if not isinstance(raw, dict):
            continue
        node_id = str(raw.get("node_id") or "").strip()
        address = str(raw.get("public_address") or "").strip()
        region = str(raw.get("region") or "").upper()
        roles = {str(value) for value in (raw.get("roles") or [])}
        caps = raw.get("capabilities") or {}
        if not node_id or not address or node_id in seen_ids:
            if node_id in seen_ids:
                raise ValueError(f"duplicate node_id: {node_id}")
            continue
        # A release target must be an authenticated RU control origin or an
        # egress/release replica.  Merely having a public address is not enough.
        if region == "RU" and _is_control(roles):
            mode = "canonical"
            class_rank = 0
        elif (
            scope == "all"
            and (
                "egress" in roles
                or "proxy-writer" in roles
                or bool(caps.get("release_replica"))
            )
        ):
            mode = "physical"
            class_rank = 1
        else:
            continue
        try:
            ipaddress.ip_address(address)
        except ValueError as exc:
            raise ValueError(f"{node_id}: public_address must be an IP address") from exc
        if (address, mode) in seen_addresses:
            raise ValueError(f"duplicate release address/mode: {address}/{mode}")
        seen_ids.add(node_id)
        seen_addresses.add((address, mode))
        rows.append((class_rank, int(raw.get("priority") or 1000), node_id, address, mode))
    if not any(row[4] == "canonical" for row in rows):
        raise ValueError("topology has no RU canonical release origin")
    return [(node_id, address, mode) for _, _, node_id, address, mode in sorted(rows)]


def resolve_ssh_address(topology: dict, public_address: str) -> str:
    """Use the same registered replica through its private management transport."""
    matches = [row for row in resolve_targets(topology) if row[1] == public_address]
    if len(matches) != 1:
        raise ValueError("SSH destination is not one unambiguous release replica")
    node_id = matches[0][0]
    node = next(row for row in topology["nodes"] if row.get("node_id") == node_id)
    overlay = str(node.get("overlay_address") or "").strip()
    if not overlay:
        return public_address
    # Only the transport address changes. The caller pins SSH host identity to
    # the original public address, independently of the private network path.
    return str(ipaddress.ip_address(overlay))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--topology", default="/etc/myvpn/topology_runtime.json")
    parser.add_argument("--scope", choices=("all", "canonical"), default="all")
    parser.add_argument("--ssh-address", help="resolve one registered replica's administrative transport")
    args = parser.parse_args()
    topology = json.loads(Path(args.topology).read_text(encoding="utf-8"))
    if args.ssh_address:
        print(resolve_ssh_address(topology, args.ssh_address))
        return 0
    for node_id, address, mode in resolve_targets(topology, args.scope):
        print(f"{node_id}|{address}|{mode}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
