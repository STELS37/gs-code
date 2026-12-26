#!/bin/sh
# Build, verify determinism, ABI/ELF hygiene, seccomp fail-closed tests,
# and 1:1 parity against examples/cap-io-service/gs_cap_bpf_run.c.
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname "$0")" && pwd)"
REPO_ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd)"
WORK="$(mktemp -d /tmp/gs-cap-io-seccomp-test.XXXXXX)"
trap 'rm -rf "$WORK"' EXIT

PASS=0
FAIL=0

ok() {
  PASS=$((PASS + 1))
  printf 'PASS: %s\n' "$1"
}

fail() {
  FAIL=$((FAIL + 1))
  printf 'FAIL: %s\n' "$1" >&2
}

build_proto() {
  out_elf="$1"
  out_rt_o="$2"
  out_run_o="$3"
  as --64 "$SCRIPT_DIR/gs_rt_seccomp.s" -o "$out_rt_o"
  as --64 "$SCRIPT_DIR/gs_cap_bpf_run_proto.s" -o "$out_run_o"
  ld -static --no-dynamic-linker -s -nostdlib -e _start -Ttext-segment=0x1000000 \
    "$out_run_o" "$out_rt_o" -o "$out_elf"
}

# 1. Build twice and verify bit-exact determinism (2/2)
build_proto "$WORK/proto1.elf" "$WORK/gs_rt_seccomp.o" "$WORK/gs_cap_bpf_run_proto.o"
build_proto "$WORK/proto2.elf" "$WORK/gs_rt_seccomp2.o" "$WORK/gs_cap_bpf_run_proto2.o"
H1="$(sha256sum "$WORK/proto1.elf" | awk '{print $1}')"
H2="$(sha256sum "$WORK/proto2.elf" | awk '{print $1}')"
if [ "$H1" = "$H2" ]; then
  ok "deterministic_rebuild_2_of_2 ($H1)"
else
  fail "deterministic_rebuild_2_of_2 ($H1 != $H2)"
fi

cp "$WORK/proto1.elf" "$SCRIPT_DIR/gs_cap_bpf_run_proto.elf"
chmod +x "$SCRIPT_DIR/gs_cap_bpf_run_proto.elf"
PROTO="$SCRIPT_DIR/gs_cap_bpf_run_proto.elf"
PROTO_BYTES="$(wc -c < "$PROTO" | tr -d ' ')"

# 2. Verify zero-libc ELF64 invariants & high-base LOAD segment
INTERP="$(readelf -l "$PROTO" | grep -c 'INTERP' || true)"
DYN_SEC="$(readelf -S "$PROTO" | grep -c 'DYNAMIC' || true)"
NEEDED="$(readelf -d "$PROTO" 2>/dev/null | grep -c 'NEEDED' || true)"
LOAD_ADDR="$(readelf -l "$PROTO" | awk '/LOAD/{print $3; exit}')"
if [ "$INTERP" -eq 0 ] && [ "$DYN_SEC" -eq 0 ] && [ "$NEEDED" -eq 0 ]; then
  ok "zero_libc_elf64 (bytes=$PROTO_BYTES INTERP=0 DYN_SEC=0 NEEDED=0)"
else
  fail "zero_libc_elf64 (INTERP=$INTERP DYN_SEC=$DYN_SEC NEEDED=$NEEDED)"
fi
case "$LOAD_ADDR" in
  0x0000000001000000|0x1000000)
    ok "high_base_load_vaddr ($LOAD_ADDR)"
    ;;
  *)
    fail "high_base_load_vaddr (got=$LOAD_ADDR)"
    ;;
esac

# 3. Verify exported symbols in gs_rt_seccomp.o
SYMS="gs_sys_mmap gs_sys_munmap gs_sys_prctl gs_sys_seccomp gs_sys_openat gs_sys_read gs_sys_write gs_sys_close gs_sys_exit_group gs_rt_exec_at_entry"
MISS=0
for s in $SYMS; do
  if ! nm "$WORK/gs_rt_seccomp.o" | grep -q " T ${s}$"; then
    fail "symbol_missing ($s)"
    MISS=1
  fi
done
[ "$MISS" -eq 0 ] && ok "rt_seccomp_symbols_10_of_10"

# 4. Build zero-libc x86-64 guest test ELFs (no .c)
make_guest() {
  name="$1"
  src="$WORK/${name}.s"
  obj="$WORK/${name}.o"
  elf="$WORK/${name}.elf"
  base="${2:-0x400000}"
  cat > "$src"
  as --64 "$src" -o "$obj"
  ld -static --no-dynamic-linker -s -nostdlib -e _start -Ttext-segment="$base" "$obj" -o "$elf"
}

make_guest guest_ok << 'EOF'
.intel_syntax noprefix
.section .rodata
msg: .ascii "OK\n"
.text
.global _start
_start:
    mov eax, 1
    mov edi, 1
    lea rsi, [rip + msg]
    mov edx, 3
    syscall
    mov eax, 231
    xor edi, edi
    syscall
EOF

make_guest guest_mmap_rw << 'EOF'
.intel_syntax noprefix
.text
.global _start
_start:
    mov eax, 9              # SYS_mmap
    xor edi, edi            # addr=0
    mov esi, 4096           # len=4096
    mov edx, 3              # PROT_READ|PROT_WRITE
    mov r10d, 0x22          # MAP_PRIVATE|MAP_ANONYMOUS
    mov r8, -1              # fd=-1
    xor r9d, r9d            # off=0
    syscall
    test rax, rax
    js .bad
    mov byte ptr [rax], 0x5a
    movzx ebx, byte ptr [rax]
    mov rdi, rax
    mov esi, 4096
    mov eax, 11             # SYS_munmap
    syscall
    cmp ebx, 0x5a
    jne .bad
    xor edi, edi
    mov eax, 231
    syscall
.bad:
    mov edi, 99
    mov eax, 231
    syscall
EOF

make_guest guest_deny_getpid << 'EOF'
.intel_syntax noprefix
.text
.global _start
_start:
    mov eax, 39             # SYS_getpid (not allowlisted)
    syscall
    cmp rax, -1             # -EPERM
    je .denied
    mov edi, 99
    mov eax, 231
    syscall
.denied:
    mov edi, 42
    mov eax, 231
    syscall
EOF

make_guest guest_deny_mmap_exec << 'EOF'
.intel_syntax noprefix
.text
.global _start
_start:
    mov eax, 9              # SYS_mmap
    xor edi, edi
    mov esi, 4096
    mov edx, 5              # PROT_READ|PROT_EXEC (denied by BPF)
    mov r10d, 0x22          # MAP_PRIVATE|MAP_ANONYMOUS
    mov r8, -1
    xor r9d, r9d
    syscall
    cmp rax, -1             # -EPERM
    je .denied
    mov edi, 99
    mov eax, 231
    syscall
.denied:
    mov edi, 43
    mov eax, 231
    syscall
EOF

make_guest guest_deny_openat << 'EOF'
.intel_syntax noprefix
.section .rodata
path: .asciz "/etc/passwd"
.text
.global _start
_start:
    mov eax, 257            # SYS_openat (not allowlisted)
    mov rdi, -100
    lea rsi, [rip + path]
    xor edx, edx
    xor r10d, r10d
    syscall
    cmp rax, -1             # -EPERM
    je .denied
    mov edi, 99
    mov eax, 231
    syscall
.denied:
    mov edi, 44
    mov eax, 231
    syscall
EOF

make_guest guest_vaddr_collide 0x1000000 << 'EOF'
.intel_syntax noprefix
.text
.global _start
_start:
    mov eax, 231
    xor edi, edi
    syscall
EOF

# Synthetic negative files
printf 'SHORT' > "$WORK/short.bin"
printf 'NOTANELF012345678901234567890123456789012345678901234567890123456789' > "$WORK/badmagic.bin"

# 5. Build C reference runner in /tmp for exact parity testing (no repo clutter)
"$REPO_ROOT/scripts/pure-gs/gs_cap_bpf_gen.elf" \
  "$REPO_ROOT/examples/cap-io-service/manifest.json" \
  "$WORK/gs_cap_bpf_gen.h" \
  --profile pure-kv --allow-stack-seccomp
gcc -nostdlib -static -Os -ffreestanding -fno-builtin -fno-stack-protector -fno-pie -mno-red-zone \
  -Wl,-Ttext-segment=0x1000000 \
  -I"$WORK" \
  "$REPO_ROOT/examples/cap-io-service/gs_cap_bpf_run.c" \
  -o "$WORK/ref_c_runner.elf"
REF="$WORK/ref_c_runner.elf"

run_case() {
  label="$1"
  exp_rc="$2"
  exp_out="$3"
  shift 3

  set +e
  p_out="$("$PROTO" "$@" 2>"$WORK/p.err")"
  p_rc=$?
  r_out="$("$REF" "$@" 2>"$WORK/r.err")"
  r_rc=$?
  set -e

  if [ "$p_rc" -eq "$exp_rc" ] && [ "$p_out" = "$exp_out" ]; then
    ok "proto_${label} (rc=$p_rc)"
  else
    fail "proto_${label} (got rc=$p_rc out='$p_out', exp rc=$exp_rc out='$exp_out')"
  fi

  if [ "$p_rc" -eq "$r_rc" ] && [ "$p_out" = "$r_out" ] && cmp -s "$WORK/p.err" "$WORK/r.err"; then
    ok "parity_${label} (rc=$p_rc)"
  else
    fail "parity_${label} (proto rc=$p_rc ref rc=$r_rc)"
  fi
}

# Positive tests
run_case "pos_ok" 0 "OK" "$WORK/guest_ok.elf"
run_case "pos_mmap_rw" 0 "" "$WORK/guest_mmap_rw.elf"

# Negative seccomp fail-closed tests
run_case "neg_seccomp_getpid" 42 "" "$WORK/guest_deny_getpid.elf"
run_case "neg_seccomp_mmap_exec" 43 "" "$WORK/guest_deny_mmap_exec.elf"
run_case "neg_seccomp_openat" 44 "" "$WORK/guest_deny_openat.elf"

# Negative loader tests
run_case "neg_no_args" 2 ""
run_case "neg_empty_arg" 2 "" ""
run_case "neg_missing_file" 10 "" "$WORK/does_not_exist.elf"
run_case "neg_short_file" 11 "" "$WORK/short.bin"
run_case "neg_bad_magic" 12 "" "$WORK/badmagic.bin"
run_case "neg_vaddr_collision" 18 "" "$WORK/guest_vaddr_collide.elf"

# Clean env -i PATH="" test
set +e
env_out="$(env -i PATH="" "$PROTO" "$WORK/guest_ok.elf" 2>/dev/null)"
env_rc=$?
set -e
if [ "$env_rc" -eq 0 ] && [ "$env_out" = "OK" ]; then
  ok "env_i_path_empty_guest_ok (rc=0)"
else
  fail "env_i_path_empty_guest_ok (rc=$env_rc out='$env_out')"
fi

# Test dynamic ELF rejection (either 13 if ET_DYN PIE or 17 if ET_EXEC w/ PT_INTERP)
set +e
"$PROTO" /bin/true >/dev/null 2>"$WORK/dyn.err"
dyn_rc=$?
set -e
if [ "$dyn_rc" -eq 13 ] || [ "$dyn_rc" -eq 17 ]; then
  ok "neg_reject_dynamic_bin_true (rc=$dyn_rc)"
else
  fail "neg_reject_dynamic_bin_true (rc=$dyn_rc)"
fi

# 6. Check real pure-GS guest ELF parity if scripts/build-pure-gs.sh works
if [ -x "$REPO_ROOT/scripts/build-pure-gs.sh" ] && [ -f "$REPO_ROOT/examples/cap-io-service/main.gs" ]; then
  set +e
  "$REPO_ROOT/scripts/build-pure-gs.sh" \
    "$REPO_ROOT/examples/cap-io-service/main.gs" \
    "$WORK/cap_io_service.elf" \
    --regions 0 --scalars 3 --scalar-result >/dev/null 2>&1
  b_rc=$?
  set -e
  if [ "$b_rc" -eq 0 ] && [ -f "$WORK/cap_io_service.elf" ]; then
    set +e
    printf '1 128 27\n' | "$PROTO" "$WORK/cap_io_service.elf" >"$WORK/app_p.out" 2>/dev/null
    ap_rc=$?
    printf '1 128 27\n' | "$REF" "$WORK/cap_io_service.elf" >"$WORK/app_r.out" 2>/dev/null
    ar_rc=$?
    set -e
    if [ "$ap_rc" -eq "$ar_rc" ] && cmp -s "$WORK/app_p.out" "$WORK/app_r.out"; then
      ok "real_cap_io_service_parity (rc=$ap_rc out=$(tr -d '\n' < "$WORK/app_p.out"))"
    else
      fail "real_cap_io_service_parity (proto_rc=$ap_rc ref_rc=$ar_rc)"
    fi
  else
    printf 'SKIP: real_cap_io_service_parity (build rc=%s)\n' "$b_rc"
  fi
fi

printf '\nSUMMARY: PASS=%d FAIL=%d PROTO_BYTES=%s PROTO_SHA256=%s\n' "$PASS" "$FAIL" "$PROTO_BYTES" "$H1"
[ "$FAIL" -eq 0 ]
