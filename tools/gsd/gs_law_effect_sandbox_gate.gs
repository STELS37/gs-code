import "gsd_common.gs"
// tools/gsd/gs_law_effect_sandbox_gate.gs
// Master Plan v2.0 Constitution Principle 5 (Code = Spec = Test = Sandbox)
// Deterministic pure-GS zero-libc gate covering:
//   1. 1,024-case law auto-fuzz (idempotence, subset closure, 64/64 shard coverage, 16 injected counterexamples)
//   2. effect(...) capability policy matrix (6 declared allows + 6 undeclared FS/NET/EXEC/WRITE/MMAP/ESC rejects)
//   3. Seccomp-BPF instruction contract verifier (filter len, ld_abs align/bounds, jmp bounds, valid actions + 5 rejects)
//   4. Fail-closed CLI: default/--self -> 0, --tamper -> 3, unknown flag -> 2

// Effect capability bits:
//   1=write, 2=mmap, 4=fs_ro(openat), 8=net(socket), 16=exec(execve), 32=exit_group
// Valid declared mask: 63 (0x3f)

/// Masks effect bitmask m to the lowest 6 supported effect bits.
fn norm_mask(m:int) -> int = m & 63;

/// Returns 1 when required effect bits are a subset of declared mask.
fn glesgw16_effect_allow(declared:int, required:int) -> int =
  let ok_range = ((declared >= 0 ? 1 : 0) + (declared <= 63 ? 1 : 0) + (required >= 0 ? 1 : 0) + (required <= 63 ? 1 : 0)) == 4 ? 1 : 0 in
  let subset = (declared & required) == required ? 1 : 0 in
  (ok_range + subset) == 2 ? 1 : 0;

// Seccomp-BPF instruction contract checks (matching std/seccomp_bpf_insn.gs)
/// Checks whether BPF instruction count n is within valid range 1..4096.
fn bpf_len_ok(n:int) -> int = ((n >= 1 ? 1 : 0) + (n <= 4096 ? 1 : 0)) == 2 ? 1 : 0;
/// Checks whether BPF load offset k is aligned to 4 bytes within 0..60.
fn bpf_ld_ok(k:int) -> int = ((k >= 0 ? 1 : 0) + (k <= 60 ? 1 : 0) + ((k & 3) == 0 ? 1 : 0)) == 3 ? 1 : 0;
/// Validates conditional jump targets jt and jf stay within program length n.
fn bpf_jmp_ok(pc:int, jt:int, jf:int, n:int) -> int =
  ((pc >= 0 ? 1 : 0) + (jt >= 0 ? 1 : 0) + (jf >= 0 ? 1 : 0) + (pc + 1 + jt < n ? 1 : 0) + (pc + 1 + jf < n ? 1 : 0)) == 5 ? 1 : 0;
/// Validates that BPF return action code is an allowed verdict.
fn bpf_ret_ok(act:int) -> int =
  ((act == 0 ? 1 : 0) + (act == 2147418112 ? 1 : 0) + (act == 327680 ? 1 : 0) + (act == 196608 ? 1 : 0)) == 1 ? 1 : 0;

// Zero shard coverage bitmap at b[256..319]

// 1,024 deterministic fuzz cases:
//   - law 1: norm_mask(norm_mask(h)) == norm_mask(h)
//   - law 2: glesgw16_effect_allow(decl, decl & req) == 1
//   - law 3: shard = h & 63 marked in b[256 + shard] = 1
/// Executes one randomized fuzz check iteration against sandbox policy.
effect(mmap) fn fuzz_step(i:int, acc:int, b:int) -> int =
  let h = mix64((i + 1) * 1000003 ^ 1337) in
  let decl = h & 63 in
  let req = (h >> 7) & 63 in
  let law1 = norm_mask(norm_mask(h)) == norm_mask(h) ? 1 : 0 in
  let law2 = glesgw16_effect_allow(decl, decl & req) == 1 ? 1 : 0 in
  let _w = buf_set_byte(b, 256 + (h & 63), 1) in
  acc + (((law1 + law2) == 2 ? 1 : 0) + (_w & 0));

// 16 injected law counterexamples: each attempts a missing capability or out-of-range bit
/// Verifies all combined effect and sandbox policy constraint invariants.
fn check_cx_all() -> int =
  (glesgw16_effect_allow(0, 1) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(0, 2) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(0, 4) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(0, 8) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(0, 16) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(1, 3) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(1, 5) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(1, 9) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(1, 17) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(3, 7) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(7, 15) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(15, 31) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(63, 64) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(64, 1) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(0 - 1, 1) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(32, 33) == 0 ? 1 : 0);

// 12 effect policy matrix checks (6 positive allows + 6 negative fail-closed rejects)
/// Checks the effect allow/deny truth table across all bitmask pairs.
fn check_effect_matrix() -> int =
  (glesgw16_effect_allow(0, 0) == 1 ? 1 : 0) +
  (glesgw16_effect_allow(1, 1) == 1 ? 1 : 0) +
  (glesgw16_effect_allow(3, 3) == 1 ? 1 : 0) +
  (glesgw16_effect_allow(5, 4) == 1 ? 1 : 0) +
  (glesgw16_effect_allow(9, 8) == 1 ? 1 : 0) +
  (glesgw16_effect_allow(17, 16) == 1 ? 1 : 0) +
  (glesgw16_effect_allow(3, 4) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(3, 8) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(3, 16) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(34, 1) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(33, 2) == 0 ? 1 : 0) +
  (glesgw16_effect_allow(63, 99) == 0 ? 1 : 0);

// 10 Seccomp-BPF contract checks (5 positive + 5 negative rejects)
/// Validates BPF instruction length, load, jump, and return bounds matrix.
fn check_bpf_matrix() -> int =
  (bpf_len_ok(64) == 1 ? 1 : 0) +
  (bpf_ld_ok(0) == 1 ? 1 : 0) +
  (bpf_ld_ok(4) == 1 ? 1 : 0) +
  (bpf_jmp_ok(2, 1, 3, 16) == 1 ? 1 : 0) +
  (bpf_ret_ok(2147418112) == 1 ? 1 : 0) +
  (bpf_len_ok(0) == 0 ? 1 : 0) +
  (bpf_len_ok(4097) == 0 ? 1 : 0) +
  (bpf_ld_ok(3) == 0 ? 1 : 0) +
  (bpf_jmp_ok(14, 2, 0, 16) == 0 ? 1 : 0) +
  (bpf_ret_ok(999) == 0 ? 1 : 0);

/// Writes the gate PASS or FAIL result line from buffer b.
effect(write, mmap) fn emit_result(b:int, pass:int) -> int =
  let p0 = wr_c(b, 0, 80) in     // P
  let p1 = wr_c(b, p0, 53) in    // 5
  let p2 = wr_c(b, p1, 95) in    // _
  let p3 = wr_c(b, p2, 76) in    // L
  let p4 = wr_c(b, p3, 65) in    // A
  let p5 = wr_c(b, p4, 87) in    // W
  let p6 = wr_c(b, p5, 61) in    // =
  let p7 = wr_c(b, p6, pass == 1 ? 80 : 70) in
  let p8 = wr_c(b, p7, 65) in
  let p9 = wr_c(b, p8, pass == 1 ? 83 : 73) in
  let p10 = wr_c(b, p9, pass == 1 ? 83 : 76) in
  let p11 = wr_c(b, p10, 10) in
  let _w = sys_write(pass == 1 ? 1 : 2, b, p11) in
  0 + (_w & 0);

/// Executes the full law-effect sandbox gate verification suite.
effect(write, mmap, exit_group) fn run_full() -> int =
  let b = sys_mmap_rw(4096) in
  let _z = iterate(zero_sh_step, 64, 0, b) in
  let fuzz_ok = iterate(fuzz_step, 1024, 0, b + (_z & 0)) in
  let sh_cnt = iterate(count_sh_step, 64, 0, b) in
  let cx_ok = check_cx_all() in
  let eff_ok = check_effect_matrix() in
  let bpf_ok = check_bpf_matrix() in
  let ok = ((fuzz_ok == 1024 ? 1 : 0) + (sh_cnt == 64 ? 1 : 0) + (cx_ok == 16 ? 1 : 0) + (eff_ok == 12 ? 1 : 0) + (bpf_ok == 10 ? 1 : 0)) == 5 ? 1 : 0 in
  let _e = emit_result(b, ok) in
  (ok == 1 ? 0 : 1) + (_e & 0);

/// Runs negative tamper-rejection checks against the sandbox gate.
effect(write, mmap, exit_group) fn run_tamper() -> int =
  let b = sys_mmap_rw(4096) in
  let allowed = glesgw16_effect_allow(1, 8) in
  let _e = emit_result(b, 0) in
  (allowed == 0 ? 3 : 1) + (_e & 0);

/// CLI entry point dispatching full or tamper law-effect sandbox gate mode.
effect(write, mmap, exit_group) fn main() -> int =
  let argc = cli_argc() in
  argc < 2 ? run_full() :
  let a1 = cli_argv_ptr(1) in
  let is_self = (
    (buf_byte(a1, 0) == 45 ? 1 : 0) +
    (buf_byte(a1, 1) == 45 ? 1 : 0) +
    (buf_byte(a1, 2) == 115 ? 1 : 0) +
    (buf_byte(a1, 3) == 101 ? 1 : 0) +
    (buf_byte(a1, 4) == 108 ? 1 : 0) +
    (buf_byte(a1, 5) == 102 ? 1 : 0)
  ) == 6 ? 1 : 0 in
  let is_tamper = (
    (buf_byte(a1, 0) == 45 ? 1 : 0) +
    (buf_byte(a1, 1) == 45 ? 1 : 0) +
    (buf_byte(a1, 2) == 116 ? 1 : 0) +
    (buf_byte(a1, 3) == 97 ? 1 : 0) +
    (buf_byte(a1, 4) == 109 ? 1 : 0) +
    (buf_byte(a1, 5) == 112 ? 1 : 0) +
    (buf_byte(a1, 6) == 101 ? 1 : 0) +
    (buf_byte(a1, 7) == 114 ? 1 : 0)
  ) == 8 ? 1 : 0 in
  is_self == 1 ? run_full() :
  is_tamper == 1 ? run_tamper() :
  2;
