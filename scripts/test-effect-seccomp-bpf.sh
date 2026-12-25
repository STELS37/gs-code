#!/bin/sh
# End-to-end test suite for S1-S5 typed effect(...) syscall intrinsics
# and automatic minimal seccomp-BPF filter generation.
set -eu

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DRV="${GS_DRIVER:-$REPO_ROOT/selfhost-pure-gs/bin/gs_driver_p3.elf}"
LP2="${GS_LAUNCHER:-$REPO_ROOT/selfhost-pure-gs/bin/gs_launcher_p2.elf}"

W="$(mktemp -d /tmp/gs-ef-test.XXXXXX)"
trap 'rm -rf "$W"' EXIT

PASS=0
FAIL=0

ok() {
  echo "PASS: $1"
  PASS=$((PASS + 1))
}

bad() {
  echo "FAIL: $1"
  FAIL=$((FAIL + 1))
}

# 0. Zero-libc verification on toolchain binaries
for bin in "$DRV" "$LP2"; do
  out="$(readelf -l -d "$bin" 2>/dev/null || true)"
  echo "$out" | grep -q "INTERP" && bad "INTERP in $bin" || ok "INTERP=0 $(basename "$bin")"
  echo "$out" | grep -q "(NEEDED)" && bad "NEEDED in $bin" || ok "NEEDED=0 $(basename "$bin")"
  echo "$out" | grep -q "DYNAMIC" && bad "DYNAMIC in $bin" || ok "DYNAMIC=0 $(basename "$bin")"
done

# 1. Positive compile + DET=true + runtime execution under auto-installed seccomp-BPF
check_pos() {
  name="$1"
  eff="$2"
  want_insns="$3"
  src="$W/${name}.gs"
  e1="$W/${name}_1.elf"
  e2="$W/${name}_2.elf"
  if [ -n "$eff" ]; then
    cat > "$src" <<GSEOF
fn helper(x:int) effect($eff) -> int = x + 1;
fn main(x:int) effect($eff) -> int = helper(x) * 2;
GSEOF
  else
    cat > "$src" <<GSEOF
fn helper(x:int) -> int = x + 1;
fn main(x:int) -> int = helper(x) * 2;
GSEOF
  fi
  info="$("$DRV" --compile "$src" "$e1" --ordinal -1 --regions 0 --scalars 1 --geo 32,0,0 --scalar-result --emit-bpf-info)"
  "$DRV" --compile "$src" "$e2" --ordinal -1 --regions 0 --scalars 1 --geo 32,0,0 --scalar-result >/dev/null
  if cmp -s "$e1" "$e2"; then
    ok "DET=true $name"
  else
    bad "DET=false $name"
  fi
  if echo "$info" | grep -q "BPF_INSNS=$want_insns "; then
    ok "BPF_INSNS=$want_insns $name ($info)"
  else
    bad "BPF_INSNS mismatch $name got=[$info] want=$want_insns"
  fi
  # Run compiled ELF64 with auto-installed seccomp-BPF filter: input x=20 -> (20+1)*2 = 42
  inb="$W/${name}.in"
  outb="$W/${name}.out"
  python3 -c 'import struct,sys; open(sys.argv[1],"wb").write(struct.pack("<q",20))' "$inb"
  "$e1" < "$inb" > "$outb"
  got="$(python3 -c 'import struct,sys; print(struct.unpack("<q",open(sys.argv[1],"rb").read())[0])' "$outb")"
  if [ "$got" = "42" ]; then
    ok "RUN_OK $name res=42"
  else
    bad "RUN_FAIL $name res=$got"
  fi
}

check_pos "base"    ""                               "57"
check_pos "time"    "time"                           "66"
check_pos "fs_ro"   "fs_ro"                          "65"
check_pos "fs_rw"   "fs_rw"                          "62"
check_pos "net_tcp" "net_tcp"                        "64"
check_pos "mem"     "mem"                            "59"
check_pos "all"     "time, fs_ro, fs_rw, net_tcp, mem" "81"

# 2. Negative compile-time fail-closed tests
check_neg() {
  name="$1"
  code="$2"
  body="$3"
  src="$W/neg_${name}.gs"
  out="$W/neg_${name}.elf"
  printf '%s\n' "$body" > "$src"
  set +e
  err="$("$DRV" --compile "$src" "$out" --ordinal -1 --regions 0 --scalars 1 --geo 32,0,0 --scalar-result 2>&1)"
  rc=$?
  set -e
  if [ "$rc" -ne 0 ] && echo "$err" | grep -q "$code"; then
    ok "NEG_${name} rc=$rc code=$code"
  else
    bad "NEG_${name} rc=$rc err=[$err] want=$code"
  fi
}

check_neg "undecl_openat"  "E_EFFECT_VIOLATION" 'fn main(x:int) -> int = sys_openat_ro(x);'
check_neg "undecl_socket"  "E_EFFECT_VIOLATION" 'fn main(x:int) -> int = sys_socket(x);'
check_neg "undecl_mmap"    "E_EFFECT_VIOLATION" 'fn main(x:int) -> int = sys_mmap(x);'
check_neg "undecl_clock"   "E_EFFECT_VIOLATION" 'fn main(x:int) -> int = sys_clock_gettime(x);'
check_neg "undecl_write"   "E_EFFECT_VIOLATION" 'fn main(x:int) effect(fs_ro) -> int = sys_write(x);'
check_neg "transitive_esc" "E_EFFECT_VIOLATION" 'fn net_fn(x:int) effect(net_tcp) -> int = x;
fn main(x:int) effect(fs_ro) -> int = net_fn(x);'
check_neg "unknown_effect" "E_EFFECT_UNKNOWN"   'fn main(x:int) effect(bogus) -> int = x;'

# 3. Runtime kernel seccomp-BPF enforcement test on extracted BPF from generated ELF64s
if python3 - "$W" <<'PYEOF'
import struct, ctypes, os, sys

W = sys.argv[1]

def extract_bpf(elf_path, n_insns):
    data = open(elf_path, "rb").read()
    # Locate BPF by LD_W_ABS(off=4) + JEQ(AUDIT_ARCH_X86_64=0xc000003e)
    sig = b"\x20\x00\x00\x00\x04\x00\x00\x00\x15\x00\x01\x00\x3e\x00\x00\xc0"
    idx = data.find(sig)
    assert idx != -1, f"BPF signature not found in {elf_path}"
    return data[idx : idx + n_insns * 8]

def test_bpf_in_child(bpf_bytes, syscall_nr, a0=0, a1=0, a2=0):
    pid = os.fork()
    if pid == 0:
        libc = ctypes.CDLL("libc.so.6")
        class SockFprog(ctypes.Structure):
            _fields_ = [("len", ctypes.c_ushort), ("filter", ctypes.c_void_p)]
        buf = ctypes.create_string_buffer(bpf_bytes, len(bpf_bytes))
        prog = SockFprog(len(bpf_bytes) // 8, ctypes.cast(buf, ctypes.c_void_p))
        assert libc.prctl(38, 1, 0, 0, 0) == 0
        assert libc.syscall(317, 1, 0, ctypes.byref(prog)) == 0
        libc.syscall(syscall_nr, a0, a1, a2)
        libc.syscall(231, 42)
        os._exit(42)
    _, status = os.waitpid(pid, 0)
    if os.WIFSIGNALED(status):
        return f"SIG_{os.WTERMSIG(status)}"
    return "ALLOWED" if os.WEXITSTATUS(status) == 42 else f"EXIT_{os.WEXITSTATUS(status)}"

bpf_ro = extract_bpf(f"{W}/fs_ro_1.elf", 65)
bpf_nt = extract_bpf(f"{W}/net_tcp_1.elf", 64)
bpf_tm = extract_bpf(f"{W}/time_1.elf", 66)
bpf_mm = extract_bpf(f"{W}/mem_1.elf", 59)

tests = [
    ("fs_ro allow openat(O_RDONLY|O_NOFOLLOW)",  bpf_ro, 257, -100, 0, 0x20000, "ALLOWED"),
    ("fs_ro kill openat(no O_NOFOLLOW)",         bpf_ro, 257, -100, 0, 0x0,     "SIG_31"),
    ("fs_ro kill openat(O_WRONLY|O_NOFOLLOW)",   bpf_ro, 257, -100, 0, 0x20001, "SIG_31"),
    ("fs_ro kill socket(AF_INET)",               bpf_ro, 41,  2, 1, 0,          "SIG_31"),
    ("fs_ro kill execve",                        bpf_ro, 59,  0, 0, 0,          "SIG_31"),
    ("fs_ro allow close(99)",                    bpf_ro, 3,   99, 0, 0,         "ALLOWED"),
    ("net_tcp allow socket(AF_INET)",            bpf_nt, 41,  2, 1, 0,          "ALLOWED"),
    ("net_tcp kill socket(AF_UNIX)",             bpf_nt, 41,  1, 1, 0,          "SIG_31"),
    ("net_tcp kill openat(O_RDONLY|O_NOFOLLOW)", bpf_nt, 257, -100, 0, 0x20000, "SIG_31"),
    ("net_tcp allow epoll_wait",                 bpf_nt, 232, -1, 0, 0,         "ALLOWED"),
    ("time allow clock_gettime(MONOTONIC)",      bpf_tm, 228, 1, 0, 0,          "ALLOWED"),
    ("time kill clock_gettime(99)",              bpf_tm, 228, 99, 0, 0,         "SIG_31"),
    ("mem allow munmap",                         bpf_mm, 11,  0, 0, 0,          "ALLOWED"),
    ("mem kill socket(AF_INET)",                 bpf_mm, 41,  2, 1, 0,          "SIG_31"),
]

p = f = 0
for label, bpf, nr, a0, a1, a2, want in tests:
    got = test_bpf_in_child(bpf, nr, a0, a1, a2)
    if got == want:
        print(f"PASS: BPF {label} -> {got}")
        p += 1
    else:
        print(f"FAIL: BPF {label} -> {got} (want {want})")
        f += 1
print(f"BPF_RUNTIME_SUBSUITE pass={p} fail={f}")
sys.exit(1 if f else 0)
PYEOF
then
  ok "BPF_RUNTIME_SUBSUITE 14/14"
else
  bad "BPF_RUNTIME_SUBSUITE"
fi

echo "=== SUMMARY PASS=$PASS FAIL=$FAIL ==="
[ "$FAIL" -eq 0 ]
