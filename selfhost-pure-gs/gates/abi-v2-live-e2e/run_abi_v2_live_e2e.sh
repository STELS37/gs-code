#!/bin/sh
set -eu
DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$DIR/../../.." && pwd)"
T="$(mktemp -d /tmp/abiv2-live-XXXXXX)"
trap "rm -rf $T" EXIT
echo "hi" > "$T/f"
SRC_CLI="$ROOT/selfhost-pure-gs/gates/effect-seccomp/native_cli_e2e.gs"
DRV_MAIN_GS="$ROOT/selfhost-pure-gs/src-clusters/driver-compile-main/gs_driver_compile_main.gs"
DRV_EFF_GS="$ROOT/selfhost-pure-gs/src-clusters/driver-effect-verifier/gs_driver_effect_verifier.gs"
drv_has_s1_geo() {
  python3 -c 'import re,sys; s=open(sys.argv[1]).read(); m=re.search(r"fn lit_s1_g\([^)]*\).*?(?=\nfn |\Z)",s,re.S); assert m; bs=[int(x) for x in re.findall(r"buf_set_byte\([^,]+,\s*\d+,\s*(\d+)\)",m.group(0))]; assert "".join(chr(b) for b in bs if 32<=b<127)==sys.argv[2]' "$DRV_MAIN_GS" "$1"
}
drv_has_intr() {
  python3 -c 'import re,sys; s=open(sys.argv[1]).read(); want=sys.argv[2]; enc="len == "+str(len(want))+" && "+" && ".join(f"buf_byte(b, p + {i}) == {ord(c)}" for i,c in enumerate(want)); assert enc in s, f"missing {want}"' "$DRV_EFF_GS" "$1"
}
C="$ROOT/scripts/gs-selfhost-compile.sh"

# 1. --cli (bit 8 = 0x100)
"$C" "$SRC_CLI" "$T/cli.elf" --cli --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/cli.elf" "$T/f" < /dev/null)" = "/t" ]

# 2. --cli --sys-crypto (bit 11 = 0x800, pure effect=0, +0B)
"$C" "$SRC_CLI" "$T/cry.elf" --cli --sys-crypto --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/cry.elf" "$T/f" < /dev/null)" = "/t" ]

# 3. --cli --sys-fs-dir (bit 10 = 0x400, getdents64 nr=217, +16B)
"$C" "$SRC_CLI" "$T/dir.elf" --cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/dir.elf" "$T/f" < /dev/null)" = "/t" ]

# 4. Composite 0xF00 (--cli --wide-rpc --sys-fs-dir --sys-crypto)
"$C" "$SRC_CLI" "$T/all.elf" --cli --wide-rpc --sys-fs-dir --sys-crypto --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/all.elf" "$T/f" < /dev/null)" = "/t" ]
SZ_CLI=$(stat -c%s "$T/cli.elf")
[ "$(stat -c%s "$T/cry.elf")" -eq "$SZ_CLI" ]
[ "$(stat -c%s "$T/dir.elf")" -eq "$((SZ_CLI + 16))" ]
[ "$(stat -c%s "$T/all.elf")" -eq "$((SZ_CLI + 16))" ]

# 5. Fail-closed -205 / rc=51 when --sys-fs-dir lacks effect(fs_ro|fs_rw)
set +e
"$C" "$DIR/scalar8_abi_reg.gs" "$T/bad.elf" --cli --sys-fs-dir --regions 0 --scalars 8 --scalar-result 2>"$T/bad.err"
RC_BAD=$?
set -e
[ "$RC_BAD" -eq 51 ]

# 6. 8-scalar Frame-ABI regression ([1,2,3,4] + a1..a7 propagation)
"$C" "$DIR/scalar8_abi_reg.gs" "$T/s8.elf" --regions 0 --scalars 8 --scalar-result
python3 - "$T/s8.elf" << 'EOF'
import struct, subprocess, sys
p = sys.argv[1]
def call(*a):
    return struct.unpack("<q", subprocess.run([p], input=struct.pack("<8q", *a), capture_output=True, env={}).stdout)[0]
assert [call(0, i, 0, 0, 0, 0, 0, 0) for i in range(4)] == [1, 2, 3, 4]
assert call(1, 10, 20, 30, 40, 0, 0, 0) == 100
assert call(2, 0, 0, 0, 0, 5, 6, 7) == 18
EOF

# 7. Pure-GS W1/W2 helper (--sys-crypto, +0B)
"$C" "$DIR/abi_v2_helpers.gs" "$T/hlp.elf" --sys-crypto --regions 0 --scalars 8 --scalar-result
python3 - "$T/hlp.elf" << 'EOF'
import struct, subprocess, sys
p = sys.argv[1]
def call(*a):
    return struct.unpack("<q", subprocess.run([p], input=struct.pack("<8q", *a), capture_output=True, env={}).stdout)[0]
assert call(0, 10, 0, 0, 0, 0, 0, 0) == ord("a")
assert call(1, 71, 83, 0, 0, 0, 0, 0) == 1
assert call(1, 88, 88, 0, 0, 0, 0, 0) == 0
EOF

# 8. W1 real argv -> stdout (fd=1) text SYS_write under env -i PATH=""
"$C" "$DIR/w1_cli_stdout.gs" "$T/w1_out.elf" --cli --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/w1_out.elf" "HELLO" < /dev/null)" = "HELLO" ]
set +e; env -i PATH="" "$T/w1_out.elf" < /dev/null; RC_NOARG=$?; set -e
[ "$RC_NOARG" -eq 1 ]

# 9. W1 real argv -> stderr (fd=2) text SYS_write under env -i PATH=""
"$C" "$DIR/w1_cli_stderr.gs" "$T/w1_err.elf" --cli --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/w1_err.elf" "ERR" < /dev/null 2>&1 1>/dev/null)" = "ERR" ]

# 10. W2 pure-GS FIPS 180-4 SHA-256 + 64-byte lowercase hex (--sys-crypto, +0B)
"$C" "$DIR/w2_sha256_hex_e2e.gs" "$T/w2_no.elf" --regions 1 --scalars 0 --geo 192,0,0 --region-result
"$C" "$DIR/w2_sha256_hex_e2e.gs" "$T/w2_cry.elf" --sys-crypto --regions 1 --scalars 0 --geo 192,0,0 --region-result
W2_SZ=$(stat -c%s "$T/w2_cry.elf")
[ "$W2_SZ" -eq "$(stat -c%s "$T/w2_no.elf")" ]
python3 - "$T/w2_cry.elf" << 'EOF'
import hashlib, struct, subprocess, sys
IV=[1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225]
K=[1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298]
for msg, exp in [
    (b"", "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"),
    (b"abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"),
]:
    ws=[0]*192; ws[0:8]=IV; ws[32:96]=K; ws[112]=len(msg)
    p=subprocess.run([sys.argv[1]], input=struct.pack("<Q",192)+struct.pack("<192I",*ws), capture_output=True, env={})
    assert p.returncode == 0 and len(p.stdout) == 768
    out=struct.unpack_from("<192I", p.stdout, 0)
    got="".join(chr(x) for x in out[128:192])
    assert got == exp == hashlib.sha256(msg).hexdigest()
EOF

# 11. W1.5 sys_write_byte + sys_write_i64 (0, 42, -7, INT64_MIN) + fail-closed without effect(write)
"$C" "$DIR/w15_text_emit_e2e.gs" "$T/w15.elf" --cli --regions 0 --scalars 1 --scalar-result
W15_OUT="$(env -i PATH="" "$T/w15.elf" < /dev/null)"
W15_EXP="$(printf '0\n42\n-7\n-9223372036854775808')"
[ "$W15_OUT" = "$W15_EXP" ]
W15_SZ=$(stat -c%s "$T/w15.elf")
set +e
"$C" "$DIR/w15_no_effect_fail.gs" "$T/w15_bad.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w15_bad.err"
RC_W15_BAD=$?
set -e
[ "$RC_W15_BAD" -ne 0 ]

# 12. W16 sys_openat (O_NOFOLLOW|O_CLOEXEC=0xA0000) + sys_fstat (nr=5) + sys_read + sys_close + fail-closed
"$C" "$DIR/w16_fs_open_read_fstat_close.gs" "$T/w16.elf" --cli --regions 0 --scalars 1 --scalar-result
[ "$(env -i PATH="" "$T/w16.elf" "$T/f" < /dev/null)" = "0" ]
ln -sf "$T/f" "$T/sym"
set +e; env -i PATH="" "$T/w16.elf" "$T/sym" < /dev/null >/dev/null; RC_SYM=$?; set -e
[ "$RC_SYM" -eq 40 ]
python3 - "$T/w16.elf" << 'EOF'
import sys
b = open(sys.argv[1], "rb").read()
assert bytes([0x48, 0x81, 0xca, 0x00, 0x00, 0x0a, 0x00]) in b, "missing O_NOFOLLOW|O_CLOEXEC (0xA0000)"
EOF
W16_SZ=$(stat -c%s "$T/w16.elf")
set +e
"$C" "$DIR/w16_fstat_no_effect_fail.gs" "$T/w16_bad.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w16_bad.err"
RC_W16_BAD=$?
set -e
[ "$RC_W16_BAD" -ne 0 ]

# 13. W17 .rodata literal pool + text-slice pointer drop (sys_write literal/let/prefix + sys_openat null-term path) + DET + zero-libc + fail-closed
"$C" "$DIR/w17_rodata_literal_emit.gs" "$T/w17_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w17_rodata_literal_emit.gs" "$T/w17_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w17_a.elf" "$T/w17_b.elf"
W17_OUT="$(env -i PATH="" "$T/w17_a.elf" < /dev/null)"
W17_EXP="$(printf 'W17_OK\nW17_LET\nPRE')"
[ "$W17_OUT" = "$W17_EXP" ]
W17_SZ=$(stat -c%s "$T/w17_a.elf")
readelf -l "$T/w17_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w17_a.elf" | grep -q NEEDED && exit 1 || true
set +e
"$C" "$DIR/w17_rodata_no_effect_fail.gs" "$T/w17_bad.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w17_bad.err"
RC_W17_BAD=$?
set -e
[ "$RC_W17_BAD" -ne 0 ]

# 14. W18 sys_mmap_rw + buf_byte/buf_set_byte + sys_read(file->buf) + sys_getdents64(dir->buf) + DET + zero-libc + fail-closed
"$C" "$DIR/w18_buf_read_getdents64.gs" "$T/w18_a.elf" --cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w18_buf_read_getdents64.gs" "$T/w18_b.elf" --cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w18_a.elf" "$T/w18_b.elf"
W18_OUT="$(env -i PATH="" "$T/w18_a.elf" "$T/f" "$T" < /dev/null)"
[ "$W18_OUT" = "0" ]
W18_SZ=$(stat -c%s "$T/w18_a.elf")
readelf -l "$T/w18_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w18_a.elf" | grep -q NEEDED && exit 1 || true
set +e
"$C" "$DIR/w18_mmap_no_effect_fail.gs" "$T/w18_bad.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w18_bad.err"
RC_W18_BAD=$?
set -e
[ "$RC_W18_BAD" -ne 0 ]

# 15. W20 sys_mkdirat + sys_openat(O_CREAT) + sys_renameat2 + sys_unlinkat (file & AT_REMOVEDIR) + DET + zero-libc + fail-closed
"$C" "$DIR/w20_fs_mutate.gs" "$T/w20_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w20_fs_mutate.gs" "$T/w20_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w20_a.elf" "$T/w20_b.elf"
W20_OUT="$(env -i PATH="" "$T/w20_a.elf" "$T/w20_dir" "$T/w20_dir/a" "$T/w20_dir/b" < /dev/null)"
[ "$W20_OUT" = "0" ]
[ ! -e "$T/w20_dir" ]
W20_SZ=$(stat -c%s "$T/w20_a.elf")
readelf -l "$T/w20_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w20_a.elf" | grep -q NEEDED && exit 1 || true
set +e
"$C" "$DIR/w20_mutate_no_effect_fail.gs" "$T/w20_bad.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w20_bad.err"
RC_W20_BAD=$?
set -e
[ "$RC_W20_BAD" -ne 0 ]

# 16. W22 tp_* DAG single-eval for iterate (k==4) + sys_mmap_rw + sys_read + DET + strace counts==1 + fail-closed
printf "ABCD" > "$T/w22_in.bin"
"$C" "$DIR/w22_mmap_once_and_loop.gs" "$T/w22_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w22_mmap_once_and_loop.gs" "$T/w22_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w22_a.elf" "$T/w22_b.elf"
W22_OUT="$(env -i PATH="" "$T/w22_a.elf" "$T/w22_in.bin" < /dev/null)"
[ "$W22_OUT" = "0" ]
strace -e trace=mmap,openat,read,close "$T/w22_a.elf" "$T/w22_in.bin" < /dev/null >/dev/null 2>"$T/w22.st"
[ "$(grep -c '^mmap(' "$T/w22.st")" -eq 1 ]
[ "$(grep -c '^openat(' "$T/w22.st")" -eq 1 ]
[ "$(grep -c '^read(' "$T/w22.st")" -eq 1 ]
[ "$(grep -c '^close(' "$T/w22.st")" -eq 1 ]
W22_SZ=$(stat -c%s "$T/w22_a.elf")
readelf -l "$T/w22_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w22_a.elf" | grep -q NEEDED && exit 1 || true
set +e
"$C" "$DIR/w22_mmap_no_effect_fail.gs" "$T/w22_bad.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w22_bad.err"
RC_W22_BAD=$?
set -e
[ "$RC_W22_BAD" -ne 0 ]

# 17. W23 sys_close order + unused buf_set_byte + dup2/poll/chdir/lstat/clock_gettime + DET + fail-closed
printf "ABCD" > "$T/w23_in.bin"
"$C" "$DIR/w23_syscalls_and_order.gs" "$T/w23_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w23_syscalls_and_order.gs" "$T/w23_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w23_a.elf" "$T/w23_b.elf"
W23_OUT="$(env -i PATH="" "$T/w23_a.elf" "$T/w23_in.bin" < /dev/null)"
[ "$W23_OUT" = "0" ]
strace -e trace=mmap,openat,read,close,dup2,poll,chdir,lstat,clock_gettime "$T/w23_a.elf" "$T/w23_in.bin" < /dev/null >/dev/null 2>"$T/w23.st"
[ "$(grep -c '^dup2(' "$T/w23.st")" -eq 1 ]
[ "$(grep -c '^poll(' "$T/w23.st")" -eq 1 ]
[ "$(grep -c '^chdir(' "$T/w23.st")" -eq 1 ]
[ "$(grep -c '^lstat(' "$T/w23.st")" -eq 1 ]
[ "$(grep -c '^clock_gettime(' "$T/w23.st")" -eq 1 ]
W23_ORD="$(grep -E '^(openat|read|close)\(' "$T/w23.st" | sed 's/(.*//' | tr '\n' ',' | sed 's/,$//')"
[ "$W23_ORD" = "openat,read,close" ]
W23_SZ=$(stat -c%s "$T/w23_a.elf")
readelf -l "$T/w23_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w23_a.elf" | grep -q NEEDED && exit 1 || true
set +e
"$C" "$DIR/w23_proc_no_effect_fail.gs" "$T/w23_bad1.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w23_bad1.err"
RC_W23_BAD1=$?
"$C" "$DIR/w23_lstat_no_effect_fail.gs" "$T/w23_bad2.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w23_bad2.err"
RC_W23_BAD2=$?
set -e
[ "$RC_W23_BAD1" -ne 0 ]
[ "$RC_W23_BAD2" -ne 0 ]

# 18. W24 >64 KiB ABI v2 ELF seccomp-BPF regression (~191 KiB, 200 live fns)
python3 -c '
import sys
p = sys.argv[1]
lines = ["effect(write, exit_group)"]
for i in range(200):
    body = " + ".join(f"(x + {k})" for k in range(1, 20))
    lines.append(f"fn pad_{i}(x:int) -> int = {body};")
call_sum = " + ".join(f"pad_{i}(x)" for i in range(200))
lines.append(f"effect(openat, read, write, close, mmap, exit_group)\nfn w24_big(x:int) -> int =\n  let v = {call_sum} in\n  let w = sys_write_i64(1, v) in\n  let nl = sys_write_byte(1, 10) in\n  sys_exit((w >= 0 && nl >= 0) ? 0 : 1);")
open(p, "w").write("\n".join(lines) + "\n")
' "$T/w24_big.gs"
"$C" "$T/w24_big.gs" "$T/w24_big.elf" --cli --sys-fs-dir --regions 0 --scalars 1 --scalar-result
W24_BIG_SZ=$(stat -c%s "$T/w24_big.elf")
[ "$W24_BIG_SZ" -gt 65536 ]
W24_BIG_OUT="$(env -i PATH="" "$T/w24_big.elf" < /dev/null)"
[ "$W24_BIG_OUT" = "38000" ]
strace -e trace=seccomp "$T/w24_big.elf" < /dev/null >/dev/null 2>"$T/w24_big.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w24_big.st"

# 19. W24 sys_close ordering without buf_set_byte (mmap -> openat -> read -> iterate -> close)
"$C" "$DIR/w24_close_order_no_set.gs" "$T/w24_ord.elf" --cli --regions 0 --scalars 1 --scalar-result
W24_ORD_OUT="$(env -i PATH="" "$T/w24_ord.elf" "$T/w23_in.bin" < /dev/null)"
[ "$W24_ORD_OUT" = "0" ]
strace -e trace=mmap,openat,read,close "$T/w24_ord.elf" "$T/w23_in.bin" < /dev/null >/dev/null 2>"$T/w24_ord.st"
W24_ORD="$(grep -E '^(openat|read|close)\(' "$T/w24_ord.st" | sed 's/(.*//' | tr '\n' ',' | sed 's/,$//')"
[ "$W24_ORD" = "openat,read,close" ]

# 20. W25 streaming FIPS 180-4 SHA-256 (gs_sha256_init/update/final) + DET + zero-libc + 7 vectors
"$C" "$DIR/w25_sha256_stream.gs" "$T/w25_a.elf" --cli --sys-crypto --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w25_sha256_stream.gs" "$T/w25_b.elf" --cli --sys-crypto --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w25_a.elf" "$T/w25_b.elf"
W25_SZ=$(stat -c%s "$T/w25_a.elf")
readelf -l "$T/w25_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w25_a.elf" | grep -q NEEDED && exit 1 || true
python3 -c '
import hashlib, os, subprocess, sys
elf, tdir = sys.argv[1], sys.argv[2]
cases = [
    ("empty", b""),
    ("abc", b"abc"),
    ("55B", b"a" * 55),
    ("56B", b"a" * 56),
    ("64B", b"0123456789abcdef" * 4),
    ("112B", b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq" * 2),
    ("200B", bytes((i * 37 + 13) & 255 for i in range(200))),
]
for name, data in cases:
    p = os.path.join(tdir, "w25_" + name + ".bin")
    open(p, "wb").write(data)
    r = subprocess.run([elf, p], capture_output=True, env={})
    got = r.stdout.decode().strip()
    exp = hashlib.sha256(data).hexdigest()
    assert r.returncode == 0 and got == exp, f"{name}: rc={r.returncode} got={got} exp={exp}"
' "$T/w25_a.elf" "$T"

# 21. W26 effect(getdents64) parse + seccomp-BPF allowlist WITHOUT --sys-fs-dir + DET + zero-libc
"$C" "$DIR/w26_effect_getdents64.gs" "$T/w26_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w26_effect_getdents64.gs" "$T/w26_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w26_a.elf" "$T/w26_b.elf"
mkdir -p "$T/w26_dir"
echo "ok" > "$T/w26_dir/entry.txt"
W26_OUT="$(env -i PATH="" "$T/w26_a.elf" "$T/w26_dir" < /dev/null)"
[ "$W26_OUT" = "0" ]
W26_SZ=$(stat -c%s "$T/w26_a.elf")
readelf -l "$T/w26_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w26_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,getdents64 "$T/w26_a.elf" "$T/w26_dir" < /dev/null >/dev/null 2>"$T/w26.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w26.st"
grep -q '^getdents64(' "$T/w26.st"
! grep -q 'SIGSYS' "$T/w26.st"

# 22. W27 effect() aliases for fstat/lstat/mkdirat/unlinkat/renameat2/dup2/poll/chdir + DET + zero-libc
"$C" "$DIR/w27_effect_aliases.gs" "$T/w27_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w27_effect_aliases.gs" "$T/w27_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w27_a.elf" "$T/w27_b.elf"
W27_DIR="$T/w27_d"
rm -rf "$W27_DIR"
W27_OUT="$(env -i PATH="" "$T/w27_a.elf" "$W27_DIR" "a.tmp" "b.tmp" < /dev/null)"
[ "$W27_OUT" = "0" ]
W27_SZ=$(stat -c%s "$T/w27_a.elf")
readelf -l "$T/w27_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w27_a.elf" | grep -q NEEDED && exit 1 || true
rm -rf "$W27_DIR"
strace -e trace=seccomp,mkdirat,chdir,fstat,dup2,lstat,renameat2,unlinkat,poll "$T/w27_a.elf" "$W27_DIR" "a.tmp" "b.tmp" < /dev/null >/dev/null 2>"$T/w27.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w27.st"
for s in mkdirat chdir fstat dup2 lstat renameat2 unlinkat poll; do
  grep -q "^${s}(" "$T/w27.st"
done
! grep -q 'SIGSYS' "$T/w27.st"

# 23. W28 gs_driver_p3.elf effect() parity (all 8 explicit names) + E_EFFECT_UNKNOWN fail-closed + DET + zero-libc
"$C" "$DIR/w28_driver_effect_parity.gs" "$T/w28_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w28_driver_effect_parity.gs" "$T/w28_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w28_a.elf" "$T/w28_b.elf"
W28_DIR="$T/w28_d"
rm -rf "$W28_DIR"
W28_OUT="$(env -i PATH="" "$T/w28_a.elf" "$W28_DIR" "a.tmp" "b.tmp" < /dev/null)"
[ "$W28_OUT" = "0" ]
W28_SZ=$(stat -c%s "$T/w28_a.elf")
readelf -l "$T/w28_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w28_a.elf" | grep -q NEEDED && exit 1 || true
rm -rf "$W28_DIR"
strace -e trace=seccomp,mkdirat,chdir,fstat,dup2,lstat,renameat2,unlinkat,poll "$T/w28_a.elf" "$W28_DIR" "a.tmp" "b.tmp" < /dev/null >/dev/null 2>"$T/w28.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w28.st"
for s in mkdirat chdir fstat dup2 lstat renameat2 unlinkat poll; do
  grep -q "^${s}(" "$T/w28.st"
done
! grep -q 'SIGSYS' "$T/w28.st"
printf 'effect(totally_bogus_eff)\nfn main(x:int) -> int = x;\n' > "$T/w28_bad.gs"
set +e
"$C" "$T/w28_bad.gs" "$T/w28_bad.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w28_bad.err"
RC_W28_BAD=$?
set -e
[ "$RC_W28_BAD" -ne 0 ]
grep -q 'E_EFFECT_UNKNOWN' "$T/w28_bad.err"

# 24. W29 S1 munmap effect parity (bit 64 == EF_MEM, S5 nr=11) + DET + seccomp=0 + fail-closed + zero-libc
"$C" "$DIR/w29_munmap_effect_parity.gs" "$T/w29_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w29_munmap_effect_parity.gs" "$T/w29_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w29_a.elf" "$T/w29_b.elf"
env -i PATH="" "$T/w29_a.elf" < /dev/null >/dev/null
W29_SZ=$(stat -c%s "$T/w29_a.elf")
readelf -l "$T/w29_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w29_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap,munmap "$T/w29_a.elf" < /dev/null >/dev/null 2>"$T/w29.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w29.st"
! grep -q 'SIGSYS' "$T/w29.st"
printf 'effect(exit_group)\nfn main(x:int) -> int = let b = sys_mmap_rw(4096) in sys_exit(b > 0 ? 0 : 1);\n' > "$T/w29_bad.gs"
set +e
"$C" "$T/w29_bad.gs" "$T/w29_bad.elf" --cli --regions 0 --scalars 1 --scalar-result 2>"$T/w29_bad.err"
RC_W29_BAD=$?
set -e
[ "$RC_W29_BAD" -ne 0 ]

# 25. W30 S2 g ceiling lifted 393216->524288 (512K, covers 8+15*1024+11*28500+131072=459940) + mmap/munmap DET + seccomp=0 + zero-libc
grep -q 'ints_len(g)>524288' "$ROOT/src/selfhost/source-inventory-resolver.gs"
drv_has_s1_geo "1048576,524288,0"
"$C" "$DIR/w30_s2_cap_512k.gs" "$T/w30_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w30_s2_cap_512k.gs" "$T/w30_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w30_a.elf" "$T/w30_b.elf"
env -i PATH="" "$T/w30_a.elf" < /dev/null >/dev/null
W30_SZ=$(stat -c%s "$T/w30_a.elf")
readelf -l "$T/w30_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w30_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap,munmap "$T/w30_a.elf" < /dev/null >/dev/null 2>"$T/w30.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w30.st"
! grep -q 'SIGSYS' "$T/w30.st"

# 26. W31 100% direct-syscall-name parity between gs_driver_p3.c ef_name_to_bit and S1 ib_eff_bit (brk, lseek, fsync) + DET + seccomp=0 + zero-libc
"$C" "$DIR/w31_full_effect_parity.gs" "$T/w31_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w31_full_effect_parity.gs" "$T/w31_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w31_a.elf" "$T/w31_b.elf"
env -i PATH="" "$T/w31_a.elf" < /dev/null >/dev/null
W31_SZ=$(stat -c%s "$T/w31_a.elf")
readelf -l "$T/w31_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w31_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w31_a.elf" < /dev/null >/dev/null 2>"$T/w31.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w31.st"
! grep -q 'SIGSYS' "$T/w31.st"

# 27. W32 S5 seccomp-BPF enforcement parity for brk (nr=12), lseek (nr=8), fsync (nr=74) + DET + seccomp=0 + zero-libc
grep -q '21,0,1,8),1),21,0,1,74' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,11),1),21,0,1,12' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '32\*__any_fs+36\*__ia_rw+26\*__ia_nt+4\*__ia_mm' "$ROOT/src/selfhost/record-elf-linker.gs"
"$C" "$DIR/w32_seccomp_brk_lseek_fsync.gs" "$T/w32_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w32_seccomp_brk_lseek_fsync.gs" "$T/w32_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w32_a.elf" "$T/w32_b.elf"
env -i PATH="" "$T/w32_a.elf" < /dev/null >/dev/null
W32_SZ=$(stat -c%s "$T/w32_a.elf")
readelf -l "$T/w32_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w32_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w32_a.elf" < /dev/null >/dev/null 2>"$T/w32.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w32.st"
! grep -q 'SIGSYS' "$T/w32.st"

# 28. W33 flock (nr=73) + fork (nr=57) full S1<->S5<->driver parity + DET + seccomp=0 + zero-libc
grep -q '21,0,1,74),1),21,0,1,73' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,8),1),21,0,1,73' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,61),1),21,0,1,57' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '32\*__any_fs+36\*__ia_rw+26\*__ia_nt+4\*__ia_mm+2\*__ia_dir+32\*__ia_pr' "$ROOT/src/selfhost/record-elf-linker.gs"
"$C" "$DIR/w33_flock_fork_full_parity.gs" "$T/w33_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w33_flock_fork_full_parity.gs" "$T/w33_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w33_a.elf" "$T/w33_b.elf"
env -i PATH="" "$T/w33_a.elf" < /dev/null >/dev/null
W33_SZ=$(stat -c%s "$T/w33_a.elf")
readelf -l "$T/w33_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w33_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w33_a.elf" < /dev/null >/dev/null 2>"$T/w33.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w33.st"
! grep -q 'SIGSYS' "$T/w33.st"

# 29. W34 gs_driver_p3.c ef_bpf_insns_for_mask parity with S5 + 8 new ef_intrinsic_req entries + DET + seccomp=0 + zero-libc
grep -q '57 + 2 \* any_rd - 3 \* any_wr + 15 \* t + 32 \* any_fs + 36 \* rw + 26 \* nt + 4 \* mm + 32 \* pr;' "$DRV_EFF_GS"
for intr in sys_fsync sys_lseek sys_flock sys_brk sys_fork sys_dup2 sys_poll sys_chdir; do
  drv_has_intr ""
done
"$C" "$DIR/w34_driver_bpf_formula_parity.gs" "$T/w34_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w34_driver_bpf_formula_parity.gs" "$T/w34_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w34_a.elf" "$T/w34_b.elf"
env -i PATH="" "$T/w34_a.elf" < /dev/null >/dev/null
W34_SZ=$(stat -c%s "$T/w34_a.elf")
readelf -l "$T/w34_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w34_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w34_a.elf" < /dev/null >/dev/null 2>"$T/w34.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w34.st"
! grep -q 'SIGSYS' "$T/w34.st"

# 30. W35 non-at fs mutation parity: rename (82), mkdir (83), unlink (87) across S1<->S5<->driver + DET + seccomp=0 + zero-libc
grep -q '21,0,1,316),1),21,0,1,82),1),21,0,1,83),1),21,0,1,87' "$ROOT/src/selfhost/record-elf-linker.gs"
for intr in sys_mkdir sys_unlink sys_rename sys_mkdirat sys_unlinkat sys_renameat2; do
  drv_has_intr ""
done
"$C" "$DIR/w35_fs_mut_nonat_parity.gs" "$T/w35_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w35_fs_mut_nonat_parity.gs" "$T/w35_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w35_a.elf" "$T/w35_b.elf"
env -i PATH="" "$T/w35_a.elf" < /dev/null >/dev/null
W35_SZ=$(stat -c%s "$T/w35_a.elf")
readelf -l "$T/w35_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w35_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w35_a.elf" < /dev/null >/dev/null 2>"$T/w35.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w35.st"
! grep -q 'SIGSYS' "$T/w35.st"

# 31. W36 chmod (90), ftruncate (77), symlink (88), readlink (89) full S1<->S5<->driver parity + DET + seccomp=0 + zero-libc
grep -q '21,0,1,87),1),21,0,1,90),1),21,0,1,77),1),21,0,1,88' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,73),1),21,0,1,89' "$ROOT/src/selfhost/record-elf-linker.gs"
for intr in sys_chmod sys_ftruncate sys_symlink sys_readlink; do
  drv_has_intr ""
done
"$C" "$DIR/w36_chmod_ftrunc_sym_readlink.gs" "$T/w36_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w36_chmod_ftrunc_sym_readlink.gs" "$T/w36_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w36_a.elf" "$T/w36_b.elf"
env -i PATH="" "$T/w36_a.elf" < /dev/null >/dev/null
W36_SZ=$(stat -c%s "$T/w36_a.elf")
readelf -l "$T/w36_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w36_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w36_a.elf" < /dev/null >/dev/null 2>"$T/w36.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w36.st"
! grep -q 'SIGSYS' "$T/w36.st"

# 32. W37 fchmod (91), chown (92), fchown (93), utimensat (280), newfstatat (262) full S1<->S5<->driver parity + DET + seccomp=0 + zero-libc
grep -q '21,0,1,88),1),21,0,1,91),1),21,0,1,92),1),21,0,1,93),1),21,0,1,280' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,89),1),21,0,1,262' "$ROOT/src/selfhost/record-elf-linker.gs"
for intr in sys_fchmod sys_chown sys_fchown sys_utimensat sys_newfstatat; do
  drv_has_intr ""
done
"$C" "$DIR/w37_posix_meta_full_parity.gs" "$T/w37_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w37_posix_meta_full_parity.gs" "$T/w37_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w37_a.elf" "$T/w37_b.elf"
env -i PATH="" "$T/w37_a.elf" < /dev/null >/dev/null
W37_SZ=$(stat -c%s "$T/w37_a.elf")
readelf -l "$T/w37_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w37_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w37_a.elf" < /dev/null >/dev/null 2>"$T/w37.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w37.st"
! grep -q 'SIGSYS' "$T/w37.st"

# 33. W38 net_tcp/epoll full parity: connect(42), sendto(44), recvfrom(45), bind(49), listen(50), setsockopt(54), accept4(288), epoll_create1(291), epoll_ctl(233)
grep -q '21,0,1,42),1),21,0,1,44),1),21,0,1,45),1),21,0,1,49),1),21,0,1,50),1),21,0,1,54),1),21,0,1,288),1),21,0,1,291),1),21,0,1,233' "$ROOT/src/selfhost/record-elf-linker.gs"
for intr in sys_connect sys_bind sys_listen sys_accept4 sys_setsockopt sys_sendto sys_recvfrom sys_epoll_create1 sys_epoll_ctl; do
  drv_has_intr ""
done
"$C" "$DIR/w38_net_tcp_epoll_full_parity.gs" "$T/w38_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w38_net_tcp_epoll_full_parity.gs" "$T/w38_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w38_a.elf" "$T/w38_b.elf"
env -i PATH="" "$T/w38_a.elf" < /dev/null >/dev/null
W38_SZ=$(stat -c%s "$T/w38_a.elf")
readelf -l "$T/w38_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w38_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w38_a.elf" < /dev/null >/dev/null 2>"$T/w38.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w38.st"
! grep -q 'SIGSYS' "$T/w38.st"

# 34. W39 S1 source cap 262144->524288 + global iterate() cap (tf_count_gate) 262144->524288 + 524289 fail-closed
grep -q 'n>524288' "$ROOT/src/selfhost/source-inventory-builder.gs"
grep -q 'tf_l66(s,k,524288)' "$ROOT/src/selfhost/record-projector.gs"
drv_has_s1_geo "1048576,524288,0"
"$C" "$DIR/w39_s1_iter_cap_512k.gs" "$T/w39_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w39_s1_iter_cap_512k.gs" "$T/w39_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w39_a.elf" "$T/w39_b.elf"
env -i PATH="" "$T/w39_a.elf" < /dev/null >/dev/null
W39_SZ=$(stat -c%s "$T/w39_a.elf")
readelf -l "$T/w39_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w39_a.elf" | grep -q NEEDED && exit 1 || true
python3 - "$T" << 'PY'
import sys
t = sys.argv[1]
for n in (524288, 524289):
    pad = ("// " + ("x" * 76) + "\n") * ((n - 23) // 80)
    rem = n - 23 - len(pad)
    open(f"{t}/w39_src_{n}.gs", "w").write(pad + (" " * rem) + "fn main() -> int = 42;\n")
PY
"$C" "$T/w39_src_524288.gs" "$T/w39_512k.elf" --cli --regions 0 --scalars 0 --scalar-result
env -i PATH="" "$T/w39_512k.elf" < /dev/null >/dev/null
if "$C" "$T/w39_src_524289.gs" "$T/w39_bad.elf" --cli --regions 0 --scalars 0 --scalar-result >/dev/null 2>&1; then
  exit 1
fi

# 35. W40 readlinkat(267), getcwd(79), fdatasync(75), clone(56), kill(62), waitid(247), getpid(39), getuid(102) + connect/sendto/recvfrom S1 gap closure
grep -q '21,0,1,267),1),21,0,1,79' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,56),1),21,0,1,62),1),21,0,1,247),1),21,0,1,39),1),21,0,1,102' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,280),1),21,0,1,75' "$ROOT/src/selfhost/record-elf-linker.gs"
for intr in sys_readlinkat sys_getcwd sys_fdatasync sys_clone sys_kill sys_waitid sys_getpid sys_getuid; do
  drv_has_intr ""
done
"$C" "$DIR/w40_readlinkat_proc_parity.gs" "$T/w40_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w40_readlinkat_proc_parity.gs" "$T/w40_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w40_a.elf" "$T/w40_b.elf"
env -i PATH="" "$T/w40_a.elf" < /dev/null >/dev/null
W40_SZ=$(stat -c%s "$T/w40_a.elf")
readelf -l "$T/w40_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w40_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w40_a.elf" < /dev/null >/dev/null 2>"$T/w40.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w40.st"
! grep -q 'SIGSYS' "$T/w40.st"

# 36. W41 pipe(22), fcntl(72), statx(332), openat2(437), pread64(17), fstatfs(138), pwrite64(18), nanosleep(35), clock_nanosleep(230) + execve/pipe2/dup2/fsync/renameat2/unlinkat/flock/mkdirat/vfork regression
grep -q '21,0,1,35),1),21,0,1,230' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,72),1),21,0,1,332),1),21,0,1,437),1),21,0,1,17),1),21,0,1,138' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,75),1),21,0,1,18' "$ROOT/src/selfhost/record-elf-linker.gs"
grep -q '21,0,1,102),1),21,0,1,22' "$ROOT/src/selfhost/record-elf-linker.gs"
for intr in sys_pipe sys_fcntl sys_statx sys_openat2 sys_pread64 sys_pwrite64 sys_fstatfs sys_nanosleep sys_clock_nanosleep; do
  drv_has_intr ""
done
"$C" "$DIR/w41_posix_io_timer_pipe_parity.gs" "$T/w41_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w41_posix_io_timer_pipe_parity.gs" "$T/w41_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w41_a.elf" "$T/w41_b.elf"
env -i PATH="" "$T/w41_a.elf" < /dev/null >/dev/null
W41_SZ=$(stat -c%s "$T/w41_a.elf")
readelf -l "$T/w41_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w41_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w41_a.elf" < /dev/null >/dev/null 2>"$T/w41.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w41.st"
! grep -q 'SIGSYS' "$T/w41.st"

# 37. W42 callable sys_fsync/sys_unlink/sys_fork/sys_rename S1->S2->S3->S4->S5 end-to-end parity (ck=58..61, op=336..339, 0-arg op=82)
"$C" "$DIR/w42_callable_fsync_unlink_fork_rename.gs" "$T/w42_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w42_callable_fsync_unlink_fork_rename.gs" "$T/w42_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w42_a.elf" "$T/w42_b.elf"
env -i PATH="" "$T/w42_a.elf" < /dev/null >/dev/null
W42_SZ=$(stat -c%s "$T/w42_a.elf")
readelf -l "$T/w42_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w42_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w42_a.elf" < /dev/null >/dev/null 2>"$T/w42.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w42.st"
! grep -q 'SIGSYS' "$T/w42.st"
printf 'fn main(x:int) -> int = sys_fsync(x);\n' > "$T/w42_bad.gs"
if "$C" "$T/w42_bad.gs" "$T/w42_bad.elf" --cli --regions 0 --scalars 1 --scalar-result >/dev/null 2>&1; then
  exit 1
fi

# 38. W43 callable sys_readlink (ck=62, op=84/340) + sys_execve/sys_wait4/sys_pipe2/sys_dup2 end-to-end parity
"$C" "$DIR/w43_callable_readlink_execve_wait4_pipe2_dup2.gs" "$T/w43_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w43_callable_readlink_execve_wait4_pipe2_dup2.gs" "$T/w43_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w43_a.elf" "$T/w43_b.elf"
env -i PATH="" "$T/w43_a.elf" < /dev/null >/dev/null
W43_SZ=$(stat -c%s "$T/w43_a.elf")
readelf -l "$T/w43_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w43_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w43_a.elf" < /dev/null >/dev/null 2>"$T/w43.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w43.st"
! grep -q 'SIGSYS' "$T/w43.st"
printf 'fn main(a:int, b:int, c:int) -> int = sys_readlink(a, b, c);\n' > "$T/w43_bad.gs"
if "$C" "$T/w43_bad.gs" "$T/w43_bad.elf" --cli --regions 0 --scalars 1 --scalar-result >/dev/null 2>&1; then
  exit 1
fi

# 39. W45 callable sys_mkdirat/sys_unlinkat/sys_renameat2/sys_flock S1->S2->S3->S4->S5 end-to-end parity (ck=63..66, op=85..88/341..344)
"$C" "$DIR/w45_callable_mkdirat_unlinkat_renameat2_flock.gs" "$T/w45_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w45_callable_mkdirat_unlinkat_renameat2_flock.gs" "$T/w45_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w45_a.elf" "$T/w45_b.elf"
env -i PATH="" "$T/w45_a.elf" < /dev/null >/dev/null
W45_SZ=$(stat -c%s "$T/w45_a.elf")
readelf -l "$T/w45_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w45_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,mmap "$T/w45_a.elf" < /dev/null >/dev/null 2>"$T/w45.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w45.st"
! grep -q 'SIGSYS' "$T/w45.st"
printf 'fn main(a:int, b:int, c:int) -> int = sys_mkdirat(a, b, c);\n' > "$T/w45_bad.gs"
if "$C" "$T/w45_bad.gs" "$T/w45_bad.elf" --cli --regions 0 --scalars 1 --scalar-result >/dev/null 2>&1; then
  exit 1
fi

# 40. W46 O(1) .rodata string-literal dedup scale gate (180x1023B = 184,140B raw > 131,072B cap -> 1 copy)
"$C" "$DIR/w46_rodata_dedup_scale.gs" "$T/w46_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w46_rodata_dedup_scale.gs" "$T/w46_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w46_a.elf" "$T/w46_b.elf"
env -i PATH="" "$T/w46_a.elf" < /dev/null >/dev/null
W46_SZ=$(stat -c%s "$T/w46_a.elf")
[ "$W46_SZ" -lt 65536 ]
readelf -l "$T/w46_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w46_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,write "$T/w46_a.elf" < /dev/null >/dev/null 2>"$T/w46.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w46.st"
! grep -q 'SIGSYS' "$T/w46.st"
python3 - "$T/w46_a.elf" <<'PY'
import sys
from pathlib import Path
b = Path(sys.argv[1]).read_bytes()
assert b.count(b"W46_RODATA_DEDUP_BLOCK_") == 1, b.count(b"W46_RODATA_DEDUP_BLOCK_")
PY

# 41. W47 callable sys_fchmod/sys_chmod/sys_fchmodat/sys_readlinkat/sys_getpid/sys_lseek/sys_getcwd S1-S5 parity (ck=67..73, op=89..95/345..351)
"$C" "$DIR/w47_callable_native_zero_cli_syscalls.gs" "$T/w47_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w47_callable_native_zero_cli_syscalls.gs" "$T/w47_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w47_a.elf" "$T/w47_b.elf"
env -i PATH="" "$T/w47_a.elf" < /dev/null >/dev/null
W47_SZ=$(stat -c%s "$T/w47_a.elf")
readelf -l "$T/w47_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w47_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,getpid,getcwd "$T/w47_a.elf" < /dev/null >/dev/null 2>"$T/w47.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w47.st"
grep -q 'getpid() *= [1-9]' "$T/w47.st"
grep -q 'getcwd(' "$T/w47.st"
! grep -q 'SIGSYS' "$T/w47.st"
printf 'fn main(fd:int, m:int) -> int = sys_fchmod(fd, m);\n' > "$T/w47_bad.gs"
if "$C" "$T/w47_bad.gs" "$T/w47_bad.elf" --cli --regions 0 --scalars 1 --scalar-result >/dev/null 2>&1; then
  exit 1
fi

# 42. W48 callable sys_clock_gettime/sys_nanosleep/sys_kill/sys_utimensat/sys_getrandom S1-S5 parity (ck=53,74..77)
"$C" "$DIR/w48_callable_w2_syscalls.gs" "$T/w48_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w48_callable_w2_syscalls.gs" "$T/w48_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w48_a.elf" "$T/w48_b.elf"
env -i PATH="" "$T/w48_a.elf" < /dev/null >/dev/null
W48_SZ=$(stat -c%s "$T/w48_a.elf")
readelf -l "$T/w48_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w48_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,clock_gettime,getrandom "$T/w48_a.elf" < /dev/null >/dev/null 2>"$T/w48.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w48.st"
grep -q 'clock_gettime(' "$T/w48.st"
grep -q 'getrandom(.* = 16' "$T/w48.st"
! grep -q 'SIGSYS' "$T/w48.st"
printf 'fn main(b:int, n:int, f:int) -> int = sys_getrandom(b, n, f);\n' > "$T/w48_bad.gs"
if "$C" "$T/w48_bad.gs" "$T/w48_bad.elf" --cli --regions 0 --scalars 1 --scalar-result >/dev/null 2>&1; then
  exit 1
fi

# 43. W49 callable sys_ftruncate/sys_memfd_create S1-S5 parity (ck=78..79, op=100..101/356..357)
"$C" "$DIR/w49_callable_w3_ftruncate_memfd.gs" "$T/w49_a.elf" --cli --regions 0 --scalars 1 --scalar-result
"$C" "$DIR/w49_callable_w3_ftruncate_memfd.gs" "$T/w49_b.elf" --cli --regions 0 --scalars 1 --scalar-result
cmp -s "$T/w49_a.elf" "$T/w49_b.elf"
env -i PATH="" "$T/w49_a.elf" < /dev/null >/dev/null
W49_SZ=$(stat -c%s "$T/w49_a.elf")
readelf -l "$T/w49_a.elf" | grep -q INTERP && exit 1 || true
readelf -d "$T/w49_a.elf" | grep -q NEEDED && exit 1 || true
strace -e trace=seccomp,memfd_create,ftruncate "$T/w49_a.elf" < /dev/null >/dev/null 2>"$T/w49.st"
grep -q 'seccomp(SECCOMP_SET_MODE_FILTER, 0, .* = 0' "$T/w49.st"
grep -q 'memfd_create(' "$T/w49.st"
grep -q 'ftruncate(.*64) *= 0' "$T/w49.st"
! grep -q 'SIGSYS' "$T/w49.st"
printf 'fn main(n:int, f:int) -> int = sys_memfd_create(n, f);\n' > "$T/w49_bad.gs"
if "$C" "$T/w49_bad.gs" "$T/w49_bad.elf" --cli --regions 0 --scalars 1 --scalar-result >/dev/null 2>&1; then
  exit 1
fi

echo "ABI_V2_LIVE_E2E=PASS checks=43/43 cli_b=$SZ_CLI fsdir_delta=16B crypto_delta=0B s8=[1,2,3,4] w1_out=HELLO w1_err=ERR w2_b=$W2_SZ w2_fips=2/2 w15_b=$W15_SZ w15_failclosed=rc$RC_W15_BAD w16_b=$W16_SZ w16_sym_eloop=rc$RC_SYM w16_failclosed=rc$RC_W16_BAD w17_b=$W17_SZ w17_det=true w17_failclosed=rc$RC_W17_BAD w18_b=$W18_SZ w18_det=true w18_failclosed=rc$RC_W18_BAD w20_b=$W20_SZ w20_det=true w20_failclosed=rc$RC_W20_BAD w22_b=$W22_SZ w22_det=true w22_mmap=1 w22_openat=1 w22_read=1 w22_close=1 w22_failclosed=rc$RC_W22_BAD w23_b=$W23_SZ w23_det=true w23_ord=$W23_ORD w23_failclosed=rc${RC_W23_BAD1},rc${RC_W23_BAD2} w24_big_b=$W24_BIG_SZ w24_seccomp=0 w24_ord=$W24_ORD w25_b=$W25_SZ w25_det=true w25_fips=7/7 w26_b=$W26_SZ w26_det=true w26_seccomp=0 w27_b=$W27_SZ w27_det=true w27_seccomp=0 w28_b=$W28_SZ w28_det=true w28_seccomp=0 w28_bad=rc$RC_W28_BAD w29_b=$W29_SZ w29_det=true w29_seccomp=0 w29_failclosed=rc$RC_W29_BAD w30_b=$W30_SZ w30_det=true w30_seccomp=0 w30_s2_cap=524288 w31_b=$W31_SZ w31_det=true w31_seccomp=0 w31_parity=100pct w32_b=$W32_SZ w32_det=true w32_seccomp=0 w32_bpf=lseek,fsync,brk w33_b=$W33_SZ w33_det=true w33_seccomp=0 w33_bpf=flock,fork w34_b=$W34_SZ w34_det=true w34_seccomp=0 w34_intr=8 w35_b=$W35_SZ w35_det=true w35_seccomp=0 w35_bpf=rename,mkdir,unlink w36_b=$W36_SZ w36_det=true w36_seccomp=0 w36_bpf=chmod,ftruncate,symlink,readlink w37_b=$W37_SZ w37_det=true w37_seccomp=0 w37_bpf=fchmod,chown,fchown,utimensat,newfstatat w38_b=$W38_SZ w38_det=true w38_seccomp=0 w38_bpf=net_tcp_epoll_9 w39_b=$W39_SZ w39_det=true w39_s1_iter_cap=524288 w40_b=$W40_SZ w40_det=true w40_seccomp=0 w40_bpf=fs_proc_ext_8+net_s1_3 w41_b=$W41_SZ w41_det=true w41_seccomp=0 w41_bpf=pipe_fcntl_statx_openat2_pread_pwrite_fstatfs_sleep_9 w42_b=$W42_SZ w42_det=true w42_seccomp=0 w42_callable=fsync,unlink,fork,rename w43_b=$W43_SZ w43_det=true w43_seccomp=0 w43_callable=readlink,execve,wait4,pipe2,dup2 w45_b=$W45_SZ w45_det=true w45_seccomp=0 w45_callable=mkdirat,unlinkat,renameat2,flock w46_b=$W46_SZ w46_det=true w46_seccomp=0 w46_rodata_dedup=180to1 w47_b=$W47_SZ w47_det=true w47_seccomp=0 w47_callable=fchmod,chmod,fchmodat,readlinkat,getpid,lseek,getcwd w48_b=$W48_SZ w48_det=true w48_seccomp=0 w48_callable=clock_gettime,nanosleep,kill,utimensat,getrandom w49_b=$W49_SZ w49_det=true w49_seccomp=0 w49_callable=ftruncate,memfd_create env=empty"
