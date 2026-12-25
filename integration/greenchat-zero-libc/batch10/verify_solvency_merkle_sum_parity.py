#!/usr/bin/env python3
"""Differential parity + negative fail-closed suite for gs_greenchat_solvency_merkle_sum.elf.

Compares the standalone zero-libc ELF64 binary (invoked with env -i PATH="")
against an exact Python oracle matching server/src/core/solvency_merkle_sum.ts.
"""
import hashlib
import json
import os
import random
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_solvency_merkle_sum.elf")

LEAF_DOMAIN = "GREENCHAT-SOLVENCY-LIABILITY-LEAF-V1"
NODE_DOMAIN = "GREENCHAT-SOLVENCY-LIABILITY-NODE-V1"
UNARY_DOMAIN = "GREENCHAT-SOLVENCY-LIABILITY-UNARY-V1"
EMPTY_DOMAIN = "GREENCHAT-SOLVENCY-LIABILITY-EMPTY-V1"
COMMITMENT_DOMAIN = "GREENCHAT-SOLVENCY-COMMITMENT-V1"


def sha256_domain(domain: str, body: dict) -> str:
    payload = domain + "\n" + json.dumps(body, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def leaf_node(asset_id: str, leaf_commitment: str, amount_nano: int) -> dict:
    return {
        "hash": sha256_domain(
            LEAF_DOMAIN,
            {
                "version": 1,
                "asset_id": asset_id,
                "leaf_commitment": leaf_commitment,
                "amount_nano": str(amount_nano),
            },
        ),
        "sum": amount_nano,
    }


def binary_node(left: dict, right: dict) -> dict:
    return {
        "hash": sha256_domain(
            NODE_DOMAIN,
            {
                "left_hash": left["hash"],
                "left_sum_nano": str(left["sum"]),
                "right_hash": right["hash"],
                "right_sum_nano": str(right["sum"]),
            },
        ),
        "sum": left["sum"] + right["sum"],
    }


def unary_node(child: dict) -> dict:
    return {
        "hash": sha256_domain(
            UNARY_DOMAIN,
            {
                "child_hash": child["hash"],
                "child_sum_nano": str(child["sum"]),
            },
        ),
        "sum": child["sum"],
    }


def empty_node(asset_id: str) -> dict:
    return {
        "hash": sha256_domain(EMPTY_DOMAIN, {"version": 1, "asset_id": asset_id}),
        "sum": 0,
    }


def commitment_hash(snapshot_id: str, asset_id: str, head: str, root: dict, leaf_count: int) -> str:
    return sha256_domain(
        COMMITMENT_DOMAIN,
        {
            "version": 1,
            "snapshot_id": snapshot_id,
            "asset_id": asset_id,
            "ledger_audit_head": head,
            "liability_root": root["hash"],
            "total_liabilities_nano": str(root["sum"]),
            "leaf_count": leaf_count,
        },
    )


def build_tree(snapshot_id: str, asset_id: str, head: str, leaves_in: list):
    leaves = sorted(leaves_in, key=lambda x: x[0])
    if not leaves:
        root = empty_node(asset_id)
        return leaves, [[root]], root, commitment_hash(snapshot_id, asset_id, head, root, 0)
    layers = [[leaf_node(asset_id, lc, amt) for lc, amt in leaves]]
    while len(layers[-1]) > 1:
        cur = layers[-1]
        nxt = []
        for i in range(0, len(cur), 2):
            nxt.append(binary_node(cur[i], cur[i + 1]) if i + 1 < len(cur) else unary_node(cur[i]))
        layers.append(nxt)
    root = layers[-1][0]
    return leaves, layers, root, commitment_hash(snapshot_id, asset_id, head, root, len(leaves))


def proof_args(snapshot_id: str, asset_id: str, head: str, leaves, layers, root, ch, leaf_idx: int) -> list:
    steps = []
    idx = leaf_idx
    for lvl in range(len(layers) - 1):
        nodes = layers[lvl]
        if idx % 2 == 1:
            sib = nodes[idx - 1]
            steps.append(f"l:{sib['hash']}:{sib['sum']}")
        elif idx + 1 < len(nodes):
            sib = nodes[idx + 1]
            steps.append(f"r:{sib['hash']}:{sib['sum']}")
        else:
            steps.append("u")
        idx //= 2
    lc, amt = leaves[leaf_idx]
    return [
        "--verify",
        snapshot_id,
        asset_id,
        head,
        root["hash"],
        str(root["sum"]),
        str(len(leaves)),
        str(leaf_idx),
        ch,
        lc,
        str(amt),
        str(len(steps)),
        *steps,
    ]


def run_elf(args: list):
    proc = subprocess.run([ELF] + args, env={"PATH": ""}, capture_output=True, text=True, check=False)
    try:
        obj = json.loads(proc.stdout.strip())
    except Exception as exc:
        raise AssertionError(f"invalid JSON from ELF (rc={proc.returncode}): {proc.stdout!r} err={proc.stderr!r}") from exc
    return proc.returncode, obj


def h(s: str) -> str:
    return hashlib.sha256(s.encode("utf-8")).hexdigest()


def main():
    passed = 0

    # 1. Empty commitment parity (5 assets)
    for idx in range(5):
        snap = f"snap-empty-{idx}"
        asset = f"GUSD:mainnet/v{idx + 1}"
        head = h(f"head-empty-{idx}")
        en = empty_node(asset)
        ch = commitment_hash(snap, asset, head, en, 0)
        rc, out = run_elf(["--empty", snap, asset, head])
        assert rc == 0 and out["ok"] is True
        assert out["liability_root"] == en["hash"]
        assert out["total_liabilities_nano"] == "0"
        assert out["leaf_count"] == 0
        assert out["commitment_hash"] == ch
        passed += 1

    # 2. Single-leaf, 2-leaf, 3-leaf (unary), 5-leaf (multi-unary), 7-leaf, 8-leaf, 13-leaf trees
    snap = "snap-2026-12-25T13:45:00Z"
    asset = "GUSD:mainnet/v1"
    head = h("ledger-audit-head-batch10")
    for n in [1, 2, 3, 5, 7, 8, 13]:
        leaves_in = [(h(f"leaf-{n}-{i}"), (i + 1) * 1000000007) for i in range(n)]
        leaves, layers, root, ch = build_tree(snap, asset, head, leaves_in)
        for i in range(n):
            args = proof_args(snap, asset, head, leaves, layers, root, ch, i)
            rc, out = run_elf(args)
            assert rc == 0 and out["ok"] is True, f"n={n} i={i} failed: {out}"
            assert out["computed_root"] == root["hash"]
            assert out["computed_total_liabilities_nano"] == str(root["sum"])
            assert out["computed_commitment_hash"] == ch
            passed += 1

    # 3. Huge >128-bit decimal sums (up to 90 digits, matching MAX_AMOUNT_DIGITS=100)
    big_leaves = [
        (h("big-0"), int("9" * 45)),
        (h("big-1"), int("1" + "0" * 45)),
        (h("big-2"), int("7" * 60)),
    ]
    leaves, layers, root, ch = build_tree(snap, "BTC:mainnet/v1", head, big_leaves)
    for i in range(len(leaves)):
        rc, out = run_elf(proof_args(snap, "BTC:mainnet/v1", head, leaves, layers, root, ch, i))
        assert rc == 0 and out["ok"] is True
        assert out["computed_total_liabilities_nano"] == str(root["sum"])
        passed += 1

    # 4. Deterministic fuzz: 64 random trees (size 1..16)
    rng = random.Random(0xB10C0575)
    for t in range(64):
        sz = rng.randint(1, 16)
        leaves_in = [(h(f"fuzz-{t}-{i}"), rng.randint(1, 10**24)) for i in range(sz)]
        leaves, layers, root, ch = build_tree(f"snap-fuzz-{t}", "GCOIN:prod/v1", h(f"head-{t}"), leaves_in)
        pick = rng.randrange(sz)
        rc, out = run_elf(proof_args(f"snap-fuzz-{t}", "GCOIN:prod/v1", h(f"head-{t}"), leaves, layers, root, ch, pick))
        assert rc == 0 and out["ok"] is True, f"fuzz {t} failed: {out}"
        assert out["computed_root"] == root["hash"]
        assert out["computed_total_liabilities_nano"] == str(root["sum"])
        assert out["computed_commitment_hash"] == ch
        passed += 1

    # 5. Negative fail-closed tests (15 distinct invalid conditions)
    base_leaves, base_layers, base_root, base_ch = build_tree(
        snap, asset, head, [(h("neg-0"), 100), (h("neg-1"), 200), (h("neg-2"), 300)]
    )
    base_args = proof_args(snap, asset, head, base_leaves, base_layers, base_root, base_ch, 0)

    def clone_mod(idx, val):
        a = list(base_args)
        a[idx] = val
        return a

    neg_cases = [
        ("missing_cmd", []),
        ("unknown_cmd", ["--bogus"]),
        ("missing_args", ["--verify", snap]),
        ("bad_snapshot_id", clone_mod(1, "-invalid")),
        ("bad_asset_id", clone_mod(2, "bad asset")),
        ("bad_head_upper", clone_mod(3, base_args[3].upper())),
        ("bad_root_short", clone_mod(4, "abcd")),
        ("bad_total_leadzero", clone_mod(5, "0100")),
        ("bad_leaf_count_zero", clone_mod(6, "0")),
        ("bad_leaf_index_oob", clone_mod(7, "3")),
        ("bad_leaf_amount_zero", clone_mod(10, "0")),
        ("tampered_root", clone_mod(4, h("wrong-root"))),
        ("tampered_total", clone_mod(5, "601")),
        ("tampered_commit", clone_mod(8, h("wrong-commit"))),
        ("path_too_short", clone_mod(11, "1")[:-1]),
        ("path_too_long", base_args[:-1] + [base_args[-1], "u"]),
    ]
    # Update path_len for path_too_long
    neg_cases[-1][1][11] = str(int(base_args[11]) + 1)

    for label, args in neg_cases:
        rc, out = run_elf(args)
        assert rc != 0 and out["ok"] is False, f"negative case {label} unexpectedly succeeded: rc={rc} out={out}"
        passed += 1

    print(f"GREENCHAT_SOLVENCY_MERKLE_SUM_PARITY_PASS={passed}/{passed}")


if __name__ == "__main__":
    main()
