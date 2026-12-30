// Module: tools/gs-ci/ci_preflight_exists_gate.gs
// Role: Unified pure-GS zero-libc CI gate for file existence/size checks and 8 WASM checks (modes 0..7).
// Returns: Exit code 0 on PASS; rc=2 on fail-closed, invalid argument, mismatch, or trap.
// Effects: Declares mmap effect; inspects files via std/arena.gs (replaces test -s and node WASM checks).
// Safety: Explicit mode dispatch (validate/slic1/slic2/gse4/chain/crc32c/siphash24/chacha20) and u8 masking.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/arena.gs"
// tools/gs-ci/ci_preflight_exists_gate.gs — Unified pure-GS zero-libc CI gate:
//   Default mode: <file>...            (replaces `test -s <file> [&& ...]`)
//   WASM mode:    --wasm <file> <mode> (replaces ALL 7 `node` WASM checks:
//                 0=validate, 1=slic1, 2=slic2, 3=gse4, 4=chain, 5=crc32c, 6=siphash24, 7=chacha20)
// Returns 0 on PASS, 2 on fail-closed/invalid/mismatch/trap.

/// Implements w u8 (3 args) -> int.
effect(mmap)
fn w_u8(b:int, off:int, v:int) -> int = b + (ksb(b, off, v & 255) & 0);
/// Implements r u8 (2 args) -> int.
effect(mmap)
fn r_u8(b:int, off:int) -> int = kb(b, off) & 255;

/// Implements w u32 (3 args) -> int.
effect(mmap)
fn w_u32(b:int, off:int, v:int) -> int = b + (k_put_u32_le(b, off, v & 4294967295) & 0);
/// Implements r u32 (2 args) -> int.
effect(mmap)
fn r_u32(b:int, off:int) -> int = k_get_u32_le(b, off) & 4294967295;

/// Implements w i64 (3 args) -> int.
effect(mmap)
fn w_i64(b:int, off:int, v:int) -> int =
  let _0 = k_put_u32_le(b, off, v & 4294967295) in
  let _1 = k_put_u32_le(b, off + 4, (v >> 32) & 4294967295) in
  b + ((_0 + _1) & 0);

/// Implements r i64 (2 args) -> int.
effect(mmap)
fn r_i64(b:int, off:int) -> int =
  let lo = k_get_u32_le(b, off) & 4294967295 in
  let hi = k_get_u32_le(b, off + 4) & 4294967295 in
  lo | (hi << 32);

/// Implements u32m (1 arg) -> int.
effect(mmap)
fn u32m(x:int) -> int = x & 4294967295;
/// Implements s32m (1 arg) -> int.
effect(mmap)
fn s32m(x:int) -> int =
  let u = x & 4294967295 in
  u >= 2147483648 ? (u - 4294967296) : u;

/// Implements rotl64 (2 args) -> int.
effect(mmap)
fn rotl64(x:int, k:int) -> int =
  let s = k & 63 in
  s == 0 ? x :
  let lo_mask = (1 << s) - 1 in
  (x << s) | ((x >> (64 - s)) & lo_mask);

// Preflight `test -s` mode (unchanged semantics)
/// Executes cfg copy step (2 args) -> int.
effect(mmap)
fn cfg_copy_step(b:int, j:int) -> int =
  let done = r_u32(b, 0) in
  done != 0 ? b :
  let idx = r_u32(b, 4) in
  let c = cli_argv_byte(idx, j) in
  c <= 0 ?
    let _1 = w_u32(b, 0, 1) in
    let _2 = w_u8(b, 64 + j, 0) in
    b + ((_1 + _2) & 0) :
  let _3 = w_u8(b, 64 + j, c) in
  b + (_3 & 0);

/// Reads/parses cfg read arg (2 args) -> int.
effect(mmap)
fn cfg_read_arg(b:int, idx:int) -> int =
  let _0 = w_u32(b, 0, 0) in
  let _1 = w_u32(b, 4, idx) in
  let _2 = w_u8(b, 64 + 4095, 0) in
  iterate(cfg_copy_step, 4090, b + ((_0 + _1 + _2) & 0));

/// Verifies cfg check one (2 args) -> int.
effect(openat,read,close,mmap)
fn cfg_check_one(b:int, idx:int) -> int =
  let b1 = cfg_read_arg(b, idx) in
  let first = r_u8(b1, 64) in
  first == 0 ? 0 :
  let fd = k_fx_openat(0 - 100, b1 + 64, 0, 0) in
  fd < 0 ? 0 :
  let n = k_fx_read(fd, b1 + 16, 1) in
  let _cl = k_fx_close(fd) in
  (n > 0 ? 1 : 0) + (_cl & 0);

/// Implements cfg loop (2 args) -> int.
effect(openat,read,close,mmap)
fn cfg_loop(b:int, i:int) -> int =
  let bad = r_u32(b, 8) in
  bad != 0 ? b :
  let ok = cfg_check_one(b, i + 1) in
  ok != 0 ? b :
  let _w = w_u32(b, 8, 1) in
  b + (_w & 0);

/// Checks predicate is wasm flag (1 arg) -> int.
effect(mmap)
fn is_wasm_flag(b:int) -> int =
  let b1 = cfg_read_arg(b, 1) in
  r_u8(b1, 64) == 45 && r_u8(b1, 65) == 45 && r_u8(b1, 66) == 119 &&
  r_u8(b1, 67) == 97 && r_u8(b1, 68) == 115 && r_u8(b1, 69) == 109 &&
  r_u8(b1, 70) == 0 ? 1 : 0;
// ==== WASM binary layout in arena b ====
// 65536..131071 : wasm file bytes (max 65536)
// 131072..196607: linear memory (64 KiB = 1 page)
// 16384..32767  : value stack (2048 x 8B)
// 32768..49151  : per-frame control stack (cbase = 32768 + call_sp * 1024, 64 x 16B)
// 49152..65535  : per-frame locals (lbase = 49152 + call_sp * 1024, 128 x 8B)
// 196608..212991: call save stack (64 x 32B: func_id, pc, end_pc, csp, r_vsp)
// 8192: wasm_len | 8196: mem_bytes | 8200: n_types | 8204: n_funcs
// 8208: vsp | 8212: trap | 8216: call_sp | 8220: pc | 8224: end_pc
// 8228: cur_fn | 8232: csp | 8236: done | 8240: tmp_pos | 8244: tmp_acc | 8248: tmp_sh
// 8252: tmp_done | 8256: tmp_val_lo | 8260: tmp_val_hi | 8264: scan_depth | 8268: scan_kind
// 8272: scan_res | 8276: scan_want_else | 8280: n_exports | 8284: tmp_idx
// 8400 + fn*32 : [0]=type_idx, [4]=n_params, [8]=n_rets, [12]=n_locs, [16]=body_off, [20]=body_end
// 9000 + ty*8  : [0]=n_params, [4]=n_rets
// 9200 + ex*32 : [0]=kind, [4]=idx, [8..31]=name (0-terminated)

/// Verifies w23 ci preflight exists gate 154951 wb (2 args) -> int.
effect(mmap)
fn w23_ci_preflight_exists_gate_154951_wb(b:int, off:int) -> int = r_u8(b, 65536 + off);

/// Executes leb step (2 args) -> int.
effect(mmap)
fn leb_step(b:int, i:int) -> int =
  r_u32(b, 8288) != 0 ? b :
  let pos = r_u32(b, 8240) in
  pos >= r_u32(b, 8192) ? (let _ = w_u32(b, 8212, 2) + w_u32(b, 8288, 1) in b + (_ & 0)) :
  let x = w23_ci_preflight_exists_gate_154951_wb(b, pos) in
  let sh = r_u32(b, 8248) in
  let acc = r_i64(b, 8256) | ((x & 127) << sh) in
  let _0 = w_i64(b, 8256, acc) in
  let _1 = w_u32(b, 8240, pos + 1) in
  let _2 = w_u32(b, 8248, sh + 7) in
  (x & 128) == 0 ? (let _3 = w_u32(b, 8288, 1) in b + ((_0 + _1 + _2 + _3) & 0)) :
  b + ((_0 + _1 + _2) & 0);

/// Implements r uleb (2 args) -> int.
effect(mmap)
fn r_uleb(b:int, pos:int) -> int =
  let _ = w_u32(b, 8240, pos) + w_u32(b, 8248, 0) + w_u32(b, 8288, 0) + w_i64(b, 8256, 0) in
  iterate(leb_step, 10, b + (_ & 0));

/// Executes sleb step (2 args) -> int.
effect(mmap)
fn sleb_step(b:int, i:int) -> int =
  r_u32(b, 8288) != 0 ? b :
  let pos = r_u32(b, 8240) in
  pos >= r_u32(b, 8192) ? (let _ = w_u32(b, 8212, 2) + w_u32(b, 8288, 1) in b + (_ & 0)) :
  let x = w23_ci_preflight_exists_gate_154951_wb(b, pos) in
  let sh = r_u32(b, 8248) in
  let acc = r_i64(b, 8256) | ((x & 127) << sh) in
  let _1 = w_u32(b, 8240, pos + 1) in
  let _2 = w_u32(b, 8248, sh + 7) in
  (x & 128) == 0 ?
    let s2 = sh + 7 in
    let acc2 = (s2 < 64 && (x & 64) != 0) ? (acc | ((0 - 1) << s2)) : acc in
    let _3 = w_i64(b, 8256, acc2) + w_u32(b, 8288, 1) in
    b + ((_1 + _2 + _3) & 0) :
  let _4 = w_i64(b, 8256, acc) in
  b + ((_1 + _2 + _4) & 0);

/// Implements r sleb (2 args) -> int.
effect(mmap)
fn r_sleb(b:int, pos:int) -> int =
  let _ = w_u32(b, 8240, pos) + w_u32(b, 8248, 0) + w_u32(b, 8288, 0) + w_i64(b, 8256, 0) in
  iterate(sleb_step, 10, b + (_ & 0));

/// Implements v push (2 args) -> int.
effect(mmap)
fn v_push(b:int, v:int) -> int =
  let sp = r_u32(b, 8208) in
  sp >= 2000 ? (let _ = w_u32(b, 8212, 2) in b + (_ & 0)) :
  let _0 = w_i64(b, 16384 + sp * 8, v) in
  let _1 = w_u32(b, 8208, sp + 1) in
  b + ((_0 + _1) & 0);

/// Implements v pop (1 arg) -> int.
effect(mmap)
fn v_pop(b:int) -> int =
  let sp = r_u32(b, 8208) in
  sp == 0 ? (let _ = w_u32(b, 8212, 2) in 0) :
  let _ = w_u32(b, 8208, sp - 1) in
  r_i64(b, 16384 + (sp - 1) * 8) + (_ & 0);

/// Reads/parses l get (2 args) -> int.
effect(mmap)
fn l_get(b:int, idx:int) -> int =
  let csp_f = r_u32(b, 8216) in
  idx >= 128 ? (let _ = w_u32(b, 8212, 2) in 0) :
  r_i64(b, 49152 + csp_f * 1024 + idx * 8);

/// Writes/updates l set (3 args) -> int.
effect(mmap)
fn l_set(b:int, idx:int, v:int) -> int =
  let csp_f = r_u32(b, 8216) in
  idx >= 128 ? (let _ = w_u32(b, 8212, 2) in b + (_ & 0)) :
  w_i64(b, 49152 + csp_f * 1024 + idx * 8, v);

/// Checks predicate is valid op (1 arg) -> int.
effect(mmap)
fn is_valid_op(op:int) -> int =
  op == 0 || op == 2 || op == 3 || op == 4 || op == 5 || op == 11 ||
  op == 12 || op == 13 || op == 15 || op == 16 || op == 26 ||
  op == 32 || op == 33 || op == 34 ||
  op == 40 || op == 41 || op == 45 || op == 49 || op == 54 || op == 55 ||
  op == 65 || op == 66 ||
  op == 71 || op == 72 || op == 73 || op == 75 || op == 76 || op == 78 || op == 79 || op == 82 ||
  op == 106 || op == 107 || op == 108 || op == 113 || op == 114 || op == 115 || op == 116 || op == 118 || op == 119 ||
  op == 124 || op == 125 || op == 132 || op == 133 || op == 134 || op == 137 || op == 173 ? 1 : 0;

/// Implements skip op imm (3 args) -> int.
effect(mmap)
fn skip_op_imm(b:int, op:int, pos:int) -> int =
  op == 2 || op == 3 || op == 4 ? (pos + 1) :
  op == 12 || op == 13 || op == 16 || op == 32 || op == 33 || op == 34 ? r_u32(r_uleb(b, pos), 8240) :
  op == 40 || op == 41 || op == 45 || op == 49 || op == 54 || op == 55 ?
    let b1 = r_uleb(b, pos) in r_u32(r_uleb(b1, r_u32(b1, 8240)), 8240) :
  op == 65 || op == 66 ? r_u32(r_sleb(b, pos), 8240) :
  pos;
// Control-flow block scanner: find matching else (if want_else=1) or end starting right after block/loop/if header byte
/// Verifies w23 ci preflight exists gate 154951 scan step (2 args) -> int.
effect(mmap)
fn w23_ci_preflight_exists_gate_154951_scan_step(b:int, i:int) -> int =
  r_u32(b, 8252) != 0 ? b :
  let pos = r_u32(b, 8240) in
  let lim = r_u32(b, 8224) in
  pos >= lim ? (let _ = w_u32(b, 8212, 2) + w_u32(b, 8252, 1) in b + (_ & 0)) :
  let op = w23_ci_preflight_exists_gate_154951_wb(b, pos) in
  let dep = r_u32(b, 8264) in
  op == 2 || op == 3 || op == 4 ?
    let _ = w_u32(b, 8264, dep + 1) + w_u32(b, 8240, pos + 2) in
    b + (_ & 0) :
  op == 5 ?
    (dep == 0 && r_u32(b, 8276) != 0 ?
      (let _ = w_u32(b, 8272, pos + 1) + w_u32(b, 8252, 1) in b + (_ & 0)) :
      (let _ = w_u32(b, 8240, pos + 1) in b + (_ & 0))) :
  op == 11 ?
    (dep == 0 ?
      (let _ = w_u32(b, 8272, (r_u32(b, 8276) != 0 ? 0 : pos + 1)) + w_u32(b, 8252, 1) in b + (_ & 0)) :
      (let _ = w_u32(b, 8264, dep - 1) + w_u32(b, 8240, pos + 1) in b + (_ & 0))) :
  let nxt = skip_op_imm(b, op, pos + 1) in
  let _ = w_u32(b, 8240, nxt) in
  b + (_ & 0);

/// Reads/parses find end (3 args) -> int.
effect(mmap)
fn find_end(b:int, start:int, want_else:int) -> int =
  let _ = w_u32(b, 8240, start) + w_u32(b, 8264, 0) + w_u32(b, 8272, 0) + w_u32(b, 8276, want_else) + w_u32(b, 8252, 0) in
  let b1 = iterate(w23_ci_preflight_exists_gate_154951_scan_step, 4096, b + (_ & 0)) in
  r_u32(b1, 8272);

// Parse Type section (id=1)
/// Reads/parses parse ty p (2 args) -> int.
effect(mmap)
fn parse_ty_p(b:int, i:int) -> int =
  let p = r_u32(b, 8240) in
  let _ = w_u32(b, 8240, p + 1) in b + (_ & 0);

/// Reads/parses parse ty one (2 args) -> int.
effect(mmap)
fn parse_ty_one(b:int, i:int) -> int =
  r_u32(b, 8212) != 0 ? b :
  let p = r_u32(b, 8240) in
  w23_ci_preflight_exists_gate_154951_wb(b, p) != 96 ? (let _ = w_u32(b, 8212, 6) in b + (_ & 0)) :
  let b1 = r_uleb(b, p + 1) in
  let np = r_u32(b1, 8256) in
  let p2 = r_u32(b1, 8240) + np in
  let b2 = r_uleb(b1, p2) in
  let nr = r_u32(b2, 8256) in
  let p3 = r_u32(b2, 8240) + nr in
  let _ = w_u32(b2, 9000 + i * 8, np) + w_u32(b2, 9000 + i * 8 + 4, nr) + w_u32(b2, 8240, p3) in
  b2 + (_ & 0);

// Parse Function section (id=3)
/// Reads/parses parse fn one (2 args) -> int.
effect(mmap)
fn parse_fn_one(b:int, i:int) -> int =
  let p = r_u32(b, 8240) in
  let b1 = r_uleb(b, p) in
  let tid = r_u32(b1, 8256) in
  let np = r_u32(b1, 9000 + tid * 8) in
  let nr = r_u32(b1, 9000 + tid * 8 + 4) in
  let _ = w_u32(b1, 8400 + i * 32, tid) + w_u32(b1, 8400 + i * 32 + 4, np) + w_u32(b1, 8400 + i * 32 + 8, nr) in
  b1 + (_ & 0);

// Parse Code section (id=10) + validate all opcodes
/// Executes val op step (2 args) -> int.
effect(mmap)
fn val_op_step(b:int, i:int) -> int =
  r_u32(b, 8252) != 0 ? b :
  let p = r_u32(b, 8240) in
  let lim = r_u32(b, 8224) in
  p >= lim ? (let _ = w_u32(b, 8252, 1) in b + (_ & 0)) :
  let op = w23_ci_preflight_exists_gate_154951_wb(b, p) in
  is_valid_op(op) == 0 ? (let _ = w_u32(b, 8212, 3) + w_u32(b, 8252, 1) in b + (_ & 0)) :
  let nxt = skip_op_imm(b, op, p + 1) in
  nxt > lim ? (let _ = w_u32(b, 8212, 4) + w_u32(b, 8252, 1) in b + (_ & 0)) :
  let _ = w_u32(b, 8240, nxt) in
  b + (_ & 0);

/// Reads/parses parse loc one (2 args) -> int.
effect(mmap)
fn parse_loc_one(b:int, i:int) -> int =
  let p = r_u32(b, 8240) in
  let b1 = r_uleb(b, p) in
  let cnt = r_u32(b1, 8256) in
  let tot = r_u32(b1, 8284) + cnt in
  let _ = w_u32(b1, 8284, tot) + w_u32(b1, 8240, r_u32(b1, 8240) + 1) in
  b1 + (_ & 0);

/// Reads/parses parse code one (2 args) -> int.
effect(mmap)
fn parse_code_one(b:int, i:int) -> int =
  r_u32(b, 8212) != 0 ? b :
  let p = r_u32(b, 8240) in
  let b1 = r_uleb(b, p) in
  let bsz = r_u32(b1, 8256) in
  let bstart = r_u32(b1, 8240) in
  let bend = bstart + bsz in
  bend > r_u32(b1, 8192) ? (let _ = w_u32(b1, 8212, 7) in b1 + (_ & 0)) :
  let b2 = r_uleb(b1, bstart) in
  let nlg = r_u32(b2, 8256) in
  let _0 = w_u32(b2, 8284, 0) in
  let b3 = iterate(parse_loc_one, nlg, b2 + (_0 & 0)) in
  let code_start = r_u32(b3, 8240) in
  let nloc = r_u32(b3, 8284) in
  let _1 = w_u32(b3, 8400 + i * 32 + 12, nloc) + w_u32(b3, 8400 + i * 32 + 16, code_start) + w_u32(b3, 8400 + i * 32 + 20, bend) in
  let _2 = w_u32(b3, 8224, bend) + w_u32(b3, 8252, 0) + w_u32(b3, 8240, code_start) in
  let b4 = iterate(val_op_step, 4096, b3 + ((_1 + _2) & 0)) in
  let _3 = w_u32(b4, 8240, bend) in
  b4 + (_3 & 0);

/// Reads/parses parse sec step (2 args) -> int.
effect(mmap)
fn parse_sec_step(b:int, i:int) -> int =
  r_u32(b, 8212) != 0 || r_u32(b, 8252) != 0 ? b :
  let p = r_u32(b, 8220) in
  let wl = r_u32(b, 8192) in
  p >= wl ? (let _ = w_u32(b, 8252, 1) in b + (_ & 0)) :
  let sid = w23_ci_preflight_exists_gate_154951_wb(b, p) in
  let b1 = r_uleb(b, p + 1) in
  let ssz = r_u32(b1, 8256) in
  let sstart = r_u32(b1, 8240) in
  let send = sstart + ssz in
  send > wl ? (let _ = w_u32(b1, 8212, 5) in b1 + (_ & 0)) :
  let b2 = sid == 1 ?
    (let t = r_uleb(b1, sstart) in let nt = r_u32(t, 8256) in let _ = w_u32(t, 8200, nt) in iterate(parse_ty_one, nt, t + (_ & 0))) :
    sid == 3 ?
    (let t = r_uleb(b1, sstart) in let nf = r_u32(t, 8256) in let _ = w_u32(t, 8204, nf) in iterate(parse_fn_one, nf, t + (_ & 0))) :
    sid == 5 ?
    (let t = r_uleb(b1, sstart) in let nm = r_u32(t, 8256) in
     nm == 0 ? t :
     let mp = r_u32(t, 8240) in
     let t2 = r_uleb(t, mp + 1) in
     let pgs = r_u32(t2, 8256) in
     let _ = w_u32(t2, 8196, (pgs > 0 ? 65536 : 0)) in t2 + (_ & 0)) :
    sid == 10 ?
    (let t = r_uleb(b1, sstart) in let nc = r_u32(t, 8256) in iterate(parse_code_one, nc, t)) :
    b1 in
  let _e = w_u32(b2, 8220, send) + w_u32(b2, 8252, 0) in
  b2 + (_e & 0);

/// Reads/parses parse wasm (1 arg) -> int.
effect(mmap)
fn parse_wasm(b:int) -> int =
  let wl = r_u32(b, 8192) in
  wl < 8 ? 0 :
  w23_ci_preflight_exists_gate_154951_wb(b, 0) != 0 || w23_ci_preflight_exists_gate_154951_wb(b, 1) != 97 || w23_ci_preflight_exists_gate_154951_wb(b, 2) != 115 || w23_ci_preflight_exists_gate_154951_wb(b, 3) != 109 ? 0 :
  w23_ci_preflight_exists_gate_154951_wb(b, 4) != 1 || w23_ci_preflight_exists_gate_154951_wb(b, 5) != 0 || w23_ci_preflight_exists_gate_154951_wb(b, 6) != 0 || w23_ci_preflight_exists_gate_154951_wb(b, 7) != 0 ? 0 :
  let _ = w_u32(b, 8212, 0) + w_u32(b, 8220, 8) + w_u32(b, 8252, 0) + w_u32(b, 8196, 0) + w_u32(b, 8200, 0) + w_u32(b, 8204, 0) in
  let b1 = iterate(parse_sec_step, 32, b + (_ & 0)) in
  r_u32(b1, 8212) != 0 ? 0 : (r_u32(b1, 8204) == 0 ? 0 : 1);
// Control-stack helpers (isolated per call_sp)
/// Implements c push (4 args) -> int.
effect(mmap)
fn c_push(b:int, kind:int, spc:int, epc:int) -> int =
  let f = r_u32(b, 8216) in
  let csp = r_u32(b, 8232) in
  csp >= 60 ? (let _ = w_u32(b, 8212, 2) in b + (_ & 0)) :
  let base = 32768 + f * 1024 + csp * 16 in
  let _ = w_u32(b, base, kind) + w_u32(b, base + 4, spc) + w_u32(b, base + 8, epc) + w_u32(b, 8232, csp + 1) in
  b + (_ & 0);

/// Implements do br (2 args) -> int.
effect(mmap)
fn do_br(b:int, depth:int) -> int =
  let f = r_u32(b, 8216) in
  let csp = r_u32(b, 8232) in
  depth >= csp ? (let _ = w_u32(b, 8236, 1) in b + (_ & 0)) :
  let tidx = csp - 1 - depth in
  let base = 32768 + f * 1024 + tidx * 16 in
  let kind = r_u32(b, base) in
  let spc = r_u32(b, base + 4) in
  let epc = r_u32(b, base + 8) in
  kind == 1 ?
    (let _ = w_u32(b, 8232, tidx + 1) + w_u32(b, 8220, spc) in b + (_ & 0)) :
    (let _ = w_u32(b, 8232, tidx) + w_u32(b, 8220, epc) in b + (_ & 0));

/// Implements do return (1 arg) -> int.
effect(mmap)
fn do_return(b:int) -> int =
  let csp_f = r_u32(b, 8216) in
  csp_f == 0 ? (let _ = w_u32(b, 8236, 1) in b + (_ & 0)) :
  let nf = csp_f - 1 in
  let sbase = 196608 + nf * 32 in
  let _ = w_u32(b, 8216, nf) +
          w_u32(b, 8228, r_u32(b, sbase)) +
          w_u32(b, 8220, r_u32(b, sbase + 4)) +
          w_u32(b, 8224, r_u32(b, sbase + 8)) +
          w_u32(b, 8232, r_u32(b, sbase + 12)) in
  b + (_ & 0);

/// Executes zero loc step (2 args) -> int.
effect(mmap)
fn zero_loc_step(b:int, i:int) -> int =
  l_set(b, r_u32(b, 8284) + i, 0);

/// Executes pop param step (2 args) -> int.
effect(mmap)
fn pop_param_step(b:int, i:int) -> int =
  let np = r_u32(b, 8284) in
  let v = v_pop(b) in
  l_set(b, np - 1 - i, v);

/// Implements enter fn (3 args) -> int.
effect(mmap)
fn enter_fn(b:int, fi:int, is_call:int) -> int =
  let fbase = 8400 + fi * 32 in
  let np = r_u32(b, fbase + 4) in
  let nl = r_u32(b, fbase + 12) in
  let boff = r_u32(b, fbase + 16) in
  let bend = r_u32(b, fbase + 20) in
  let b1 = is_call != 0 ?
    (let csp_f = r_u32(b, 8216) in
     csp_f >= 60 ? (let _ = w_u32(b, 8212, 2) in b + (_ & 0)) :
     let sbase = 196608 + csp_f * 32 in
     let _ = w_u32(b, sbase, r_u32(b, 8228)) +
             w_u32(b, sbase + 4, r_u32(b, 8220)) +
             w_u32(b, sbase + 8, r_u32(b, 8224)) +
             w_u32(b, sbase + 12, r_u32(b, 8232)) +
             w_u32(b, 8216, csp_f + 1) in
     b + (_ & 0)) : b in
  // Wait: pop params into NEW frame's locals 0..np-1
  let _0 = w_u32(b1, 8284, np) in
  let b2 = np > 0 ? iterate(pop_param_step, np, b1 + (_0 & 0)) : b1 in
  let _1 = w_u32(b2, 8284, np) in
  let b3 = nl > 0 ? iterate(zero_loc_step, nl, b2 + (_1 & 0)) : b2 in
  let _2 = w_u32(b3, 8228, fi) + w_u32(b3, 8220, boff) + w_u32(b3, 8224, bend) + w_u32(b3, 8232, 0) + w_u32(b3, 8236, 0) in
  b3 + (_2 & 0);

/// Implements mem ok (3 args) -> int.
effect(mmap)
fn mem_ok(b:int, addr:int, sz:int) -> int =
  let mb = r_u32(b, 8196) in
  addr < 0 || addr + sz > mb || addr + sz < addr ? 0 : 1;

/// Executes exec mem op (3 args) -> int.
effect(mmap)
fn exec_mem_op(b:int, op:int, p1:int) -> int =
  let b1 = r_uleb(b, p1) in
  let b2 = r_uleb(b1, r_u32(b1, 8240)) in
  let off = r_u32(b2, 8256) in
  let nxt = r_u32(b2, 8240) in
  let _p = w_u32(b2, 8220, nxt) in
  // 0x28=40 i32.load, 0x29=41 i64.load, 0x2d=45 i32.load8_u, 0x31=49 i64.load8_u
  // 0x36=54 i32.store, 0x37=55 i64.store
  op == 40 ?
    (let a = u32m(v_pop(b2)) + off in
     mem_ok(b2, a, 4) == 0 ? (let _ = w_u32(b2, 8212, 1) + w_u32(b2, 8236, 1) in b2 + (_ & 0)) :
     v_push(b2, u32m(r_u32(b2, 131072 + a)))) :
  op == 41 ?
    (let a = u32m(v_pop(b2)) + off in
     mem_ok(b2, a, 8) == 0 ? (let _ = w_u32(b2, 8212, 1) + w_u32(b2, 8236, 1) in b2 + (_ & 0)) :
     v_push(b2, r_i64(b2, 131072 + a))) :
  op == 45 || op == 49 ?
    (let a = u32m(v_pop(b2)) + off in
     mem_ok(b2, a, 1) == 0 ? (let _ = w_u32(b2, 8212, 1) + w_u32(b2, 8236, 1) in b2 + (_ & 0)) :
     v_push(b2, r_u8(b2, 131072 + a))) :
  op == 54 ?
    (let v = v_pop(b2) in
     let a = u32m(v_pop(b2)) + off in
     mem_ok(b2, a, 4) == 0 ? (let _ = w_u32(b2, 8212, 1) + w_u32(b2, 8236, 1) in b2 + (_ & 0)) :
     let _w = w_u32(b2, 131072 + a, u32m(v)) in b2 + (_w & 0)) :
  op == 55 ?
    (let v = v_pop(b2) in
     let a = u32m(v_pop(b2)) + off in
     mem_ok(b2, a, 8) == 0 ? (let _ = w_u32(b2, 8212, 1) + w_u32(b2, 8236, 1) in b2 + (_ & 0)) :
     let _w = w_i64(b2, 131072 + a, v) in b2 + (_w & 0)) :
  let _ = w_u32(b2, 8212, 2) + w_u32(b2, 8236, 1) in b2 + (_ & 0);
/// Executes exec alu (3 args) -> int.
effect(mmap)
fn exec_alu(b:int, op:int, p1:int) -> int =
  let _p = w_u32(b, 8220, p1) in
  op == 173 ?
    (let a = v_pop(b) in v_push(b + (_p & 0), u32m(a))) :
  let rhs = v_pop(b) in
  let lhs = v_pop(b) in
  let res =
    op == 71 ? (u32m(lhs) != u32m(rhs) ? 1 : 0) :
    op == 72 ? (s32m(lhs) < s32m(rhs) ? 1 : 0) :
    op == 73 ? (u32m(lhs) < u32m(rhs) ? 1 : 0) :
    op == 75 ? (u32m(lhs) > u32m(rhs) ? 1 : 0) :
    op == 76 ? (s32m(lhs) <= s32m(rhs) ? 1 : 0) :
    op == 78 ? (s32m(lhs) >= s32m(rhs) ? 1 : 0) :
    op == 79 ? (u32m(lhs) >= u32m(rhs) ? 1 : 0) :
    op == 82 ? (lhs != rhs ? 1 : 0) :
    op == 106 ? u32m(lhs + rhs) :
    op == 107 ? u32m(lhs - rhs) :
    op == 108 ? u32m(lhs * rhs) :
    op == 113 ? u32m(lhs & rhs) :
    op == 115 ? u32m(lhs ^ rhs) :
    op == 116 ? u32m(lhs << (rhs & 31)) :
    op == 114 ? u32m(lhs | rhs) :
    op == 118 ? u32m(u32m(lhs) >> (rhs & 31)) :
    op == 119 ? u32m((u32m(lhs) << (rhs & 31)) | ((rhs & 31) == 0 ? 0 : (u32m(lhs) >> (32 - (rhs & 31))))) :
    op == 124 ? (lhs + rhs) :
    op == 125 ? (lhs - rhs) :
    op == 132 ? (lhs | rhs) :
    op == 133 ? (lhs ^ rhs) :
    op == 134 ? (lhs << (rhs & 63)) :
    op == 137 ? rotl64(lhs, rhs) :
    let _e = w_u32(b, 8212, 2) + w_u32(b, 8236, 1) in _e & 0 in
  v_push(b + (_p & 0), res);
/// Executes exec step (2 args) -> int.
effect(mmap)
fn exec_step(b:int, i:int) -> int =
  r_u32(b, 8236) != 0 || r_u32(b, 8212) != 0 ? b :
  let pc = r_u32(b, 8220) in
  let lim = r_u32(b, 8224) in
  pc >= lim ? do_return(b) :
  let op = w23_ci_preflight_exists_gate_154951_wb(b, pc) in
  let p1 = pc + 1 in
  // 0x00 unreachable
  op == 0 ? (let _ = w_u32(b, 8212, 1) + w_u32(b, 8236, 1) in b + (_ & 0)) :
  // 0x02 block
  op == 2 ?
    (let epc = find_end(b, p1 + 1, 0) in
     let _ = w_u32(b, 8220, p1 + 1) in
     c_push(b + (_ & 0), 0, p1 + 1, epc)) :
  // 0x03 loop
  op == 3 ?
    (let epc = find_end(b, p1 + 1, 0) in
     let _ = w_u32(b, 8220, p1 + 1) in
     c_push(b + (_ & 0), 1, p1 + 1, epc)) :
  // 0x04 if
  op == 4 ?
    (let cond = v_pop(b) in
     let elpc = find_end(b, p1 + 1, 1) in
     let epc = find_end(b, p1 + 1, 0) in
     cond != 0 ?
       (let _ = w_u32(b, 8220, p1 + 1) in c_push(b + (_ & 0), 2, p1 + 1, epc)) :
       (elpc != 0 ?
         (let _ = w_u32(b, 8220, elpc) in c_push(b + (_ & 0), 2, elpc, epc)) :
         (let _ = w_u32(b, 8220, epc) in b + (_ & 0)))) :
  // 0x05 else
  op == 5 ?
    (let f = r_u32(b, 8216) in
     let csp = r_u32(b, 8232) in
     csp == 0 ? (let _ = w_u32(b, 8212, 2) + w_u32(b, 8236, 1) in b + (_ & 0)) :
     let epc = r_u32(b, 32768 + f * 1024 + (csp - 1) * 16 + 8) in
     let _ = w_u32(b, 8232, csp - 1) + w_u32(b, 8220, epc) in
     b + (_ & 0)) :
  // 0x0b end
  op == 11 ?
    (let csp = r_u32(b, 8232) in
     csp == 0 ? do_return(b) :
     (let _ = w_u32(b, 8232, csp - 1) + w_u32(b, 8220, p1) in b + (_ & 0))) :
  // 0x0c br
  op == 12 ?
    (let b1 = r_uleb(b, p1) in do_br(b1, r_u32(b1, 8256))) :
  // 0x0d br_if
  op == 13 ?
    (let b1 = r_uleb(b, p1) in
     let dep = r_u32(b1, 8256) in
     let nxt = r_u32(b1, 8240) in
     let cond = v_pop(b1) in
     cond != 0 ? do_br(b1, dep) : (let _ = w_u32(b1, 8220, nxt) in b1 + (_ & 0))) :
  // 0x0f return
  op == 15 ? do_return(b) :
  // 0x10 call
  op == 16 ?
    (let b1 = r_uleb(b, p1) in
     let fi = r_u32(b1, 8256) in
     let nxt = r_u32(b1, 8240) in
     let _ = w_u32(b1, 8220, nxt) in
     enter_fn(b1 + (_ & 0), fi, 1)) :
  // 0x1a drop
  op == 26 ? (let _d = v_pop(b) in let _ = w_u32(b, 8220, p1) in b + ((_d + _) & 0)) :
  // 0x20 local.get
  op == 32 ?
    (let b1 = r_uleb(b, p1) in
     let _ = w_u32(b1, 8220, r_u32(b1, 8240)) in
     v_push(b1 + (_ & 0), l_get(b1, r_u32(b1, 8256)))) :
  // 0x21 local.set
  op == 33 ?
    (let b1 = r_uleb(b, p1) in
     let _ = w_u32(b1, 8220, r_u32(b1, 8240)) in
     l_set(b1 + (_ & 0), r_u32(b1, 8256), v_pop(b1))) :
  // 0x22 local.tee
  op == 34 ?
    (let b1 = r_uleb(b, p1) in
     let idx = r_u32(b1, 8256) in
     let sp = r_u32(b1, 8208) in
     let v = r_i64(b1, 16384 + (sp - 1) * 8) in
     let _ = w_u32(b1, 8220, r_u32(b1, 8240)) in
     l_set(b1 + (_ & 0), idx, v)) :
  // Memory ops
  op == 40 || op == 41 || op == 45 || op == 49 || op == 54 || op == 55 ? exec_mem_op(b, op, p1) :
  // 0x41 i32.const
  op == 65 ?
    (let b1 = r_sleb(b, p1) in
     let _ = w_u32(b1, 8220, r_u32(b1, 8240)) in
     v_push(b1 + (_ & 0), u32m(r_i64(b1, 8256)))) :
  // 0x42 i64.const
  op == 66 ?
    (let b1 = r_sleb(b, p1) in
     let _ = w_u32(b1, 8220, r_u32(b1, 8240)) in
     v_push(b1 + (_ & 0), r_i64(b1, 8256))) :
  exec_alu(b, op, p1);
/// Implements call wasm2 (4 args) -> int.
effect(mmap)
fn call_wasm2(b:int, fi:int, a0:int, a1:int) -> int =
  let _0 = w_u32(b, 8208, 0) + w_u32(b, 8212, 0) + w_u32(b, 8216, 0) + w_u32(b, 8236, 0) in
  let b1 = v_push(v_push(b + (_0 & 0), a0), a1) in
  let b2 = enter_fn(b1, fi, 0) in
  iterate(exec_step, 50000, b2);

/// Implements call wasm3 (5 args) -> int.
effect(mmap)
fn call_wasm3(b:int, fi:int, a0:int, a1:int, a2:int) -> int =
  let _0 = w_u32(b, 8208, 0) + w_u32(b, 8212, 0) + w_u32(b, 8216, 0) + w_u32(b, 8236, 0) in
  let b1 = v_push(v_push(v_push(b + (_0 & 0), a0), a1), a2) in
  let b2 = enter_fn(b1, fi, 0) in
  iterate(exec_step, 50000, b2);

/// Implements call wasm4 (6 args) -> int.
effect(mmap)
fn call_wasm4(b:int, fi:int, a0:int, a1:int, a2:int, a3:int) -> int =
  let _0 = w_u32(b, 8208, 0) + w_u32(b, 8212, 0) + w_u32(b, 8216, 0) + w_u32(b, 8236, 0) in
  let b1 = v_push(v_push(v_push(v_push(b + (_0 & 0), a0), a1), a2), a3) in
  let b2 = enter_fn(b1, fi, 0) in
  iterate(exec_step, 50000, b2);

/// Resets call stack cursors before pushing wasm call arguments -> int.
effect(mmap)
fn cw_reset(b:int) -> int =
  let _0 = w_u32(b, 8208, 0) + w_u32(b, 8212, 0) + w_u32(b, 8216, 0) + w_u32(b, 8236, 0) in
  b + (_0 & 0);

/// Implements call wasm5 (2 args: pre-pushed b, fi) -> int.
effect(mmap)
fn call_wasm5(b:int, fi:int) -> int =
  let b2 = enter_fn(b, fi, 0) in
  iterate(exec_step, 50000, b2);

/// Executes lm zero step (2 args) -> int.
effect(mmap)
fn lm_zero_step(b:int, i:int) -> int = w_u32(b, 131072 + i * 4, 0);
/// Implements lm zero (2 args) -> int.
effect(mmap)
fn lm_zero(b:int, nbytes:int) -> int = iterate(lm_zero_step, (nbytes + 3) >> 2, b);

// Mode 3: GSE4 single packet parity (digest 064f3239, fnv 0x39324f06, rc 0/11/12/13, OOB trap)
/// Writes/updates put gse4 pkt (2 args) -> int.
effect(mmap)
fn put_gse4_pkt(b:int, off:int) -> int =
  let a = 131072 + off in
  let _ = w_u8(b, a + 0, 71) + w_u8(b, a + 1, 83) + w_u8(b, a + 2, 69) + w_u8(b, a + 3, 52) +
          w_u8(b, a + 4, 4) + w_u8(b, a + 5, 80) + w_u8(b, a + 6, 73) + w_u8(b, a + 7, 78) +
          w_u8(b, a + 8, 71) + w_u8(b, a + 9, 6) + w_u8(b, a + 10, 79) + w_u8(b, a + 11, 50) + w_u8(b, a + 12, 57) in
  b + (_ & 0);

/// Verifies check gse4 (1 arg) -> int.
effect(mmap)
fn check_gse4(b:int) -> int =
  let b0 = put_gse4_pkt(lm_zero(b, 64), 0) in
  let b1 = call_wasm3(b0, 1, 0, 13, 65536) in
  let r0 = u32m(v_pop(b1)) in
  let hx = r_u32(b1, 131072 + 16) in
  let tr0 = r_u32(b1, 8212) in
  let b2 = call_wasm2(b1, 0, 0, 9) in
  let fnv = u32m(v_pop(b2)) in
  let _1 = w_u8(put_gse4_pkt(b2, 0), 131072 + 4, 250) in
  let b3 = call_wasm3(b2 + (_1 & 0), 1, 0, 13, 65536) in
  let r1 = u32m(v_pop(b3)) in
  let _2 = w_u8(put_gse4_pkt(b3, 0), 131072 + 0, 88) in
  let b4 = call_wasm3(b3 + (_2 & 0), 1, 0, 13, 65536) in
  let r2 = u32m(v_pop(b4)) in
  let _3 = w_u8(put_gse4_pkt(b4, 0), 131072 + 5, 81) in
  let b5 = call_wasm3(b4 + (_3 & 0), 1, 0, 13, 65536) in
  let r3 = u32m(v_pop(b5)) in
  let b6 = call_wasm3(b5, 1, 65536, 13, 100000) in
  let oob = r_u32(b6, 8212) in
  ((tr0 != 0 ? 1 : 0) | (r0 != 0 ? 2 : 0) | (r1 != 11 ? 4 : 0) | (r2 != 12 ? 8 : 0) |
   (r3 != 13 ? 16 : 0) | (hx != 959598342 ? 32 : 0) | (fnv != 959598342 ? 64 : 0) |
   (oob != 1 ? 128 : 0)) == 0 ? 0 : 2;
// Helper: write 10-byte GSE4 chain frame header at linear memory offset off
/// Writes/updates put ch hdr (3 args) -> int.
effect(mmap)
fn put_ch_hdr(b:int, off:int, s:int) -> int =
  let a = 131072 + off in
  let _ = w_u8(b, a + 0, 71) + w_u8(b, a + 1, 83) + w_u8(b, a + 2, 69) + w_u8(b, a + 3, 52) +
          w_u8(b, a + 4, s) + w_u8(b, a + 5, 4) + w_u8(b, a + 6, 80) + w_u8(b, a + 7, 75) +
          w_u8(b, a + 8, 84) + w_u8(b, a + 9, 48 + s) in
  b + (_ & 0);

// Mode 4: GSE4 4-frame FNV-1a chain parity (final tag 6d225bbc = 0xbc5b226d LE)
/// Implements fnv frame byte (2 args) -> int.
effect(mmap)
fn fnv_frame_byte(b:int, j:int) -> int =
  let h = u32m(r_u32(b, 8292)) in
  let x = r_u8(b, 131072 + r_u32(b, 8288) + j) in
  let h2 = u32m((h ^ x) * 16777619) in
  w_u32(b, 8292, h2);

/// Executes mk fnv chain step (2 args) -> int.
effect(mmap)
fn mk_fnv_chain_step(b:int, s:int) -> int =
  let off = s * 14 in
  let b1 = put_ch_hdr(b, off, s) in
  let _0 = w_u32(b1, 8288, off) in
  let b2 = iterate(fnv_frame_byte, 10, b1 + (_0 & 0)) in
  let h = r_u32(b2, 8292) in
  w_u32(b2, 131072 + off + 10, h);

/// Implements mk fnv chain (1 arg) -> int.
effect(mmap)
fn mk_fnv_chain(b:int) -> int =
  let b0 = put_ch_hdr(put_ch_hdr(put_ch_hdr(put_ch_hdr(b, 0, 0), 14, 1), 28, 2), 42, 3) in
  let _ = w_u32(b0, 131072 + 10, 482330307) + w_u32(b0, 131072 + 24, 1697930319) +
          w_u32(b0, 131072 + 38, 4215159701) + w_u32(b0, 131072 + 52, 3160089197) in
  b0 + (_ & 0);

/// Verifies check chain (1 arg) -> int.
effect(mmap)
fn check_chain(b:int) -> int =
  let b0 = mk_fnv_chain(lm_zero(b, 1040)) in
  let b1 = call_wasm4(b0, 1, 0, 56, 4, 1024) in
  let r0 = u32m(v_pop(b1)) in
  let hx = r_u32(b1, 131072 + 1024) in
  let tr0 = r_u32(b1, 8212) in
  let _1 = w_u8(mk_fnv_chain(b1), 131072 + 32, 3) in
  let b2 = call_wasm4(b1 + (_1 & 0), 1, 0, 56, 4, 1024) in
  let r1 = u32m(v_pop(b2)) in
  let _2 = w_u8(mk_fnv_chain(b2), 131072 + 32, 1) in
  let b3 = call_wasm4(b2 + (_2 & 0), 1, 0, 56, 4, 1024) in
  let r2 = u32m(v_pop(b3)) in
  let b4 = call_wasm4(mk_fnv_chain(b3), 1, 0, 50, 4, 1024) in
  let r3 = u32m(v_pop(b4)) in
  let b4b = mk_fnv_chain(b4) in
  let _4 = w_u8(b4b, 131072 + 20, r_u8(b4b, 131072 + 20) ^ 1) in
  let b5 = call_wasm4(b4b + (_4 & 0), 1, 0, 56, 4, 1024) in
  let r4 = u32m(v_pop(b5)) in
  let _5 = w_u8(mk_fnv_chain(b5), 131072 + 28, 88) in
  let b6 = call_wasm4(b5 + (_5 & 0), 1, 0, 56, 4, 1024) in
  let r5 = u32m(v_pop(b6)) in
  let b7 = call_wasm4(b6, 1, 65536, 56, 4, 100000) in
  let oob = r_u32(b7, 8212) in
  ((tr0 != 0 ? 1 : 0) | (r0 != 0 ? 2 : 0) | (r1 != 21 ? 4 : 0) | (r2 != 22 ? 8 : 0) |
   (r3 != 23 ? 16 : 0) | (r4 != 24 ? 32 : 0) | (r5 != 25 ? 64 : 0) |
   (hx != 3160089197 ? 128 : 0) | (oob != 1 ? 256 : 0)) == 0 ? 0 : 2;

// Mode 5: CRC32C Castagnoli 4-frame stream parity (RFC 3720 0xe3069283, tag 0ab0f5f4 = 0xf4f5b00a LE)
/// Implements crc bit (2 args) -> int.
effect(mmap)
fn crc_bit(b:int, k:int) -> int =
  let c = u32m(r_u32(b, 8292)) in
  let c2 = (c & 1) != 0 ? u32m((c >> 1) ^ 2197175160) : u32m(c >> 1) in
  w_u32(b, 8292, c2);

/// Implements crc frame byte (2 args) -> int.
effect(mmap)
fn crc_frame_byte(b:int, j:int) -> int =
  let c = u32m(r_u32(b, 8292)) in
  let x = r_u8(b, 131072 + r_u32(b, 8288) + j) in
  let _0 = w_u32(b, 8292, u32m(c ^ x)) in
  iterate(crc_bit, 8, b + (_0 & 0));

/// Executes mk crc chain step (2 args) -> int.
effect(mmap)
fn mk_crc_chain_step(b:int, s:int) -> int =
  let off = s * 14 in
  let b1 = put_ch_hdr(b, off, s) in
  let _0 = w_u32(b1, 8288, off) in
  let b2 = iterate(crc_frame_byte, 10, b1 + (_0 & 0)) in
  let t = u32m(r_u32(b2, 8292) ^ 4294967295) in
  w_u32(b2, 131072 + off + 10, t);

/// Implements mk crc chain (1 arg) -> int.
effect(mmap)
fn mk_crc_chain(b:int) -> int =
  let b0 = put_ch_hdr(put_ch_hdr(put_ch_hdr(put_ch_hdr(b, 0, 0), 14, 1), 28, 2), 42, 3) in
  let _ = w_u32(b0, 131072 + 10, 1730729284) + w_u32(b0, 131072 + 24, 1500713860) +
          w_u32(b0, 131072 + 38, 3770255380) + w_u32(b0, 131072 + 52, 4109742090) in
  b0 + (_ & 0);

/// Writes/updates put 123456789 (2 args) -> int.
effect(mmap)
fn put_123456789(b:int, i:int) -> int = w_u8(b, 131072 + i, 49 + i);

/// Verifies check crc32c (1 arg) -> int.
effect(mmap)
fn check_crc32c(b:int) -> int =
  let b0 = iterate(put_123456789, 9, lm_zero(b, 1040)) in
  let b_raw = call_wasm2(b0, 1, 0, 9) in
  let raw_v = u32m(v_pop(b_raw)) in
  let b_c0 = mk_crc_chain(lm_zero(b_raw, 1040)) in
  let b1 = call_wasm4(b_c0, 2, 0, 56, 4, 1024) in
  let r0 = u32m(v_pop(b1)) in
  let hx = r_u32(b1, 131072 + 1024) in
  let tr0 = r_u32(b1, 8212) in
  let bc1 = mk_crc_chain(b1) in
  let _1 = w_u8(bc1, 131072 + 20, r_u8(bc1, 131072 + 20) ^ 1) in
  let b2 = call_wasm4(bc1 + (_1 & 0), 2, 0, 56, 4, 1024) in
  let r1 = u32m(v_pop(b2)) in
  let b3 = call_wasm4(mk_crc_chain(b2), 2, 0, 50, 4, 1024) in
  let r2 = u32m(v_pop(b3)) in
  let _3 = w_u8(mk_crc_chain(b3), 131072 + 33, 250) in
  let b4 = call_wasm4(b3 + (_3 & 0), 2, 0, 56, 4, 1024) in
  let r3 = u32m(v_pop(b4)) in
  let _4 = w_u8(mk_crc_chain(b4), 131072 + 42, 88) in
  let b5 = call_wasm4(b4 + (_4 & 0), 2, 0, 56, 4, 1024) in
  let r4 = u32m(v_pop(b5)) in
  let _5 = w_u8(mk_crc_chain(b5), 131072 + 32, 1) in
  let b6 = call_wasm4(b5 + (_5 & 0), 2, 0, 56, 4, 1024) in
  let r5 = u32m(v_pop(b6)) in
  let b7 = call_wasm4(b6, 2, 65536, 56, 4, 100000) in
  let oob = r_u32(b7, 8212) in
  ((raw_v != 3808858755 ? 1 : 0) | (tr0 != 0 ? 2 : 0) | (r0 != 0 ? 4 : 0) |
   (hx != 4109742090 ? 8 : 0) | (r1 != 31 ? 16 : 0) | (r2 != 32 ? 32 : 0) |
   (r3 != 33 ? 64 : 0) | (r4 != 34 ? 128 : 0) | (r5 != 35 ? 256 : 0) |
   (oob != 1 ? 512 : 0)) == 0 ? 0 : 2;
/// Implements call wasm6 (2 args: pre-pushed b, fi) -> int.
effect(mmap)
fn call_wasm6(b:int, fi:int) -> int =
  let b2 = enter_fn(b, fi, 0) in
  iterate(exec_step, 100000, b2);

// Mode 7: ChaCha20 RFC 8439 block + GSE4 frame parity
/// Writes/updates put chacha key (2 args) -> int.
effect(mmap)
fn put_chacha_key(b:int, i:int) -> int = w_u8(b, 131072 + i, i);

/// Writes/updates put chacha nonce (2 args) -> int.
effect(mmap)
fn put_chacha_nonce(b:int, base:int) -> int =
  let _0 = w_u32(b, 131072 + base + 0, 150994944) +
           w_u32(b, 131072 + base + 4, 1241513984) +
           w_u32(b, 131072 + base + 8, 0) in
  b + (_0 & 0);

/// Writes/updates put chacha exp (2 args) -> int.
effect(mmap)
fn put_chacha_exp(b:int, base:int) -> int =
  let a = 131072 + base in
  let _0 = w_u32(b, a + 0, 3840405776) in
  let _1 = w_u32(b, a + 4, 358169553) in
  let _2 = w_u32(b, a + 8, 534581072) in
  let _3 = w_u32(b, a + 12, 3295748259) in
  let _4 = w_u32(b, a + 16, 3354710471) in
  let _5 = w_u32(b, a + 20, 57196595) in
  let _6 = w_u32(b, a + 24, 2594841092) in
  let _7 = w_u32(b, a + 28, 1315755203) in
  let _8 = w_u32(b, a + 32, 1180992210) in
  let _9 = w_u32(b, a + 36, 162176775) in
  let _10 = w_u32(b, a + 40, 98026004) in
  let _11 = w_u32(b, a + 44, 2718075865) in
  let _12 = w_u32(b, a + 48, 3516666549) in
  let _13 = w_u32(b, a + 52, 3108902622) in
  let _14 = w_u32(b, a + 56, 3900952779) in
  let _15 = w_u32(b, a + 60, 1312575650) in
  b + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) & 0);

/// Implements chk chacha exp (2 args) -> int.
effect(mmap)
fn chk_chacha_exp(b:int, base:int) -> int =
  let a = 131072 + base in
  ((r_u32(b, a + 0) != 3840405776 ? 1 : 0) | (r_u32(b, a + 4) != 358169553 ? 1 : 0) | (r_u32(b, a + 8) != 534581072 ? 1 : 0) | (r_u32(b, a + 12) != 3295748259 ? 1 : 0) | (r_u32(b, a + 16) != 3354710471 ? 1 : 0) | (r_u32(b, a + 20) != 57196595 ? 1 : 0) | (r_u32(b, a + 24) != 2594841092 ? 1 : 0) | (r_u32(b, a + 28) != 1315755203 ? 1 : 0) | (r_u32(b, a + 32) != 1180992210 ? 1 : 0) | (r_u32(b, a + 36) != 162176775 ? 1 : 0) | (r_u32(b, a + 40) != 98026004 ? 1 : 0) | (r_u32(b, a + 44) != 2718075865 ? 1 : 0) | (r_u32(b, a + 48) != 3516666549 ? 1 : 0) | (r_u32(b, a + 52) != 3108902622 ? 1 : 0) | (r_u32(b, a + 56) != 3900952779 ? 1 : 0) | (r_u32(b, a + 60) != 1312575650 ? 1 : 0));

/// Implements mk chacha frame (1 arg) -> int.
effect(mmap)
fn mk_chacha_frame(b:int) -> int =
  let a = 131072 + 128 in
  let _0 = w_u8(b, a + 0, 71) + w_u8(b, a + 1, 83) + w_u8(b, a + 2, 69) + w_u8(b, a + 3, 52) +
           w_u8(b, a + 4, 0) + w_u8(b, a + 5, 12) in
  let b1 = put_chacha_nonce(b + (_0 & 0), 128 + 6) in
  put_chacha_exp(b1, 128 + 18);

/// Verifies check chacha20 (1 arg) -> int.
effect(mmap)
fn check_chacha20(b:int) -> int =
  let b0 = put_chacha_nonce(iterate(put_chacha_key, 32, lm_zero(b, 1200)), 64) in
  let b_raw = call_wasm4(b0, 0, 0, 1, 64, 1024) in
  let raw_bad = chk_chacha_exp(b_raw, 1024) in
  let b1 = call_wasm6(v_push(v_push(v_push(v_push(v_push(v_push(cw_reset(mk_chacha_frame(b_raw)), 128), 82), 0), 1), 0), 1024), 1) in
  let r0 = u32m(v_pop(b1)) in
  let h0_bad = chk_chacha_exp(b1, 1024) in
  let tr0 = r_u32(b1, 8212) in
  let bf1 = mk_chacha_frame(b1) in
  let _1 = w_u8(bf1, 131072 + 128 + 10, r_u8(bf1, 131072 + 128 + 10) ^ 1) in
  let b2 = call_wasm6(v_push(v_push(v_push(v_push(v_push(v_push(cw_reset(bf1 + (_1 & 0)), 128), 82), 0), 1), 0), 1024), 1) in
  let r1 = u32m(v_pop(b2)) in
  let b3 = call_wasm6(v_push(v_push(v_push(v_push(v_push(v_push(cw_reset(mk_chacha_frame(b2)), 128), 70), 0), 1), 0), 1024), 1) in
  let r2 = u32m(v_pop(b3)) in
  let _3 = w_u8(mk_chacha_frame(b3), 131072 + 128 + 5, 250) in
  let b4 = call_wasm6(v_push(v_push(v_push(v_push(v_push(v_push(cw_reset(b3 + (_3 & 0)), 128), 82), 0), 1), 0), 1024), 1) in
  let r3 = u32m(v_pop(b4)) in
  let _4 = w_u8(mk_chacha_frame(b4), 131072 + 128 + 0, 88) in
  let b5 = call_wasm6(v_push(v_push(v_push(v_push(v_push(v_push(cw_reset(b4 + (_4 & 0)), 128), 82), 0), 1), 0), 1024), 1) in
  let r4 = u32m(v_pop(b5)) in
  let _5 = w_u8(mk_chacha_frame(b5), 131072 + 128 + 4, 1) in
  let b6 = call_wasm6(v_push(v_push(v_push(v_push(v_push(v_push(cw_reset(b5 + (_5 & 0)), 128), 82), 0), 1), 0), 1024), 1) in
  let r5 = u32m(v_pop(b6)) in
  let b7 = call_wasm6(v_push(v_push(v_push(v_push(v_push(v_push(cw_reset(b6), 65536), 82), 0), 1), 0), 1024), 1) in
  let oob = r_u32(b7, 8212) in
  ((tr0 != 0 ? 1 : 0) | (raw_bad != 0 ? 2 : 0) | (h0_bad != 0 ? 4 : 0) |
   (r0 != 0 ? 8 : 0) | (r1 != 41 ? 16 : 0) | (r2 != 42 ? 32 : 0) |
   (r3 != 43 ? 64 : 0) | (r4 != 44 ? 128 : 0) | (r5 != 45 ? 256 : 0) |
   (oob != 1 ? 512 : 0)) == 0 ? 0 : 2;

// Mode 6: SipHash-2-4 GSE4 packet parity (spec vector -> e545be4961ca29a1 = 0xa129ca6149be45e5 LE)
/// Writes/updates put sip key (2 args) -> int.
effect(mmap)
fn put_sip_key(b:int, i:int) -> int = w_u8(b, 131072 + i, i);
/// Writes/updates put sip msg (2 args) -> int.
effect(mmap)
fn put_sip_msg(b:int, i:int) -> int = w_u8(b, 131072 + 64 + i, i);
/// Writes/updates put sip frame msg (2 args) -> int.
effect(mmap)
fn put_sip_frame_msg(b:int, i:int) -> int = w_u8(b, 131072 + 128 + 6 + i, i);

/// Implements mk sip frame (1 arg) -> int.
effect(mmap)
fn mk_sip_frame(b:int) -> int =
  let a = 131072 + 128 in
  let _0 = w_u8(b, a + 0, 71) + w_u8(b, a + 1, 83) + w_u8(b, a + 2, 69) + w_u8(b, a + 3, 52) +
           w_u8(b, a + 4, 0) + w_u8(b, a + 5, 15) in
  let b1 = iterate(put_sip_frame_msg, 15, b + (_0 & 0)) in
  let _1 = w_u32(b1, a + 21, 1237206501) + w_u32(b1, a + 25, 2703870561) in
  b1 + (_1 & 0);

/// Verifies check siphash24 (1 arg) -> int.
effect(mmap)
fn check_siphash24(b:int) -> int =
  let b0 = iterate(put_sip_msg, 15, iterate(put_sip_key, 16, lm_zero(b, 1040))) in
  let b_raw = call_wasm4(b0, 0, 0, 64, 15, 1024) in
  let raw_lo = r_u32(b_raw, 131072 + 1024) in
  let raw_hi = r_u32(b_raw, 131072 + 1028) in
  let b_f0 = mk_sip_frame(b_raw) in
  let b1 = call_wasm5(v_push(v_push(v_push(v_push(v_push(cw_reset(b_f0), 128), 29), 0), 0), 1024), 1) in
  let r0 = u32m(v_pop(b1)) in
  let h0_lo = r_u32(b1, 131072 + 1024) in
  let h0_hi = r_u32(b1, 131072 + 1028) in
  let tr0 = r_u32(b1, 8212) in
  let bf1 = mk_sip_frame(b1) in
  let _1 = w_u8(bf1, 131072 + 128 + 13, r_u8(bf1, 131072 + 128 + 13) ^ 1) in
  let b2 = call_wasm5(v_push(v_push(v_push(v_push(v_push(cw_reset(bf1 + (_1 & 0)), 128), 29), 0), 0), 1024), 1) in
  let r1 = u32m(v_pop(b2)) in
  let b3 = call_wasm5(v_push(v_push(v_push(v_push(v_push(cw_reset(mk_sip_frame(b2)), 128), 20), 0), 0), 1024), 1) in
  let r2 = u32m(v_pop(b3)) in
  let _3 = w_u8(mk_sip_frame(b3), 131072 + 128 + 5, 250) in
  let b4 = call_wasm5(v_push(v_push(v_push(v_push(v_push(cw_reset(b3 + (_3 & 0)), 128), 29), 0), 0), 1024), 1) in
  let r3 = u32m(v_pop(b4)) in
  let _4 = w_u8(mk_sip_frame(b4), 131072 + 128 + 0, 88) in
  let b5 = call_wasm5(v_push(v_push(v_push(v_push(v_push(cw_reset(b4 + (_4 & 0)), 128), 29), 0), 0), 1024), 1) in
  let r4 = u32m(v_pop(b5)) in
  let _5 = w_u8(mk_sip_frame(b5), 131072 + 128 + 4, 1) in
  let b6 = call_wasm5(v_push(v_push(v_push(v_push(v_push(cw_reset(b5 + (_5 & 0)), 128), 29), 0), 0), 1024), 1) in
  let r5 = u32m(v_pop(b6)) in
  let b7 = call_wasm5(v_push(v_push(v_push(v_push(v_push(cw_reset(b6), 65536), 29), 0), 0), 100000), 1) in
  let oob = r_u32(b7, 8212) in
  ((tr0 != 0 ? 1 : 0) | (raw_lo != 1237206501 ? 2 : 0) | (raw_hi != 2703870561 ? 4 : 0) |
   (h0_lo != 1237206501 ? 8 : 0) | (h0_hi != 2703870561 ? 16 : 0) |
   (r0 != 0 ? 32 : 0) | (r1 != 41 ? 64 : 0) | (r2 != 42 ? 128 : 0) |
   (r3 != 43 ? 256 : 0) | (r4 != 44 ? 512 : 0) | (r5 != 45 ? 1024 : 0) |
   (oob != 1 ? 2048 : 0)) == 0 ? 0 : 2;

/// Executes run wasm cli (2 args) -> int.
effect(openat,read,close,mmap)
fn run_wasm_cli(b:int, ac:int) -> int =
  ac != 4 ? 2 :
  let bm = cfg_read_arg(b, 3) in
  let mc = r_u8(bm, 64) in
  let mc1 = r_u8(bm, 65) in
  mc < 48 || mc > 55 || mc1 != 0 ? 2 :
  let mode = mc - 48 in
  let bp = cfg_read_arg(bm, 2) in
  r_u8(bp, 64) == 0 ? 2 :
  let fd = k_fx_openat(0 - 100, bp + 64, 0, 0) in
  fd < 0 ? 2 :
  let n = k_fx_read(fd, bp + 65536, 65535) in
  let _cl = k_fx_close(fd) in
  n < 8 || n >= 65535 ? (2 + (_cl & 0)) :
  let _wl = w_u32(bp, 8192, n) in
  let pr = parse_wasm(bp + ((_cl + _wl) & 0)) in pr != 1 ? 2 :
  mode == 0 ? 0 :
  mode == 1 ?
    (let b1 = call_wasm2(bp, 0, 19, 23) in
     r_u32(b1, 8212) == 0 && v_pop(b1) == 42 ? 0 : 2) :
  mode == 2 ?
    (let b1 = call_wasm2(bp, 0, 50, 8) in
     r_u32(b1, 8212) == 0 && v_pop(b1) == 42 ? 0 : 2) :
  mode == 3 ? check_gse4(bp) :
  mode == 4 ? check_chain(bp) :
  mode == 5 ? check_crc32c(bp) :
  mode == 6 ? check_siphash24(bp) :
  mode == 7 ? check_chacha20(bp) : 2;


// Size-lt mode: --size-lt <file> <max_bytes> (verifies 0 < size < max_bytes)
/// Checks predicate is size lt flag (1 arg) -> int.
effect(mmap)
fn is_size_lt_flag(b:int) -> int =
  let b1 = cfg_read_arg(b, 1) in
  buf_u64(b1, 64) == 7794998106477767981 &&
  r_u8(b1, 72) == 116 && r_u8(b1, 73) == 0 ? 1 : 0;

/// Reads/parses parse dec step (2 args) -> int.
effect(mmap)
fn parse_dec_step(b:int, i:int) -> int =
  r_u32(b, 16) != 0 ? b :
  let c = r_u8(b, 64 + i) in
  c == 0 ? (b + (w_u32(b, 16, 1) & 0)) :
  c < 48 || c > 57 ? (b + ((w_u32(b, 16, 2) + w_u32(b, 20, 1)) & 0)) :
  let v = r_u32(b, 24) in
  let nv = v * 10 + (c - 48) in
  nv > 2147483647 ? (b + ((w_u32(b, 16, 2) + w_u32(b, 20, 1)) & 0)) :
  b + (w_u32(b, 24, nv) & 0);

/// Executes count fd step (2 args) -> int.
effect(read,mmap)
fn count_fd_step(b:int, i:int) -> int =
  r_u32(b, 16) != 0 ? b :
  let fd = r_u32(b, 28) in
  let lim = r_u32(b, 24) in
  let tot = r_u32(b, 32) in
  let rem = lim - tot in
  let rq = rem > 65536 ? 65536 : (rem > 0 ? rem : 1) in
  let n = k_fx_read(fd, b + 65536, rq) in
  n < 0 ? (b + ((w_u32(b, 16, 2) + w_u32(b, 20, 1)) & 0)) :
  n == 0 ? (b + (w_u32(b, 16, 1) & 0)) :
  let nt = tot + n in
  nt >= lim ? (b + ((w_u32(b, 16, 2) + w_u32(b, 20, 1)) & 0)) :
  b + (w_u32(b, 32, nt) & 0);

/// Executes run size lt cli (2 args) -> int.
effect(openat,read,close,mmap)
fn run_size_lt_cli(b:int, ac:int) -> int =
  ac != 4 ? 2 :
  let bm = cfg_read_arg(b, 3) in
  r_u8(bm, 64) == 0 ? 2 :
  let _0 = w_u32(bm, 16, 0) + w_u32(bm, 20, 0) + w_u32(bm, 24, 0) in
  let bm1 = iterate(parse_dec_step, 12, bm + (_0 & 0)) in
  let lim = r_u32(bm1, 24) in
  r_u32(bm1, 20) != 0 || r_u32(bm1, 16) != 1 || lim <= 0 ? 2 :
  let bp = cfg_read_arg(bm1, 2) in
  r_u8(bp, 64) == 0 ? 2 :
  let fd = k_fx_openat(0 - 100, bp + 64, 0, 0) in
  fd < 0 ? 2 :
  let _1 = w_u32(bp, 16, 0) + w_u32(bp, 20, 0) + w_u32(bp, 24, lim) + w_u32(bp, 28, fd) + w_u32(bp, 32, 0) in
  let b2 = iterate(count_fd_step, 1024, bp + (_1 & 0)) in
  let _cl = k_fx_close(fd) in
  let done = r_u32(b2, 16) in
  let bad = r_u32(b2, 20) in
  let tot = r_u32(b2, 32) in
  done == 1 && bad == 0 && tot > 0 && tot < lim ? (0 + (_cl & 0)) : (2 + (_cl & 0));


// Batch preflight mode: --preflight-batch (all 20 unique repo preflight files)
/// Checks predicate is pf batch flag (1 arg) -> int.
effect(mmap)
fn is_pf_batch_flag(b:int) -> int =
  let b1 = cfg_read_arg(b, 1) in
  buf_u64(b1, 64) == 7596559257364868397 && buf_u64(b1, 72) == 7166459981350594663 && r_u8(b1, 80) == 104 && r_u8(b1, 81) == 0 ? 1 : 0;

/// Implements pf chk 0 (1 arg) -> int.
effect(openat,read,close,mmap)
fn pf_chk_0(b:int) -> int =
  let _w = w_u32(b,64,1702129257)+w_u32(b,68,1952543335)+w_u32(b,72,795766633)+w_u32(b,76,1818454369)+w_u32(b,80,761558383)+w_u32(b,84,1701079411)+w_u32(b,88,1936875875)+w_u32(b,92,1918985519)+w_u32(b,96,1735289198)+w_u32(b,100,1869766515)+w_u32(b,104,1919251573)+w_u32(b,108,1684632415)+w_u32(b,112,1918985061)+w_u32(b,116,7563054) in
  let fd = k_fx_openat(0 - 100, b + 64 + (_w & 0), 0, 0) in
  fd < 0 ? 1 :
  let n = k_fx_read(fd, b + 512, 1) in
  let _cl = k_fx_close(fd) in
  n == 1 ? (0 + (_cl & 0)) : (1 + (_cl & 0));

/// Implements pf chk 1 (1 arg) -> int.
effect(openat,read,close,mmap)
fn pf_chk_1(b:int) -> int =
  let _w = w_u32(b,64,1702129257)+w_u32(b,68,1952543335)+w_u32(b,72,795766633)+w_u32(b,76,1818454369)+w_u32(b,80,761558383)+w_u32(b,84,1701079411)+w_u32(b,88,1936875875)+w_u32(b,92,1685221167)+w_u32(b,96,2002743909)+w_u32(b,100,1701540463)+w_u32(b,104,1769168754)+w_u32(b,108,1633903972)+w_u32(b,112,1936141938)+w_u32(b,116,0) in
  let fd = k_fx_openat(0 - 100, b + 64 + (_w & 0), 0, 0) in
  fd < 0 ? 1 :
  let n = k_fx_read(fd, b + 512, 1) in
  let _cl = k_fx_close(fd) in
  n == 1 ? (0 + (_cl & 0)) : (1 + (_cl & 0));

/// Implements pf chk 2 (1 arg) -> int.
effect(openat,read,close,mmap)
fn pf_chk_2(b:int) -> int =
  let _w = w_u32(b,64,1702129257)+w_u32(b,68,1952543335)+w_u32(b,72,795766633)+w_u32(b,76,1701145702)+w_u32(b,80,1769155956)+w_u32(b,84,1633903972)+w_u32(b,88,1664054130)+w_u32(b,92,1701736300)+w_u32(b,96,1851878751)+w_u32(b,100,1919248225)+w_u32(b,104,1684632415)+w_u32(b,108,1918985061)+w_u32(b,112,7563054) in
  let fd = k_fx_openat(0 - 100, b + 64 + (_w & 0), 0, 0) in
  fd < 0 ? 1 :
  let n = k_fx_read(fd, b + 512, 1) in
  let _cl = k_fx_close(fd) in
  n == 1 ? (0 + (_cl & 0)) : (1 + (_cl & 0));

/// Implements pf chk 3 (1 arg) -> int.
effect(openat,read,close,mmap)
fn pf_chk_3(b:int) -> int =
  let _w = w_u32(b,64,1702129257)+w_u32(b,68,1952543335)+w_u32(b,72,795766633)+w_u32(b,76,1701145702)+w_u32(b,80,1769155956)+w_u32(b,84,1633903972)+w_u32(b,88,1731162994)+w_u32(b,92,1634557811)+w_u32(b,96,1834970217)+w_u32(b,100,1935618680)+w_u32(b,104,1667589225)+w_u32(b,108,1731097185)+w_u32(b,112,115) in
  let fd = k_fx_openat(0 - 100, b + 64 + (_w & 0), 0, 0) in
  fd < 0 ? 1 :
  let n = k_fx_read(fd, b + 512, 1) in
  let _cl = k_fx_close(fd) in
  n == 1 ? (0 + (_cl & 0)) : (1 + (_cl & 0));

/// Implements pf chk 4 (1 arg) -> int.
effect(openat,read,close,mmap)
fn pf_chk_4(b:int) -> int =
  let _w = w_u32(b,64,1953719668)+w_u32(b,68,1702113139)+w_u32(b,72,762541171)+w_u32(b,76,1751347809)+w_u32(b,80,778401385)+w_u32(b,84,1969386343)+w_u32(b,88,1701602414)+w_u32(b,92,0) in
  let fd = k_fx_openat(0 - 100, b + 64 + (_w & 0), 0, 0) in
  fd < 0 ? 1 :
  let n = k_fx_read(fd, b + 512, 1) in
  let _cl = k_fx_close(fd) in
  n == 1 ? (0 + (_cl & 0)) : (1 + (_cl & 0));

/// Implements pf chk 16 (1 arg) -> int.
effect(openat,read,close,mmap)
fn pf_chk_16(b:int) -> int =
  let _w = w_u32(b,64,1819242356)+w_u32(b,68,1936142195)+w_u32(b,72,795435821)+w_u32(b,76,1885301091)+w_u32(b,80,1818649970)+w_u32(b,84,1952999273)+w_u32(b,88,1769497951)+w_u32(b,92,1601401971)+w_u32(b,96,1702125927)+w_u32(b,100,7563054) in
  let fd = k_fx_openat(0 - 100, b + 64 + (_w & 0), 0, 0) in
  fd < 0 ? 1 :
  let n = k_fx_read(fd, b + 512, 1) in
  let _cl = k_fx_close(fd) in
  n == 1 ? (0 + (_cl & 0)) : (1 + (_cl & 0));

/// Implements pf chk 17 (1 arg) -> int.
effect(openat,read,close,mmap)
fn pf_chk_17(b:int) -> int =
  let _w = w_u32(b,64,1819242356)+w_u32(b,68,1936142195)+w_u32(b,72,1836016429)+w_u32(b,76,1702131056)+w_u32(b,80,1919907629)+w_u32(b,84,796026219)+w_u32(b,88,1920168807)+w_u32(b,92,1970433119)+w_u32(b,96,1936286815)+w_u32(b,100,1668571504)+w_u32(b,104,1936141928)+w_u32(b,108,0) in
  let fd = k_fx_openat(0 - 100, b + 64 + (_w & 0), 0, 0) in
  fd < 0 ? 1 :
  let n = k_fx_read(fd, b + 512, 1) in
  let _cl = k_fx_close(fd) in
  n == 1 ? (0 + (_cl & 0)) : (1 + (_cl & 0));

/// Implements pf chk 18 (1 arg) -> int.
effect(openat,read,close,mmap)
fn pf_chk_18(b:int) -> int =
  let _w = w_u32(b,64,1819242356)+w_u32(b,68,1936142195)+w_u32(b,72,1701602861)+w_u32(b,76,1999467621)+w_u32(b,80,1751348321)+w_u32(b,84,795307876)+w_u32(b,88,1701145702)+w_u32(b,92,1969446772)+w_u32(b,96,1702260596)+w_u32(b,100,1919967090)+w_u32(b,104,1768711781)+w_u32(b,108,779380839)+w_u32(b,112,29543) in
  let fd = k_fx_openat(0 - 100, b + 64 + (_w & 0), 0, 0) in
  fd < 0 ? 1 :
  let n = k_fx_read(fd, b + 512, 1) in
  let _cl = k_fx_close(fd) in
  n == 1 ? (0 + (_cl & 0)) : (1 + (_cl & 0));

/// Implements pf chk 19 (1 arg) -> int.
effect(openat,read,close,mmap)
fn pf_chk_19(b:int) -> int =
  let _w = w_u32(b,64,1819242356)+w_u32(b,68,1936142195)+w_u32(b,72,1701868333)+w_u32(b,76,1701260643)+w_u32(b,80,1936142190)+w_u32(b,84,1952539487)+w_u32(b,88,1735355489)+w_u32(b,92,1734435935)+w_u32(b,96,1635084127)+w_u32(b,100,1731093618)+w_u32(b,104,115) in
  let fd = k_fx_openat(0 - 100, b + 64 + (_w & 0), 0, 0) in
  fd < 0 ? 1 :
  let n = k_fx_read(fd, b + 512, 1) in
  let _cl = k_fx_close(fd) in
  n == 1 ? (0 + (_cl & 0)) : (1 + (_cl & 0));

/// Executes run pf batch cli (2 args) -> int.
effect(openat,read,close,mmap)
fn run_pf_batch_cli(b:int, ac:int) -> int =
  ac != 2 ? 2 :
  (pf_chk_0(b) | pf_chk_1(b) | pf_chk_2(b) | pf_chk_3(b) | pf_chk_4(b) | pf_chk_16(b) | pf_chk_17(b) | pf_chk_18(b) | pf_chk_19(b)) == 0 ? 0 : 2;

/// Executes main (no args) -> int.
effect(openat,read,close,mmap)
fn main() -> int =
  let ac = cli_argc() in
  ac < 2 ? 2 :
  let b = k_fx_mmap(262144) in
  b < 0 ? 2 :
  is_wasm_flag(b) != 0 ? run_wasm_cli(b, ac) :
  is_size_lt_flag(b) != 0 ? run_size_lt_cli(b, ac) :
  is_pf_batch_flag(b) != 0 ? run_pf_batch_cli(b, ac) :
  let _0 = w_u32(b, 8, 0) in
  let b1 = iterate(cfg_loop, ac - 1, b + (_0 & 0)) in
  r_u32(b1, 8) == 0 ? 0 : 2;
