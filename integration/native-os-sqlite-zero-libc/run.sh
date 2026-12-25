#!/bin/sh
# Zero-libc unit & real-kernel syscall smoke suite for std/os-fs and std/sqlite-ro.
# Pure-POSIX driver; zero Python/Node/libsqlite3 in the runtime probe.
set -eu

DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=$(CDPATH= cd -- "$DIR/../.." && pwd)
GATE="$DIR/os_sqlite_ro_gate.elf"
PROBE="$DIR/probe_os_sqlite.elf"

# 1. Rebuild gate from std/os-fs + std/sqlite-ro if missing
if [ ! -x "$GATE" ]; then
  "$ROOT/scripts/gs-build.sh" "$DIR/os_sqlite_ro_gate.gs" "$GATE" --regions 0 --scalars 8 --scalar-result
fi

# 2. Verify zero-libc ELF64 invariants
for b in "$GATE" "$PROBE"; do
  [ -x "$b" ] || { echo "MISSING_ELF=$b" >&2; exit 2; }
  i=$(readelf -l "$b" | grep -c 'INTERP' || true)
  d=$(readelf -l "$b" | grep -c 'DYNAMIC' || true)
  n=$(readelf -d "$b" | grep -c 'NEEDED' || true)
  [ "$i" -eq 0 ] && [ "$d" -eq 0 ] && [ "$n" -eq 0 ] || {
    echo "NOT_ZERO_LIBC=$b INTERP=$i DYNAMIC=$d NEEDED=$n" >&2
    exit 1
  }
done

# 3. Verify SHA256SUMS if present
if [ -r "$DIR/SHA256SUMS" ]; then
  (cd "$DIR" && sha256sum -c SHA256SUMS >/dev/null)
fi

# 4. Run real-kernel syscall & SQLite3 v3 header probe on synthetic /tmp fixture
TMP=$(mktemp -d /tmp/gs-os-sqlite-test.XXXXXX)
trap 'rm -rf "$TMP"' EXIT

printf 'readonly-fixture\n' > "$TMP/ro.txt"
chmod 0444 "$TMP/ro.txt"
printf 'writable-fixture\n' > "$TMP/rw.txt"
chmod 0644 "$TMP/rw.txt"
ln -s "$TMP/ro.txt" "$TMP/ro.link"
: > "$TMP/lock.file"

# Synthetic valid SQLite3 v3 DB (only fixture creation uses sqlite3; probe reads raw bytes)
sqlite3 "$TMP/test.sqlite3" "CREATE TABLE q(id INTEGER PRIMARY KEY, state TEXT); INSERT INTO q VALUES (1,'pending'),(2,'submitted');"
printf 'NOT-A-SQLITE-DB-012345678901234567890123456789012345678901234567890123456789012345678901234567890123456789' > "$TMP/bad.sqlite3"

"$PROBE" "$GATE" "$TMP/ro.txt" "$TMP/rw.txt" "$TMP/ro.link" "$TMP/lock.file" "$TMP" "$TMP/test.sqlite3" "$TMP/bad.sqlite3"
echo "OS_SQLITE_RO_SUITE=PASS"
