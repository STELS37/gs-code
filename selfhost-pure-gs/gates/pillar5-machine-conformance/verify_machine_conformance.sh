#!/usr/bin/env sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$DIR/../../.." && pwd)"
BUILD="$REPO_ROOT/scripts/gs-build.sh"

cd "$REPO_ROOT"

build_det() {
  src="$1"
  out="$2"
  tmp_a="/tmp/gs_p5_mc_a_$$.elf"
  tmp_b="/tmp/gs_p5_mc_b_$$.elf"
  sh "$BUILD" "$src" "$tmp_a" --ordinal -1 --regions 2 --scalars 1 --region-result --geo 8,8,0,0,0,0,0,0 >/dev/null
  sh "$BUILD" "$src" "$tmp_b" --ordinal -1 --regions 2 --scalars 1 --region-result --geo 8,8,0,0,0,0,0,0 >/dev/null
  ha="$(sha256sum "$tmp_a" | awk '{print $1}')"
  hb="$(sha256sum "$tmp_b" | awk '{print $1}')"
  if [ "$ha" != "$hb" ]; then
    echo "DET_FAIL $src $ha != $hb" >&2
    rm -f "$tmp_a" "$tmp_b"
    exit 1
  fi
  mv "$tmp_a" "$out"
  rm -f "$tmp_b"
  interp="$(readelf -l "$out" 2>/dev/null | grep -c 'INTERP' || true)"
  dyn="$(readelf -S "$out" 2>/dev/null | grep -c 'DYNAMIC' || true)"
  needed="$(readelf -d "$out" 2>/dev/null | grep -c 'NEEDED' || true)"
  if [ "$interp" != "0" ] || [ "$dyn" != "0" ] || [ "$needed" != "0" ]; then
    echo "ELF_HYGIENE_FAIL $out INTERP=$interp DYN_SEC=$dyn NEEDED=$needed" >&2
    exit 1
  fi
  echo "BUILT $out DET=true INTERP=$interp DYN_SEC=$dyn NEEDED=$needed SHA256=$ha"
}

build_det "$DIR/machine_static_verifier.gs" "$DIR/machine_static_verifier.elf"
build_det "$DIR/machine_step_lowered.gs" "$DIR/machine_step_lowered.elf"

python3 - "$DIR" << 'PY'
import os, struct, subprocess, sys
from collections import deque

d = sys.argv[1]
ver_elf = os.path.join(d, "machine_static_verifier.elf")
step_elf = os.path.join(d, "machine_step_lowered.elf")

def call_elf(elf, mode, args):
    a = list(args) + [0] * (8 - len(args))
    inp = struct.pack("<qqq", 8, 8, mode) + struct.pack("<8i", *a) + struct.pack("<8i", *([0] * 8))
    p = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    if p.returncode != 0:
        raise RuntimeError(f"elf failed rc={p.returncode} stderr={p.stderr!r}")
    if len(p.stdout) != 32:
        raise RuntimeError(f"unexpected stdout len={len(p.stdout)}")
    return list(struct.unpack("<8i", p.stdout))

def bfs_masks(n_states, initial, edges):
    adj = {i: [] for i in range(n_states)}
    out_mask = 0
    for s, _e, t in edges:
        if 0 <= s < n_states:
            out_mask |= (1 << s)
            adj[s].append(t)
    reach_mask = 0
    if 0 <= initial < n_states:
        q = deque([initial])
        reach_mask |= (1 << initial)
        while q:
            u = q.popleft()
            for v in adj.get(u, []):
                if 0 <= v < n_states and not (reach_mask & (1 << v)):
                    reach_mask |= (1 << v)
                    q.append(v)
    return reach_mask, out_mask

passed = 0
failed = 0

def check(name, got, want):
    global passed, failed
    if got == want:
        passed += 1
    else:
        failed += 1
        print(f"FAIL {name}: got={got} want={want}", file=sys.stderr)

# Valid machines
vpn_edges = [
    (0, 0, 1), (0, 3, 3),
    (1, 1, 2), (1, 2, 0), (1, 3, 3), (1, 4, 0),
    (2, 2, 1), (2, 3, 3), (2, 4, 1),
]
vr, vo = bfs_masks(4, 0, vpn_edges)
check("vpn_valid_full", call_elf(ver_elf, 0, [4, 0, 1 << 3, vr, vo, 0, 0, 0])[:2], [0, 0])
check("vpn_valid_bfs", call_elf(ver_elf, 1, [4, 0, 1 << 3, vr, vo, 1, 1, 1])[:2], [0, 0])

bill_edges = [
    (0, 0, 1), (0, 4, 4),
    (1, 1, 2), (1, 2, 0), (1, 4, 4),
    (2, 3, 3),
]
br, bo = bfs_masks(5, 0, bill_edges)
check("bill_valid_full", call_elf(ver_elf, 0, [5, 0, (1 << 3) | (1 << 4), br, bo, 0, 0, 0])[:2], [0, 0])
check("bill_valid_bfs", call_elf(ver_elf, 1, [5, 0, (1 << 3) | (1 << 4), br, bo, 1, 1, 1])[:2], [0, 0])

# Negative machines catching every rule -501..-507
check("neg_501_unknown_sym", call_elf(ver_elf, 0, [4, 0, 1 << 3, vr, vo, 0, 0, 1])[0], -501)
check("neg_502_bad_init_neg", call_elf(ver_elf, 0, [4, -1, 1 << 3, vr, vo, 0, 0, 0])[0], -502)
check("neg_502_bad_init_oob", call_elf(ver_elf, 0, [4, 4, 1 << 3, vr, vo, 0, 0, 0])[0], -502)
check("neg_503_ambig_edge", call_elf(ver_elf, 0, [4, 0, 1 << 3, vr, vo, 1, 0, 0])[0], -503)

# Unreachable state 3
ur, uo = bfs_masks(4, 0, [(0, 0, 1), (1, 1, 2), (2, 2, 0)])
check("neg_504_unreachable_full", call_elf(ver_elf, 0, [4, 0, 1 << 3, ur, uo, 0, 0, 0])[0], -504)
check("neg_504_unreachable_bfs", call_elf(ver_elf, 1, [4, 0, 1 << 3, ur, uo, 0, 0, 0])[0], -504)

# Deadlock state 2 (non-terminal with no outgoing edge)
dr, do = bfs_masks(4, 0, [(0, 0, 1), (1, 1, 2), (0, 3, 3)])
check("neg_505_deadlock_full", call_elf(ver_elf, 0, [4, 0, 1 << 3, dr, do, 0, 0, 0])[0], -505)
check("neg_505_deadlock_bfs", call_elf(ver_elf, 1, [4, 0, 1 << 3, dr, do, 0, 0, 0])[0], -505)

# Terminal state 3 with outgoing edge
tr, to = bfs_masks(4, 0, vpn_edges + [(3, 0, 0)])
check("neg_506_terminal_out_full", call_elf(ver_elf, 0, [4, 0, 1 << 3, tr, to, 0, 0, 0])[0], -506)
check("neg_506_terminal_out_bfs", call_elf(ver_elf, 1, [4, 0, 1 << 3, tr, to, 0, 0, 0])[0], -506)

# Impure guard
check("neg_507_impure_guard", call_elf(ver_elf, 0, [4, 0, 1 << 3, vr, vo, 0, 1, 0])[0], -507)

# Exhaustive step tests
vpn_map = {(s, e): t for s, e, t in vpn_edges}
for st in range(4):
    for ev in range(5):
        want = vpn_map.get((st, ev), -1)
        got = call_elf(step_elf, 0, [st, ev])
        want_term = 1 if want == 3 else 0
        want_ok = 1 if want >= 0 else 0
        check(f"vpn_step_{st}_{ev}", got[:3], [want, want_term, want_ok])

bill_map = {(s, e): t for s, e, t in bill_edges}
for st in range(5):
    for ev in range(5):
        want = bill_map.get((st, ev), -1)
        got = call_elf(step_elf, 1, [st, ev])
        want_term = 1 if want in (3, 4) else 0
        want_ok = 1 if want >= 0 else 0
        check(f"bill_step_{st}_{ev}", got[:3], [want, want_term, want_ok])

# Out-of-range fail-closed checks
check("step_oob_mode", call_elf(step_elf, 2, [0, 0])[:3], [-1, 0, 0])
check("step_oob_state", call_elf(step_elf, 0, [99, 0])[:3], [-1, 0, 0])
check("step_oob_event", call_elf(step_elf, 1, [0, 99])[:3], [-1, 0, 0])

print(f"P5_MACHINE_CONFORMANCE_VERIFY PASS={passed} FAIL={failed}")
if failed:
    sys.exit(1)
PY

(
  cd "$DIR"
  sha256sum machine_static_verifier.gs machine_static_verifier.elf machine_step_lowered.gs machine_step_lowered.elf verify_machine_conformance.sh > SHA256SUMS
  sha256sum -c SHA256SUMS
)
