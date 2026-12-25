// Pure-GS record-crypto-machine admission, domain clamping & layout core
// Extracted from gs-code/src/native-record-crypto-machine.mjs (9,513 B, 150 L, io=0)
// Compiler: stack101-s3-unblock/gen4 (zero libc, static ELF64, dynamic_section=false)
// ABI: 8 non-negative u64 scalars (op, a, b, c, d, e, f, g) -> 1 signed i64 scalar
//
// Function IDs:
//   0: sha256_chain         (chain, header=96,  blockWords=16, probeBranches=3)
//   1: aes256_ctr_expanded  (chain, header=104, blockWords=4,  probeBranches=1)
//   2: aes256_gcm_seal      (gcm,   operation=0 seal)
//   3: aes256_gcm_open      (gcm,   operation=1 open)
//   4: aes256_gcm_record    (gcm,   operation=2 record)

fn rcm_entry_gate(accel_auto: int, kind_u32: int, res_ints: int) -> int =
  (accel_auto == 1) ? ((kind_u32 == 1) ? ((res_ints == 1) ? 1 : 0) : 0) : 0;

fn rcm_proj_kind(fn_id: int) -> int =
  (fn_id <= 1) ? ((fn_id >= 0) ? 1 : 0) :
    ((fn_id <= 4) ? 2 : 0);

fn rcm_proj_header(fn_id: int) -> int =
  (fn_id == 0) ? 96 :
    ((fn_id == 1) ? 104 : (0 - 1));

fn rcm_proj_block_words(fn_id: int) -> int =
  (fn_id == 0) ? 16 :
    ((fn_id == 1) ? 4 : (0 - 1));

fn rcm_proj_probe_branches(fn_id: int) -> int =
  (fn_id == 0) ? 3 :
    ((fn_id == 1) ? 1 : (0 - 1));

fn rcm_chain_eligible(fn_id: int, has_extent: int, param_count: int, p0_ints: int, extent: int, blocks: int, hash_ok: int) -> int =
  (rcm_proj_kind(fn_id) != 1) ? 0 :
    ((has_extent != 1) ? 0 :
      ((param_count != 1) ? 0 :
        ((p0_ints != 1) ? 0 :
          ((blocks < 1) ? 0 :
            ((hash_ok != 1) ? 0 :
              ((extent == (rcm_proj_header(fn_id) + (blocks * rcm_proj_block_words(fn_id)))) ? 1 : 0))))));

fn rcm_chain_guard_bytes(extent: int) -> int =
  4 * extent;

fn rcm_gcm_max(idx: int) -> int =
  (idx == 0) ? 4096 :
    ((idx == 1) ? 4096 :
      ((idx == 2) ? 65536 :
        ((idx == 3) ? 65536 : (0 - 1))));

fn rcm_gcm_clamp_lo(a_neg: int, a: int) -> int =
  (a_neg == 1) ? 0 : a;

fn rcm_gcm_clamp_hi(b: int, max_val: int) -> int =
  (b > max_val) ? max_val : b;

fn rcm_gcm_box_ok(lo: int, hi: int, max_val: int) -> int =
  (lo >= 0) ? ((lo <= hi) ? ((hi <= max_val) ? 1 : 0) : 0) : 0;

fn rcm_gcm_arg_offset(idx: int) -> int =
  (idx >= 0) ? ((idx <= 3) ? (16 + (8 * idx)) : (0 - 1)) : (0 - 1);

fn rcm_gcm_sig_ok(fn_id: int, hash_ok: int, param_ok: int, all_boxes_ok: int) -> int =
  (rcm_proj_kind(fn_id) != 2) ? 0 :
    ((hash_ok != 1) ? 0 :
      ((param_ok != 1) ? 0 :
        ((all_boxes_ok != 1) ? 0 : 1)));

fn rcm_gcm_op_mode(fn_id: int) -> int =
  (fn_id == 2) ? 0 :
    ((fn_id == 3) ? 1 :
      ((fn_id == 4) ? 2 : (0 - 1)));

fn rcm_attach_entry(scalar_offset: int, orig_entry: int) -> int =
  scalar_offset + orig_entry;

fn rcm_internal_ok(name_ok: int, res_ints: int, sig_ok: int, req_empty: int, hash_ok: int, rep0_ok: int, rep1_ok: int) -> int =
  (name_ok != 1) ? 0 :
    ((res_ints != 1) ? 0 :
      ((sig_ok != 1) ? 0 :
        ((req_empty != 1) ? 0 :
          ((hash_ok != 1) ? 0 :
            ((rep0_ok != 1) ? 0 :
              ((rep1_ok != 1) ? 0 : 1))))));

fn rcm_dispatch_lo(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 0) ? rcm_entry_gate(a, b, c) :
    ((op == 1) ? rcm_proj_kind(a) :
      ((op == 2) ? rcm_proj_header(a) :
        ((op == 3) ? rcm_proj_block_words(a) :
          ((op == 4) ? rcm_proj_probe_branches(a) :
            ((op == 5) ? rcm_chain_eligible(a, b, c, d, e, f, g) :
              ((op == 6) ? rcm_chain_guard_bytes(a) :
                rcm_gcm_max(a)))))));

fn rcm_dispatch_hi(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op == 8) ? rcm_gcm_clamp_lo(a, b) :
    ((op == 9) ? rcm_gcm_clamp_hi(a, b) :
      ((op == 10) ? rcm_gcm_box_ok(a, b, c) :
        ((op == 11) ? rcm_gcm_arg_offset(a) :
          ((op == 12) ? rcm_gcm_sig_ok(a, b, c, d) :
            ((op == 13) ? rcm_gcm_op_mode(a) :
              ((op == 14) ? rcm_attach_entry(a, b) :
                ((op == 15) ? rcm_internal_ok(a, b, c, d, e, f, g) : (0 - 1))))))));

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  (op <= 7) ? rcm_dispatch_lo(op, a, b, c, d, e, f, g) : rcm_dispatch_hi(op, a, b, c, d, e, f, g);
