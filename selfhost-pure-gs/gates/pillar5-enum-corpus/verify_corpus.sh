#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
BUILD="$ROOT/scripts/gs-build.sh"
FLAGS="--ordinal -1 --regions 2 --scalars 1 --region-result --geo 8,8,0,0,0,0,0,0"

for name in enum_region_transport enum_billing_state enum_ecs_archetype; do
  gs="$DIR/$name.gs"
  elf="$DIR/$name.elf"
  tmp2="$(mktemp /tmp/p5_enum_${name}_XXXXXX.elf)"

  sh "$BUILD" "$gs" "$elf" $FLAGS >/dev/null
  sh "$BUILD" "$gs" "$tmp2" $FLAGS >/dev/null

  h1="$(sha256sum "$elf" | awk '{print $1}')"
  h2="$(sha256sum "$tmp2" | awk '{print $1}')"
  rm -f "$tmp2"
  test "$h1" = "$h2" || { echo "NONDET $name: $h1 != $h2" >&2; exit 1; }

  ni="$(readelf -lW "$elf" | grep -c 'INTERP' || true)"
  nd="$(readelf -SW "$elf" | grep -c '\.dynamic' || true)"
  nn="$(readelf -dW "$elf" 2>/dev/null | grep -c 'NEEDED' || true)"
  test "$ni" = "0" && test "$nd" = "0" && test "$nn" = "0" || {
    echo "NOT_STATIC $name: INTERP=$ni DYN_SEC=$nd NEEDED=$nn" >&2; exit 1;
  }
  sz="$(stat -c%s "$elf")"
  echo "BUILT $name.elf size=$sz det=true static=ok sha256=${h1:0:16}"
done

python3 - "$DIR" << 'PYEOF'
import os, struct, subprocess, sys

d = sys.argv[1]
passed = 0
failed = 0

def run_elf(name, args, mode=0):
    elf = os.path.join(d, f"{name}.elf")
    a = list(args) + [0] * (8 - len(args))
    inp = struct.pack("<qqq", 8, 8, mode) + struct.pack("<8i", *a[:8]) + struct.pack("<8i", *([0] * 8))
    p = subprocess.run([elf], input=inp, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""})
    assert p.returncode == 0, f"{name} rc={p.returncode}"
    assert len(p.stdout) == 32, f"{name} len={len(p.stdout)}"
    return struct.unpack("<8i", p.stdout)[:3]

def chk(label, got, exp):
    global passed, failed
    if got == exp:
        passed += 1
    else:
        failed += 1
        print(f"FAIL {label}: got={got} exp={exp}", file=sys.stderr)

# 1. enum_region_transport (4 variants + unknown -1/4/99)
for st, ev, exp in [
    (0, 0, (1, 1, 0)),
    (0, 3, (1, 0, 0)),
    (1, 1, (1, 2, 1500)),
    (1, 2, (1, 3, 1500)),
    (2, 2, (1, 3, 9000)),
    (3, 3, (1, 0, 4096)),
    (-1, 0, (-1, -1, -1)),
    (4, 0, (-1, -1, -1)),
    (99, 0, (-1, -1, -1)),
]:
    chk(f"transport({st},{ev})", run_elf("enum_region_transport", [st, ev], 0), exp)
chk("transport_bad_ev", run_elf("enum_region_transport", [0, 2], 1), (-1, -1, 0))

# 2. enum_billing_state (5 variants + unknown -1/5/42)
for st, act, exp in [
    (0, 0, (1, 1, 0)),
    (1, 1, (1, 2, 50)),
    (2, 2, (1, 3, 125)),
    (2, 3, (1, 4, 125)),
    (3, 3, (1, 4, 250)),
    (4, 0, (1, -1, 0)),
    (-1, 0, (-1, -1, -1)),
    (5, 0, (-1, -1, -1)),
    (42, 0, (-1, -1, -1)),
]:
    chk(f"billing({st},{act})", run_elf("enum_billing_state", [st, act], 0), exp)
chk("billing_bad_trans", run_elf("enum_billing_state", [4, 0], 1), (-1, -1, 0))

# 3. enum_ecs_archetype (6 variants + unknown -1/6/999)
for arch, exp in [
    (0, (1, 1, 0)),
    (1, (1, 15, 10)),
    (2, (1, 7, 20)),
    (3, (1, 9, 15)),
    (4, (1, 17, 5)),
    (5, (1, 3, 1)),
    (-1, (-1, -1, -1)),
    (6, (-1, -1, -1)),
    (999, (-1, -1, -1)),
]:
    chk(f"ecs({arch})", run_elf("enum_ecs_archetype", [arch], 0), exp)

print(f"P5_ENUM_CORPUS_VERIFY PASS={passed} FAIL={failed}")
sys.exit(0 if failed == 0 else 1)
PYEOF

(cd "$DIR" && sha256sum enum_region_transport.gs enum_region_transport.elf enum_billing_state.gs enum_billing_state.elf enum_ecs_archetype.gs enum_ecs_archetype.elf verify_corpus.sh > SHA256SUMS && sha256sum -c SHA256SUMS)
