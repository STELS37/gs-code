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
    "$DIR/gs_zero_libc_sec_gate.c" -o "$_work/gs_zero_libc_sec_gate.o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start \
    "$_work/gs_zero_libc_sec_gate.o" "$_work/gs_rt_fs.o" \
    -o "$_work/gs_zero_libc_sec_gate.elf"
}

build_one "$TMP1"
build_one "$TMP2"
H1="$(sha256sum "$TMP1/gs_zero_libc_sec_gate.elf" | cut -d' ' -f1)"
H2="$(sha256sum "$TMP2/gs_zero_libc_sec_gate.elf" | cut -d' ' -f1)"
[ "$H1" = "$H2" ] || { echo "DET=false ($H1 != $H2)" >&2; exit 1; }

cp -f "$TMP1/gs_zero_libc_sec_gate.elf" "$DIR/gs_zero_libc_sec_gate.elf"
chmod 0755 "$DIR/gs_zero_libc_sec_gate.elf"

INTERP_CNT="$(readelf -l "$DIR/gs_zero_libc_sec_gate.elf" | grep -c 'INTERP' || true)"
DYN_CNT="$(readelf -l "$DIR/gs_zero_libc_sec_gate.elf" | grep -c 'DYNAMIC' || true)"
NEEDED_CNT="$(readelf -d "$DIR/gs_zero_libc_sec_gate.elf" | grep -c '(NEEDED)' || true)"
[ "$INTERP_CNT" = "0" ] && [ "$DYN_CNT" = "0" ] && [ "$NEEDED_CNT" = "0" ] || {
  echo "FAIL: gs_zero_libc_sec_gate.elf is not zero-libc static!" >&2; exit 1;
}
SZ="$(wc -c < "$DIR/gs_zero_libc_sec_gate.elf" | tr -d ' ')"
echo "TARGET=gs_zero_libc_sec_gate DET=true sha256=$H1 INTERP=$INTERP_CNT DYN_SEC=$DYN_CNT NEEDED=$NEEDED_CNT size=$SZ"

# Negative test 1: socket() without SOCK_CLOEXEC MUST fail closed
rm -f "$NEG"/*.c
printf 'int f(void) { return gs_sys_socket(2, 1, 0); }\n' > "$NEG/neg_sock.c"
if env -i PATH="" "$DIR/gs_zero_libc_sec_gate.elf" --dir "$NEG" >/dev/null 2>&1; then
  echo "NEG1_FAIL: socket without SOCK_CLOEXEC was not rejected!" >&2; exit 1
fi
echo "NEG1_PASS: socket without SOCK_CLOEXEC rejected"

# Negative test 2: PROT_WRITE | PROT_EXEC (W^X) MUST fail closed
rm -f "$NEG"/*.c
printf 'int f(void) { return mmap(0, 4096, PROT_READ | PROT_WRITE | PROT_EXEC, 0, -1, 0); }\n' > "$NEG/neg_wx.c"
if env -i PATH="" "$DIR/gs_zero_libc_sec_gate.elf" --dir "$NEG" >/dev/null 2>&1; then
  echo "NEG2_FAIL: W^X PROT_WRITE|PROT_EXEC was not rejected!" >&2; exit 1
fi
echo "NEG2_PASS: W^X PROT_WRITE|PROT_EXEC rejected"

# Negative test 3: openat mutation without O_NOFOLLOW MUST fail closed
rm -f "$NEG"/*.c
printf 'int f(const char *p) { return gs_sys_openat(AT_FDCWD, p, O_WRONLY | O_CREAT | O_TRUNC, 0600); }\n' > "$NEG/neg_openat.c"
if env -i PATH="" "$DIR/gs_zero_libc_sec_gate.elf" --dir "$NEG" >/dev/null 2>&1; then
  echo "NEG3_FAIL: openat mutation without O_NOFOLLOW was not rejected!" >&2; exit 1
fi
echo "NEG3_PASS: openat mutation without O_NOFOLLOW rejected"

# Negative test 4: symlinked file containing violation must NOT be followed
rm -f "$NEG"/*.c
printf 'int f(void) { return gs_sys_socket(2, 1, 0); }\n' > "$TMP1/real_bad.c"
ln -s "$TMP1/real_bad.c" "$NEG/link.c"
SYM_OUT="$(env -i PATH="" "$DIR/gs_zero_libc_sec_gate.elf" --dir "$NEG" || true)"
case "$SYM_OUT" in
  *"files=0 violations=0"*) echo "NEG4_PASS: symlink not followed ($SYM_OUT)" ;;
  *) echo "NEG4_FAIL: unexpected symlink handling ($SYM_OUT)" >&2; exit 1 ;;
esac

# Positive test: full repo scan (selfhost-pure-gs + integration + tools)
env -i PATH="" "$DIR/gs_zero_libc_sec_gate.elf" "$ROOT"

(
  cd "$DIR"
  sha256sum build_and_test.sh gs_zero_libc_sec_gate.c gs_zero_libc_sec_gate.elf > SHA256SUMS
  sha256sum -c SHA256SUMS
)
echo "GS_ZERO_LIBC_SEC_GATE_BUILD_AND_TEST=PASS"
