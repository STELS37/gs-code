#!/bin/sh
set -eu

DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
ROOT="$(CDPATH= cd -- "$DIR/../.." && pwd)"
RT_DIR="$ROOT/selfhost-pure-gs/runtime"

TMP1="$(mktemp -d)"
TMP2="$(mktemp -d)"
NEG="$(mktemp -d)"
trap 'rm -rf "$TMP1" "$TMP2" "$NEG"' EXIT HUP INT TERM

build_one() {
  _work="$1"
  as --64 "$RT_DIR/gs_rt_fs.s" -o "$_work/gs_rt_fs.o"
  gcc -c -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone -Os \
    -Wall -Wextra -Werror \
    "$DIR/gs_nofollow_audit.c" -o "$_work/gs_nofollow_audit.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$_work/gs_nofollow_audit.o" "$_work/gs_rt_fs.o" \
    -o "$_work/gs_nofollow_audit.elf"
}

build_one "$TMP1"
build_one "$TMP2"
H1="$(sha256sum "$TMP1/gs_nofollow_audit.elf" | cut -d' ' -f1)"
H2="$(sha256sum "$TMP2/gs_nofollow_audit.elf" | cut -d' ' -f1)"
[ "$H1" = "$H2" ] || { echo "DET=false ($H1 != $H2)" >&2; exit 1; }

cp -f "$TMP1/gs_nofollow_audit.elf" "$DIR/gs_nofollow_audit.elf"
chmod 0755 "$DIR/gs_nofollow_audit.elf"

INTERP_CNT="$(readelf -l "$DIR/gs_nofollow_audit.elf" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -l "$DIR/gs_nofollow_audit.elf" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$DIR/gs_nofollow_audit.elf" | grep -c '(NEEDED)' || true)"
[ "$INTERP_CNT" = "0" ] && [ "$DYN_CNT" = "0" ] && [ "$NEEDED_CNT" = "0" ] || {
  echo "FAIL: gs_nofollow_audit.elf is not zero-libc static!" >&2; exit 1;
}
SZ="$(wc -c < "$DIR/gs_nofollow_audit.elf" | tr -d ' ')"
echo "TARGET=gs_nofollow_audit DET=true sha256=$H1 INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT size=$SZ"

# Negative test 1: unguarded openat read call MUST fail closed
cat > "$NEG/bad.c" << 'EOF'
int f(const char *p) {
    int fd = gs_sys_openat(AT_FDCWD, p, O_RDONLY | O_CLOEXEC, 0);
    return fd;
}
EOF
if env -i PATH="" "$DIR/gs_nofollow_audit.elf" --dir "$NEG" >/dev/null 2>&1; then
  echo "NEG1_FAIL: unguarded openat was not rejected!" >&2
  exit 1
fi
echo "NEG1_PASS: unguarded openat rejected"

# Negative test 2: symlinked .c file containing bad openat must be skipped/not followed
rm -f "$NEG/bad.c"
cat > "$TMP1/real_bad.c" << 'EOF'
int f(const char *p) {
    int fd = gs_sys_openat(AT_FDCWD, p, O_RDONLY | O_CLOEXEC, 0);
    return fd;
}
EOF
ln -s "$TMP1/real_bad.c" "$NEG/link.c"
SYM_OUT="$(env -i PATH="" "$DIR/gs_nofollow_audit.elf" --dir "$NEG")"
case "$SYM_OUT" in
  *"files=0 violations=0"*) echo "NEG2_PASS: symlink not followed ($SYM_OUT)" ;;
  *) echo "NEG2_FAIL: unexpected symlink handling ($SYM_OUT)" >&2; exit 1 ;;
esac

# Full repo scan
env -i PATH="" "$DIR/gs_nofollow_audit.elf" "$ROOT"

(
  cd "$DIR"
  sha256sum build_and_test.sh gs_nofollow_audit.c gs_nofollow_audit.elf > SHA256SUMS
)
echo "GS_NOFOLLOW_AUDIT_BUILD_AND_TEST=PASS"
