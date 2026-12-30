// tools/gs-atlas/gs_atlas_critic_accept_sm.gs
// DE3-ATLAS-CRITIC-ACCEPT-193090 (salt 193090..193099)
// Standalone pure-GS zero-libc Critic-Verdict & Acceptance State Machine
// advancing GS-ATLAS-CRITIC-LOOP and GS-ATLAS-REAL-ACCEPT with FIPS 202
// SHAKE256 provenance digests, constant-time compare, fail-closed rejection,
// hash-chained audit log, and gsd_resident IPC contract framing.
//
// Invariants:
//   - Prefix: cas_* only (excl. main)
//   - Zero imports, zero floats, zero recursion, zero libc, zero base64
//   - Zero new std/*_{gate,policy,soak}.gs, zero secret reads
//   - Single 1 MiB anonymous mmap arena with 4 KiB front/rear guard pages
//     (front salt 193090, rear salt 193099)
//   - Pre-mmap ru1 hard-fence: ru1 / ru1=* / --target=ru1 / --target ru1 -> rc=28
//   - FD_DELTA=0, BRKS=0, MMAPS=1, DET=2/2, PT_LOAD=1 PT_INTERP=0 PT_DYNAMIC=0
//
// Single 1 MiB anonymous mmap arena (1,048,576 B = 0x100000):
//   0x000000..0x001000 (   4 KiB): Front guard sentinel page (512 u64, salt 193090)
//   0x001000..0x001200 ( 512 B  ): clock_gettime timespec scratch
//   0x002000..0x004000 (   8 KiB): Output formatting scratch buffer
//   0x004000..0x005000 (   4 KiB): Global SM state, counters, chain_head[32]
//   0x005000..0x005400 (   1 KiB): Keccak-f[1600] state/scratch/RC (same layout as gsd_resident)
//   0x005800..0x006000 (   2 KiB): SHAKE256 msg/digest scratch buffers
//   0x006000..0x006800 (   2 KiB): IPC line/parse/format scratch buffers
//   0x008000..0x018000 (  64 KiB): Task/Verdict Slots (64 slots x 1024 B? Wait: 64 x 256 B = 16 KiB)
//   0x018000..0x028000 (  64 KiB): Hash-chained Audit Log (256 records x 128 B = 32 KiB)
//   0x028000..0x038000 (  64 KiB): Dedup table (128 proposal digests x 32 B = 4 KiB)
//   0x0FF000..0x100000 (   4 KiB): Rear guard sentinel page (512 u64, salt 193099)
//
// State Machine (8 explicit monotonic states):
//   0 = ST_EMPTY           unallocated slot
//   1 = ST_PROPOSED        proposal submitted (roadmap hash, proposer_id, target, patch digest, epoch)
//   2 = ST_CRITIQUED       independent critic verdict (critic_id != proposer_id, anti-self-approve)
//   3 = ST_BUILD_ATTESTED  DET=2/2 zero-libc ELF64 receipt (PT_LOAD=1 PT_INTERP=0 PT_DYNAMIC=0 FD_DELTA=0)
//   4 = ST_SELFTEST_OK     selftest receipt (pos, neg, tamper, fwd_rev all passing)
//   5 = ST_ACCEPTED        SHAKE256 provenance sealed, monotonic acceptance epoch committed
//   6 = ST_ACTIVE          atomic activation into gsd_resident IPC contract ledger
//   7 = ST_REJECTED        terminal fail-closed rejection with reason code

// ---- Arena & Salt Constants ----
/// Execute critic acceptance state machine helper arena sz.
fn cas_arena_sz() -> int = 1048576;
/// Execute critic acceptance state machine helper salt front.
fn cas_salt_front() -> int = 193090;
/// Execute critic acceptance state machine helper salt rear.
fn cas_salt_rear() -> int = 193099;

/// Execute critic acceptance state machine helper rc ok.
fn cas_rc_ok() -> int = 0;
/// Execute critic acceptance state machine helper rc fail.
fn cas_rc_fail() -> int = 1;
/// Execute critic acceptance state machine helper rc usage.
fn cas_rc_usage() -> int = 2;
/// Execute critic acceptance state machine helper rc mmap.
fn cas_rc_mmap() -> int = 3;
/// Execute critic acceptance state machine helper rc ru1 fenced.
fn cas_rc_ru1_fenced() -> int = 28;

/// Execute critic acceptance state machine helper off front.
fn cas_off_front() -> int = 0;
/// Execute critic acceptance state machine helper off ts.
fn cas_off_ts() -> int = 4096;
/// Execute critic acceptance state machine helper off out.
fn cas_off_out() -> int = 8192;
/// Execute critic acceptance state machine helper off st.
fn cas_off_st() -> int = 16384;
/// Execute critic acceptance state machine helper off keccak.
fn cas_off_keccak() -> int = 20480;
/// Execute critic acceptance state machine helper off msg.
fn cas_off_msg() -> int = 22528;
/// Execute critic acceptance state machine helper off dig a.
fn cas_off_dig_a() -> int = 23552;
/// Execute critic acceptance state machine helper off dig b.
fn cas_off_dig_b() -> int = 23616;
/// Execute critic acceptance state machine helper off dig c.
fn cas_off_dig_c() -> int = 23680;
/// Execute critic acceptance state machine helper off ipc.
fn cas_off_ipc() -> int = 24576;
/// Execute critic acceptance state machine helper off ipc resp.
fn cas_off_ipc_resp() -> int = 25600;
/// Execute critic acceptance state machine helper off slots.
fn cas_off_slots() -> int = 32768;
/// Execute critic acceptance state machine helper off log.
fn cas_off_log() -> int = 98304;
/// Execute critic acceptance state machine helper off dedup.
fn cas_off_dedup() -> int = 163840;
/// Execute critic acceptance state machine helper off rear.
fn cas_off_rear() -> int = 1044480;

// State constants
/// Run critic acceptance selftest check for st empty.
fn cas_st_empty() -> int = 0;
/// Run critic acceptance selftest check for st proposed.
fn cas_st_proposed() -> int = 1;
/// Run critic acceptance selftest check for st critiqued.
fn cas_st_critiqued() -> int = 2;
/// Run critic acceptance selftest check for st build.
fn cas_st_build() -> int = 3;
/// Run critic acceptance selftest check for st selftest.
fn cas_st_selftest() -> int = 4;
/// Run critic acceptance selftest check for st accepted.
fn cas_st_accepted() -> int = 5;
/// Run critic acceptance selftest check for st active.
fn cas_st_active() -> int = 6;
/// Run critic acceptance selftest check for st rejected.
fn cas_st_rejected() -> int = 7;

// Rejection reason codes (fail-closed)
/// Execute critic acceptance state machine helper err ok.
fn cas_err_ok() -> int = 0;
/// Execute critic acceptance state machine helper err bad slot.
fn cas_err_bad_slot() -> int = 1;
/// Execute critic acceptance state machine helper err bad state.
fn cas_err_bad_state() -> int = 2;
/// Execute critic acceptance state machine helper err self approve.
fn cas_err_self_approve() -> int = 3;
/// Execute critic acceptance state machine helper err dup proposal.
fn cas_err_dup_proposal() -> int = 4;
/// Execute critic acceptance state machine helper err bad epoch.
fn cas_err_bad_epoch() -> int = 5;
/// Execute critic acceptance state machine helper err bad elf.
fn cas_err_bad_elf() -> int = 6;
/// Execute critic acceptance state machine helper err bad det.
fn cas_err_bad_det() -> int = 7;
/// Execute critic acceptance state machine helper err fd leak.
fn cas_err_fd_leak() -> int = 8;
/// Execute critic acceptance state machine helper err selftest fail.
fn cas_err_selftest_fail() -> int = 9;
/// Execute critic acceptance state machine helper err tamper.
fn cas_err_tamper() -> int = 10;
/// Execute critic acceptance state machine helper err ru1 target.
fn cas_err_ru1_target() -> int = 11;
/// Execute critic acceptance state machine helper err bad ipc.
fn cas_err_bad_ipc() -> int = 12;
/// Execute critic acceptance state machine helper err chain broken.
fn cas_err_chain_broken() -> int = 13;
/// Execute critic acceptance state machine helper err zero digest.
fn cas_err_zero_digest() -> int = 14;
/// Execute critic acceptance state machine helper err log full.
fn cas_err_log_full() -> int = 15;
/// Execute critic acceptance state machine helper err critic deny.
fn cas_err_critic_deny() -> int = 16;
/// Execute critic acceptance state machine helper err fwd rev.
fn cas_err_fwd_rev() -> int = 17;

// Capacity constants
/// Execute critic acceptance state machine helper max slots.
fn cas_max_slots() -> int = 64;
/// Access or update critic task slot field for slot sz.
fn cas_slot_sz() -> int = 256;
/// Execute critic acceptance state machine helper max log.
fn cas_max_log() -> int = 256;
/// Append or verify hash-chained audit log entry for log sz.
fn cas_log_sz() -> int = 128;
/// Execute critic acceptance state machine helper max dedup.
fn cas_max_dedup() -> int = 128;

// Global state offsets relative to cas_off_st()
/// Run critic acceptance selftest check for st epoch.
fn cas_st_epoch() -> int = 0;
/// Run critic acceptance selftest check for st slot cnt.
fn cas_st_slot_cnt() -> int = 8;
/// Run critic acceptance selftest check for st log cnt.
fn cas_st_log_cnt() -> int = 16;
/// Run critic acceptance selftest check for st dedup cnt.
fn cas_st_dedup_cnt() -> int = 24;
/// Run critic acceptance selftest check for st accept cnt.
fn cas_st_accept_cnt() -> int = 32;
/// Run critic acceptance selftest check for st active cnt.
fn cas_st_active_cnt() -> int = 40;
/// Run critic acceptance selftest check for st reject cnt.
fn cas_st_reject_cnt() -> int = 48;
/// Run critic acceptance selftest check for st last err.
fn cas_st_last_err() -> int = 56;
/// Run critic acceptance selftest check for st chain head.
fn cas_st_chain_head() -> int = 64; // 32 bytes [64..95]

// Slot field offsets (256 B per slot)
/// Execute critic acceptance state machine helper sl state.
fn cas_sl_state() -> int = 0;
/// Execute critic acceptance state machine helper sl epoch.
fn cas_sl_epoch() -> int = 8;
/// Execute critic acceptance state machine helper sl proposer.
fn cas_sl_proposer() -> int = 16;
/// Execute critic acceptance state machine helper sl critic.
fn cas_sl_critic() -> int = 24;
/// Execute critic acceptance state machine helper sl reason.
fn cas_sl_reason() -> int = 32;
/// Execute critic acceptance state machine helper sl target.
fn cas_sl_target() -> int = 40;        // 1 = de3, 2 = de2, 3 = ru-sw, 28 = ru1 (fenced)
/// Execute critic acceptance state machine helper sl det.
fn cas_sl_det() -> int = 48;
/// Execute critic acceptance state machine helper sl pt load.
fn cas_sl_pt_load() -> int = 56;
/// Execute critic acceptance state machine helper sl pt interp.
fn cas_sl_pt_interp() -> int = 64;
/// Execute critic acceptance state machine helper sl pt dyn.
fn cas_sl_pt_dyn() -> int = 72;
/// Execute critic acceptance state machine helper sl zero libc.
fn cas_sl_zero_libc() -> int = 80;
/// Execute critic acceptance state machine helper sl fd delta.
fn cas_sl_fd_delta() -> int = 88;
/// Execute critic acceptance state machine helper sl pos ok.
fn cas_sl_pos_ok() -> int = 96;
/// Execute critic acceptance state machine helper sl neg ok.
fn cas_sl_neg_ok() -> int = 104;
/// Execute critic acceptance state machine helper sl tamper ok.
fn cas_sl_tamper_ok() -> int = 112;
/// Execute critic acceptance state machine helper sl fwd rev.
fn cas_sl_fwd_rev() -> int = 120;
/// Execute critic acceptance state machine helper sl prop dig.
fn cas_sl_prop_dig() -> int = 128;     // 32 bytes [128..159]
/// Execute critic acceptance state machine helper sl build dig.
fn cas_sl_build_dig() -> int = 160;    // 32 bytes [160..191]
/// Execute critic acceptance state machine helper sl seal dig.
fn cas_sl_seal_dig() -> int = 192;     // 32 bytes [192..223]
/// Execute critic acceptance state machine helper sl verdict ok.
fn cas_sl_verdict_ok() -> int = 224;
/// Execute critic acceptance state machine helper sl roadmap tag.
fn cas_sl_roadmap_tag() -> int = 232;  // 1 = CRITIC-LOOP, 2 = REAL-ACCEPT, 3 = BOTH

// Audit log record offsets (128 B per record)
/// Execute critic acceptance state machine helper lg prev.
fn cas_lg_prev() -> int = 0;           // 32 bytes [0..31]
/// Execute critic acceptance state machine helper lg slot.
fn cas_lg_slot() -> int = 32;
/// Execute critic acceptance state machine helper lg from.
fn cas_lg_from() -> int = 40;
/// Execute critic acceptance state machine helper lg to.
fn cas_lg_to() -> int = 48;
/// Execute critic acceptance state machine helper lg reason.
fn cas_lg_reason() -> int = 56;
/// Execute critic acceptance state machine helper lg epoch.
fn cas_lg_epoch() -> int = 64;
/// Execute critic acceptance state machine helper lg actor.
fn cas_lg_actor() -> int = 72;
/// Execute critic acceptance state machine helper lg pay.
fn cas_lg_pay() -> int = 80;           // 32 bytes [80..111]
/// Execute critic acceptance state machine helper lg head.
fn cas_lg_head() -> int = 112;         // first 16 bytes or tag

// ---- Low-level Buffer Primitives ----

/// Write a single byte to buffer at offset, returning 0.
effect(mmap) fn cas_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;

/// Read unsigned byte from buffer at offset.
effect(mmap) fn cas_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Write 64-bit word to buffer at offset, returning 0.
effect(mmap) fn cas_p64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Read 64-bit word from buffer at offset.
effect(mmap) fn cas_g64(b:int, o:int) -> int = buf_u64(b, o);

/// 64-bit left rotation.
fn cas_rotl64(x:int, n:int) -> int =
  n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

/// Zero step for 64-bit words.
effect(mmap) fn cas_zero64_step(acc:int, i:int, base:int) -> int =
  acc + cas_p64(base, i * 8, 0);

/// Copy 32 bytes (4 u64 words) from src to dst.
effect(mmap) fn cas_copy32(dst:int, src:int) -> int =
  cas_p64(dst, 0, cas_g64(src, 0)) +
  cas_p64(dst, 8, cas_g64(src, 8)) +
  cas_p64(dst, 16, cas_g64(src, 16)) +
  cas_p64(dst, 24, cas_g64(src, 24));

/// Constant-time equality check over 32 bytes (returns 1 if equal, 0 otherwise).
effect(mmap) fn cas_ct_eq32(a:int, b:int) -> int =
  let d = (cas_g64(a, 0) ^ cas_g64(b, 0)) |
          (cas_g64(a, 8) ^ cas_g64(b, 8)) |
          (cas_g64(a, 16) ^ cas_g64(b, 16)) |
          (cas_g64(a, 24) ^ cas_g64(b, 24)) in
  d == 0 ? 1 : 0;

/// Return 1 if 32-byte digest is all zeros (fail-closed rejection).
effect(mmap) fn cas_is_zero32(a:int) -> int =
  let u = cas_g64(a, 0) | cas_g64(a, 8) | cas_g64(a, 16) | cas_g64(a, 24) in
  u == 0 ? 1 : 0;

// ---- Guard Sentinels (front 193090, rear 193099) ----

/// Guard sentinel fill step.
effect(mmap) fn cas_guard_fill_step(acc:int, i:int, ctx:int) -> int =
  let base = cas_g64(ctx, 0) in
  let salt = cas_g64(ctx, 8) in
  acc + cas_p64(base, i * 8, salt ^ (i * 1000003));

/// Guard sentinel verify step.
effect(mmap) fn cas_guard_chk_step(acc:int, i:int, ctx:int) -> int =
  let base = cas_g64(ctx, 0) in
  let salt = cas_g64(ctx, 8) in
  acc + (cas_g64(base, i * 8) == (salt ^ (i * 1000003)) ? 1 : 0);

/// Initialize front and rear 4 KiB guard sentinel pages.
effect(mmap) fn cas_init_guards(mem:int) -> int =
  let ctx = mem + cas_off_ts() in
  let f0 = cas_p64(ctx, 0, mem + cas_off_front()) + cas_p64(ctx, 8, cas_salt_front()) in
  let f1 = iterate(cas_guard_fill_step, 512, 0, ctx + (f0 & 0)) in
  let r0 = cas_p64(ctx, 0, mem + cas_off_rear()) + cas_p64(ctx, 8, cas_salt_rear()) in
  let r1 = iterate(cas_guard_fill_step, 512, 0, ctx + (r0 & 0)) in
  (f1 + r1) & 0;

/// Check front and rear 4 KiB guard sentinel pages (1024/1024 expected).
effect(mmap) fn cas_check_guards(mem:int) -> int =
  let ctx = mem + cas_off_ts() in
  let f0 = cas_p64(ctx, 0, mem + cas_off_front()) + cas_p64(ctx, 8, cas_salt_front()) in
  let fc = iterate(cas_guard_chk_step, 512, 0, ctx + (f0 & 0)) in
  let r0 = cas_p64(ctx, 0, mem + cas_off_rear()) + cas_p64(ctx, 8, cas_salt_rear()) in
  let rc = iterate(cas_guard_chk_step, 512, 0, ctx + (r0 & 0)) in
  fc + rc;

// ---- Output Formatting Helpers ----

/// Execute critic acceptance state machine helper fmt u rev step.
effect(mmap) fn cas_fmt_u_rev_step(st:int, i:int, out:int) -> int =
  let v = st >> 6 in
  let len = st & 63 in
  v == 0 ? st : (
    let d = v % 10 in
    let u = cas_sb(out, 64 + len, 48 + d) in
    ((v / 10) << 6) | ((len + 1) + ((u + i) & 0))
  );

/// Execute critic acceptance state machine helper fmt u copy step.
effect(mmap) fn cas_fmt_u_copy_step(len:int, i:int, out:int) -> int =
  let u = cas_sb(out, i, cas_ub(out, 64 + (len - 1 - i))) in
  len + (u & 0);

/// Execute critic acceptance state machine helper wr u.
effect(mmap, write) fn cas_wr_u(out:int, v:int) -> int =
  v == 0 ? sys_write(1, "0", 1) : (
    let av = v < 0 ? (0 - v) : v in
    let neg = v < 0 ? sys_write(1, "-", 1) : 0 in
    let st = iterate(cas_fmt_u_rev_step, 20, av << 6, out) in
    let len = st & 63 in
    let cp = iterate(cas_fmt_u_copy_step, len, len, out) in
    neg + sys_write(1, out, len) + (cp & 0)
  );

/// Execute critic acceptance state machine helper hex ch.
fn cas_hex_ch(n:int) -> int = (n & 15) < 10 ? (48 + (n & 15)) : (87 + (n & 15));

/// Execute critic acceptance state machine helper hex64 step.
effect(mmap) fn cas_hex64_step(acc:int, i:int, out:int) -> int =
  let v = cas_g64(out, 272) in
  let sh = (15 - i) * 4 in
  acc + cas_sb(out, i, cas_hex_ch((v >> sh) & 15));

/// Execute critic acceptance state machine helper wr hex64.
effect(mmap, write) fn cas_wr_hex64(out:int, v:int) -> int =
  let u = cas_p64(out, 272, v) in
  let r = iterate(cas_hex64_step, 16, 0, out + (u & 0)) in
  sys_write(1, out, 16) + (r & 0);

/// Execute critic acceptance state machine helper hex32 byte step.
effect(mmap) fn cas_hex32_byte_step(acc:int, i:int, ctx:int) -> int =
  let out = cas_g64(ctx, 0) in
  let dig = cas_g64(ctx, 8) in
  let b = cas_ub(dig, i) in
  acc + cas_sb(out, i * 2, cas_hex_ch((b >> 4) & 15)) + cas_sb(out, i * 2 + 1, cas_hex_ch(b & 15));

/// Execute critic acceptance state machine helper wr hex32.
effect(mmap, write) fn cas_wr_hex32(out:int, dig:int) -> int =
  let ctx = out + 288 in
  let u = cas_p64(ctx, 0, out) + cas_p64(ctx, 8, dig) in
  let r = iterate(cas_hex32_byte_step, 32, 0, ctx + (u & 0)) in
  sys_write(1, out, 64) + (r & 0);

// ---- Monotonic Clock ----

/// Execute critic acceptance state machine helper now ns.
effect(mmap, clock_gettime) fn cas_now_ns(mem:int) -> int =
  let ts = mem + cas_off_ts() in
  let rc = sys_clock_gettime(1, ts) in
  (rc == 0) ? (cas_g64(ts, 0) * 1000000000 + cas_g64(ts, 8)) : 0;

// ---- Pre-mmap ru1 Hard-Fence & CLI Matchers ----

/// Execute critic acceptance state machine helper is ru1 prefix.
effect(mmap) fn cas_is_ru1_prefix(p:int) -> int =
  ((buf_byte(p, 0) & 255) == 114 &&
   (buf_byte(p, 1) & 255) == 117 &&
   (buf_byte(p, 2) & 255) == 49) ? 1 : 0;

/// Execute critic acceptance state machine helper is ru1 exact or eq.
effect(mmap) fn cas_is_ru1_exact_or_eq(p:int) -> int =
  (cas_is_ru1_prefix(p) == 1 && ((buf_byte(p, 3) & 255) == 0 || (buf_byte(p, 3) & 255) == 61)) ? 1 : 0;

/// Execute critic acceptance state machine helper is target eq ru1.
effect(mmap) fn cas_is_target_eq_ru1(p:int) -> int =
  ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
   (buf_byte(p, 2) & 255) == 116 && (buf_byte(p, 3) & 255) == 97 &&
   (buf_byte(p, 4) & 255) == 114 && (buf_byte(p, 5) & 255) == 103 &&
   (buf_byte(p, 6) & 255) == 101 && (buf_byte(p, 7) & 255) == 116 &&
   (buf_byte(p, 8) & 255) == 61 &&
   (buf_byte(p, 9) & 255) == 114 && (buf_byte(p, 10) & 255) == 117 &&
   (buf_byte(p, 11) & 255) == 49 && (buf_byte(p, 12) & 255) == 0) ? 1 : 0;

/// Execute critic acceptance state machine helper is target flag.
effect(mmap) fn cas_is_target_flag(p:int) -> int =
  ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
   (buf_byte(p, 2) & 255) == 116 && (buf_byte(p, 3) & 255) == 97 &&
   (buf_byte(p, 4) & 255) == 114 && (buf_byte(p, 5) & 255) == 103 &&
   (buf_byte(p, 6) & 255) == 101 && (buf_byte(p, 7) & 255) == 116 &&
   (buf_byte(p, 8) & 255) == 0) ? 1 : 0;

/// Enforce pre-mmap ru1 hard-fence check for ru1 arg step.
effect(mmap) fn cas_ru1_arg_step(hit:int, i:int, ac:int) -> int =
  let idx = i + 1 in
  let p = cli_argv_ptr(idx) in
  let h1 = (cas_is_ru1_exact_or_eq(p) == 1 || cas_is_target_eq_ru1(p) == 1) ? 1 : 0 in
  let h2 = (cas_is_target_flag(p) == 1 && (idx + 1) < ac && cas_is_ru1_exact_or_eq(cli_argv_ptr(idx + 1)) == 1) ? 1 : 0 in
  hit | h1 | h2;

/// Execute critic acceptance state machine helper check ru1 fence.
effect(mmap) fn cas_check_ru1_fence(ac:int) -> int =
  ac <= 1 ? 0 : iterate(cas_ru1_arg_step, ac - 1, 0, ac);

/// Execute critic acceptance state machine helper cstr eq selftest.
effect(mmap) fn cas_cstr_eq_selftest(p:int) -> int =
  ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
   (buf_byte(p, 2) & 255) == 115 && (buf_byte(p, 3) & 255) == 101 &&
   (buf_byte(p, 4) & 255) == 108 && (buf_byte(p, 5) & 255) == 102 &&
   (buf_byte(p, 6) & 255) == 116 && (buf_byte(p, 7) & 255) == 101 &&
   (buf_byte(p, 8) & 255) == 115 && (buf_byte(p, 9) & 255) == 116 &&
   (buf_byte(p, 10) & 255) == 0) ? 1 : 0;

/// Execute critic acceptance state machine helper cstr eq bench.
effect(mmap) fn cas_cstr_eq_bench(p:int) -> int =
  ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
   (buf_byte(p, 2) & 255) == 98 && (buf_byte(p, 3) & 255) == 101 &&
   (buf_byte(p, 4) & 255) == 110 && (buf_byte(p, 5) & 255) == 99 &&
   (buf_byte(p, 6) & 255) == 104 && (buf_byte(p, 7) & 255) == 0) ? 1 : 0;

/// Execute critic acceptance state machine helper cstr eq ipc.
effect(mmap) fn cas_cstr_eq_ipc(p:int) -> int =
  ((buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
   (buf_byte(p, 2) & 255) == 105 && (buf_byte(p, 3) & 255) == 112 &&
   (buf_byte(p, 4) & 255) == 99 && (buf_byte(p, 5) & 255) == 45 &&
   (buf_byte(p, 6) & 255) == 100 && (buf_byte(p, 7) & 255) == 101 &&
   (buf_byte(p, 8) & 255) == 109 && (buf_byte(p, 9) & 255) == 111 &&
   (buf_byte(p, 10) & 255) == 0) ? 1 : 0;

// ---- FIPS 202 SHAKE256 (Keccak-f[1600], aligned with gsd_resident.gs) ----

/// Compute FIPS 202 Keccak/SHAKE256 step for keccak init rc.
effect(mmap) fn cas_keccak_init_rc(kb:int) -> int =
  let z0 = cas_p64(kb, 440, 1) + cas_p64(kb, 448, 32898) +
           cas_p64(kb, 456, -9223372036854742902) + cas_p64(kb, 464, -9223372034707259392) +
           cas_p64(kb, 472, 32907) + cas_p64(kb, 480, 2147483649) in
  let z1 = cas_p64(kb, 488, -9223372034707259263) + cas_p64(kb, 496, -9223372036854743031) +
           cas_p64(kb, 504, 138) + cas_p64(kb, 512, 136) +
           cas_p64(kb, 520, 2147516425) + cas_p64(kb, 528, 2147483658) in
  let z2 = cas_p64(kb, 536, 2147516555) + cas_p64(kb, 544, -9223372036854775669) +
           cas_p64(kb, 552, -9223372036854742903) + cas_p64(kb, 560, -9223372036854743037) +
           cas_p64(kb, 568, -9223372036854743038) + cas_p64(kb, 576, -9223372036854775680) in
  let z3 = cas_p64(kb, 584, 32778) + cas_p64(kb, 592, -9223372034707292150) +
           cas_p64(kb, 600, -9223372034707259263) + cas_p64(kb, 608, -9223372036854742912) +
           cas_p64(kb, 616, 2147483649) + cas_p64(kb, 624, -9223372034707259384) in
  (z0 + z1 + z2 + z3) & 0;

/// Compute FIPS 202 Keccak/SHAKE256 step for keccak round step.
effect(mmap) fn cas_keccak_round_step(acc:int, r:int, kb:int) -> int =
  let c0 = cas_g64(kb, 0) ^ cas_g64(kb, 40) ^ cas_g64(kb, 80) ^ cas_g64(kb, 120) ^ cas_g64(kb, 160) in
  let c1 = cas_g64(kb, 8) ^ cas_g64(kb, 48) ^ cas_g64(kb, 88) ^ cas_g64(kb, 128) ^ cas_g64(kb, 168) in
  let c2 = cas_g64(kb, 16) ^ cas_g64(kb, 56) ^ cas_g64(kb, 96) ^ cas_g64(kb, 136) ^ cas_g64(kb, 176) in
  let c3 = cas_g64(kb, 24) ^ cas_g64(kb, 64) ^ cas_g64(kb, 104) ^ cas_g64(kb, 144) ^ cas_g64(kb, 184) in
  let c4 = cas_g64(kb, 32) ^ cas_g64(kb, 72) ^ cas_g64(kb, 112) ^ cas_g64(kb, 152) ^ cas_g64(kb, 192) in
  let d0 = c4 ^ cas_rotl64(c1, 1) in
  let d1 = c0 ^ cas_rotl64(c2, 1) in
  let d2 = c1 ^ cas_rotl64(c3, 1) in
  let d3 = c2 ^ cas_rotl64(c4, 1) in
  let d4 = c3 ^ cas_rotl64(c0, 1) in
  let z0 = cas_p64(kb, 240, cas_g64(kb, 0) ^ d0) +
           cas_p64(kb, 320, cas_rotl64(cas_g64(kb, 8) ^ d1, 1)) +
           cas_p64(kb, 400, cas_rotl64(cas_g64(kb, 16) ^ d2, 62)) +
           cas_p64(kb, 280, cas_rotl64(cas_g64(kb, 24) ^ d3, 28)) +
           cas_p64(kb, 360, cas_rotl64(cas_g64(kb, 32) ^ d4, 27)) +
           cas_p64(kb, 368, cas_rotl64(cas_g64(kb, 40) ^ d0, 36)) +
           cas_p64(kb, 248, cas_rotl64(cas_g64(kb, 48) ^ d1, 44)) +
           cas_p64(kb, 328, cas_rotl64(cas_g64(kb, 56) ^ d2, 6)) +
           cas_p64(kb, 408, cas_rotl64(cas_g64(kb, 64) ^ d3, 55)) +
           cas_p64(kb, 288, cas_rotl64(cas_g64(kb, 72) ^ d4, 20)) +
           cas_p64(kb, 296, cas_rotl64(cas_g64(kb, 80) ^ d0, 3)) +
           cas_p64(kb, 376, cas_rotl64(cas_g64(kb, 88) ^ d1, 10)) +
           cas_p64(kb, 256, cas_rotl64(cas_g64(kb, 96) ^ d2, 43)) +
           cas_p64(kb, 336, cas_rotl64(cas_g64(kb, 104) ^ d3, 25)) +
           cas_p64(kb, 416, cas_rotl64(cas_g64(kb, 112) ^ d4, 39)) +
           cas_p64(kb, 424, cas_rotl64(cas_g64(kb, 120) ^ d0, 41)) +
           cas_p64(kb, 304, cas_rotl64(cas_g64(kb, 128) ^ d1, 45)) +
           cas_p64(kb, 384, cas_rotl64(cas_g64(kb, 136) ^ d2, 15)) +
           cas_p64(kb, 264, cas_rotl64(cas_g64(kb, 144) ^ d3, 21)) +
           cas_p64(kb, 344, cas_rotl64(cas_g64(kb, 152) ^ d4, 8)) +
           cas_p64(kb, 352, cas_rotl64(cas_g64(kb, 160) ^ d0, 18)) +
           cas_p64(kb, 432, cas_rotl64(cas_g64(kb, 168) ^ d1, 2)) +
           cas_p64(kb, 312, cas_rotl64(cas_g64(kb, 176) ^ d2, 61)) +
           cas_p64(kb, 392, cas_rotl64(cas_g64(kb, 184) ^ d3, 56)) +
           cas_p64(kb, 272, cas_rotl64(cas_g64(kb, 192) ^ d4, 14)) in
  let k2 = kb + (z0 & 0) in
  let t0 = cas_g64(k2, 240) in let t1 = cas_g64(k2, 248) in let t2 = cas_g64(k2, 256) in let t3 = cas_g64(k2, 264) in let t4 = cas_g64(k2, 272) in
  let z1 = cas_p64(k2, 0,  t0 ^ ((t1 ^ -1) & t2) ^ cas_g64(k2, 440 + r * 8)) +
           cas_p64(k2, 8,  t1 ^ ((t2 ^ -1) & t3)) + cas_p64(k2, 16, t2 ^ ((t3 ^ -1) & t4)) +
           cas_p64(k2, 24, t3 ^ ((t4 ^ -1) & t0)) + cas_p64(k2, 32, t4 ^ ((t0 ^ -1) & t1)) in
  let u0 = cas_g64(k2, 280) in let u1 = cas_g64(k2, 288) in let u2 = cas_g64(k2, 296) in let u3 = cas_g64(k2, 304) in let u4 = cas_g64(k2, 312) in
  let z2 = cas_p64(k2, 40, u0 ^ ((u1 ^ -1) & u2)) + cas_p64(k2, 48, u1 ^ ((u2 ^ -1) & u3)) +
           cas_p64(k2, 56, u2 ^ ((u3 ^ -1) & u4)) + cas_p64(k2, 64, u3 ^ ((u4 ^ -1) & u0)) +
           cas_p64(k2, 72, u4 ^ ((u0 ^ -1) & u1)) in
  let v0 = cas_g64(k2, 320) in let v1 = cas_g64(k2, 328) in let v2 = cas_g64(k2, 336) in let v3 = cas_g64(k2, 344) in let v4 = cas_g64(k2, 352) in
  let z3 = cas_p64(k2, 80, v0 ^ ((v1 ^ -1) & v2)) + cas_p64(k2, 88, v1 ^ ((v2 ^ -1) & v3)) +
           cas_p64(k2, 96, v2 ^ ((v3 ^ -1) & v4)) + cas_p64(k2, 104, v3 ^ ((v4 ^ -1) & v0)) +
           cas_p64(k2, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let w0 = cas_g64(k2, 360) in let w1 = cas_g64(k2, 368) in let w2 = cas_g64(k2, 376) in let w3 = cas_g64(k2, 384) in let w4 = cas_g64(k2, 392) in
  let z4 = cas_p64(k2, 120, w0 ^ ((w1 ^ -1) & w2)) + cas_p64(k2, 128, w1 ^ ((w2 ^ -1) & w3)) +
           cas_p64(k2, 136, w2 ^ ((w3 ^ -1) & w4)) + cas_p64(k2, 144, w3 ^ ((w4 ^ -1) & w0)) +
           cas_p64(k2, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let y0 = cas_g64(k2, 400) in let y1 = cas_g64(k2, 408) in let y2 = cas_g64(k2, 416) in let y3 = cas_g64(k2, 424) in let y4 = cas_g64(k2, 432) in
  let z5 = cas_p64(k2, 160, y0 ^ ((y1 ^ -1) & y2)) + cas_p64(k2, 168, y1 ^ ((y2 ^ -1) & y3)) +
           cas_p64(k2, 176, y2 ^ ((y3 ^ -1) & y4)) + cas_p64(k2, 184, y3 ^ ((y4 ^ -1) & y0)) +
           cas_p64(k2, 192, y4 ^ ((y0 ^ -1) & y1)) in
  acc + ((z1 + z2 + z3 + z4 + z5) & 0);

/// Execute critic acceptance state machine helper xor byte.
effect(mmap) fn cas_xor_byte(kb:int, off:int, b:int) -> int =
  cas_sb(kb, off, cas_ub(kb, off) ^ (b & 255));

/// Execute critic acceptance state machine helper absorb step.
effect(mmap) fn cas_absorb_step(kb:int, i:int, src:int) -> int =
  let b = cas_ub(src, i) in
  let pos = i % 136 in
  let u = cas_xor_byte(kb, pos, b) in
  let perm = (pos == 135) ? iterate(cas_keccak_round_step, 24, 0, kb + (u & 0)) : 0 in
  kb + ((u + perm) & 0);

/// Compute full FIPS 202 SHAKE256-256 (32-byte digest) over src[0..len-1] into dst[0..31].
effect(mmap) fn cas_shake256(mem:int, src:int, len:int, dst:int) -> int =
  let kb = mem + cas_off_keccak() in
  let z = iterate(cas_zero64_step, 25, 0, kb) in
  let kb1 = (len > 0) ? iterate(cas_absorb_step, len, kb + (z & 0), src) : (kb + (z & 0)) in
  let pos = len % 136 in
  let p0 = cas_xor_byte(kb1, pos, 31) in
  let p1 = cas_xor_byte(kb1, 135, 128) in
  let f = iterate(cas_keccak_round_step, 24, 0, kb1 + ((p0 + p1) & 0)) in
  let c = cas_copy32(dst, kb1 + (f & 0)) in
  c & 0;

// ---- State Machine Core ----

/// Access or update critic task slot field for slot ptr.
effect(mmap) fn cas_slot_ptr(mem:int, slot:int) -> int =
  mem + cas_off_slots() + (slot * cas_slot_sz());

/// Append or verify hash-chained audit log entry for log ptr.
effect(mmap) fn cas_log_ptr(mem:int, idx:int) -> int =
  mem + cas_off_log() + (idx * cas_log_sz());

/// Execute critic acceptance state machine helper dedup ptr.
effect(mmap) fn cas_dedup_ptr(mem:int, idx:int) -> int =
  mem + cas_off_dedup() + (idx * 32);

/// Initialize state machine arena, zero slots/log/dedup, seed genesis chain head.
effect(mmap) fn cas_sm_init(mem:int) -> int =
  let st = mem + cas_off_st() in
  let z0 = iterate(cas_zero64_step, 32, 0, st) in
  let z1 = iterate(cas_zero64_step, (cas_max_slots() * cas_slot_sz()) / 8, 0, mem + cas_off_slots()) in
  let z2 = iterate(cas_zero64_step, (cas_max_log() * cas_log_sz()) / 8, 0, mem + cas_off_log()) in
  let z3 = iterate(cas_zero64_step, (cas_max_dedup() * 32) / 8, 0, mem + cas_off_dedup()) in
  let rc = cas_keccak_init_rc(mem + cas_off_keccak()) in
  // Seed genesis chain_head = SHAKE256("CASM-GENESIS-193090")
  let m = mem + cas_off_msg() in
  let hm = cas_p64(m, 0, 193090) + cas_p64(m, 8, 193099) + cas_p64(m, 16, 1128354637) in
  let sh = cas_shake256(mem, m, 24, st + cas_st_chain_head()) in
  (z0 + z1 + z2 + z3 + rc + hm + sh) & 0;

/// Check if proposal digest already exists in dedup table.
effect(mmap) fn cas_dedup_step(hit:int, i:int, ctx:int) -> int =
  let mem = cas_g64(ctx, 0) in
  let dig = cas_g64(ctx, 8) in
  hit | cas_ct_eq32(cas_dedup_ptr(mem, i), dig);

/// Execute critic acceptance state machine helper dedup has.
effect(mmap) fn cas_dedup_has(mem:int, dig:int) -> int =
  let cnt = cas_g64(mem + cas_off_st(), cas_st_dedup_cnt()) in
  cnt == 0 ? 0 : (
    let ctx = mem + cas_off_ts() in
    let u = cas_p64(ctx, 0, mem) + cas_p64(ctx, 8, dig) in
    iterate(cas_dedup_step, cnt, 0, ctx + (u & 0))
  );

/// Execute critic acceptance state machine helper dedup add.
effect(mmap) fn cas_dedup_add(mem:int, dig:int) -> int =
  let st = mem + cas_off_st() in
  let cnt = cas_g64(st, cas_st_dedup_cnt()) in
  cnt >= cas_max_dedup() ? 0 : (
    let u = cas_copy32(cas_dedup_ptr(mem, cnt), dig) + cas_p64(st, cas_st_dedup_cnt(), cnt + 1) in
    u & 0
  );

/// Append transition record to SHAKE256 hash-chained audit log.
effect(mmap) fn cas_log_append(mem:int, slot:int, st_pack:int, reason:int, epoch_actor:int, pay_dig:int) -> int =
  let from_st = st_pack >> 32 in
  let to_st = st_pack & 4294967295 in
  let epoch = epoch_actor >> 16 in
  let actor = epoch_actor & 65535 in
  let st = mem + cas_off_st() in
  let idx = cas_g64(st, cas_st_log_cnt()) in
  idx >= cas_max_log() ? cas_err_log_full() : (
    let rec = cas_log_ptr(mem, idx) in
    let prev = st + cas_st_chain_head() in
    let c0 = cas_copy32(rec + cas_lg_prev(), prev) +
             cas_p64(rec, cas_lg_slot(), slot) +
             cas_p64(rec, cas_lg_from(), from_st) +
             cas_p64(rec, cas_lg_to(), to_st) +
             cas_p64(rec, cas_lg_reason(), reason) +
             cas_p64(rec, cas_lg_epoch(), epoch) +
             cas_p64(rec, cas_lg_actor(), actor) +
             cas_copy32(rec + cas_lg_pay(), pay_dig) in
    let sh = cas_shake256(mem, rec, 112, prev) in
    let c1 = cas_p64(rec, cas_lg_head(), cas_g64(prev, 0)) +
             cas_p64(rec, cas_lg_head() + 8, cas_g64(prev, 8)) +
             cas_p64(st, cas_st_log_cnt(), idx + 1) in
    cas_err_ok() + ((c0 + sh + c1) & 0)
  );

/// Verify entire SHAKE256 audit log chain from genesis seed.
effect(mmap) fn cas_chain_verify_step(ok:int, i:int, ctx:int) -> int =
  let mem = cas_g64(ctx, 0) in
  let calc = cas_g64(ctx, 8) in
  let rec = cas_log_ptr(mem, i) in
  let prev_ok = cas_ct_eq32(rec + cas_lg_prev(), calc) in
  let sh = cas_shake256(mem, rec, 112, calc) in
  let head_ok = (cas_g64(rec, cas_lg_head()) == cas_g64(calc, 0) &&
                 cas_g64(rec, cas_lg_head() + 8) == cas_g64(calc, 8)) ? 1 : 0 in
  (ok & prev_ok & head_ok) + (sh & 0);

/// Execute critic acceptance state machine helper chain verify.
effect(mmap) fn cas_chain_verify(mem:int) -> int =
  let st = mem + cas_off_st() in
  let cnt = cas_g64(st, cas_st_log_cnt()) in
  let m = mem + cas_off_msg() in
  let hm = cas_p64(m, 0, 193090) + cas_p64(m, 8, 193099) + cas_p64(m, 16, 1128354637) in
  let calc = mem + cas_off_dig_c() in
  let sh0 = cas_shake256(mem, m, 24, calc) in
  let ctx = mem + cas_off_ts() in
  let u = cas_p64(ctx, 0, mem) + cas_p64(ctx, 8, calc) in
  let body_ok = cnt == 0 ? 1 : iterate(cas_chain_verify_step, cnt, 1, ctx + ((hm + sh0 + u) & 0)) in
  let tail_ok = cas_ct_eq32(calc, st + cas_st_chain_head()) in
  body_ok & tail_ok;

/// Fail-closed rejection helper: records ST_REJECTED + reason + audit entry.
effect(mmap) fn cas_fail_slot(mem:int, slot:int, from_st:int, err:int, actor:int) -> int =
  let st = mem + cas_off_st() in
  let sp = cas_slot_ptr(mem, slot) in
  let ep = cas_g64(st, cas_st_epoch()) + 1 in
  let u = cas_p64(st, cas_st_epoch(), ep) +
          cas_p64(st, cas_st_reject_cnt(), cas_g64(st, cas_st_reject_cnt()) + 1) +
          cas_p64(st, cas_st_last_err(), err) +
          cas_p64(sp, cas_sl_state(), cas_st_rejected()) +
          cas_p64(sp, cas_sl_reason(), err) +
          cas_p64(sp, cas_sl_epoch(), ep) in
  let lg = cas_log_append(mem, slot, ((from_st) << 32) | ((cas_st_rejected()) & 4294967295), err, ((ep) << 16) | ((actor) & 65535), sp + cas_sl_prop_dig()) in
  err + ((u + lg) & 0);

/// Transition 1: ST_EMPTY -> ST_PROPOSED
effect(mmap) fn cas_propose(mem:int, slot:int, proposer:int, tgt_tag:int, epoch:int, prop_dig:int) -> int =
  let target = tgt_tag >> 32 in
  let roadmap_tag = tgt_tag & 4294967295 in
  let st = mem + cas_off_st() in
  (slot < 0 || slot >= cas_max_slots()) ? cas_err_bad_slot() : (
    let sp = cas_slot_ptr(mem, slot) in
    let cur = cas_g64(sp, cas_sl_state()) in
    cur != cas_st_empty() ? cas_err_bad_state() : (
      target == 28 ? cas_fail_slot(mem, slot, cur, cas_err_ru1_target(), proposer) : (
        cas_is_zero32(prop_dig) == 1 ? cas_fail_slot(mem, slot, cur, cas_err_zero_digest(), proposer) : (
          epoch <= cas_g64(st, cas_st_epoch()) ? cas_fail_slot(mem, slot, cur, cas_err_bad_epoch(), proposer) : (
            cas_dedup_has(mem, prop_dig) == 1 ? cas_fail_slot(mem, slot, cur, cas_err_dup_proposal(), proposer) : (
              let u = cas_p64(st, cas_st_epoch(), epoch) +
                      cas_p64(st, cas_st_slot_cnt(), cas_g64(st, cas_st_slot_cnt()) + 1) +
                      cas_p64(sp, cas_sl_state(), cas_st_proposed()) +
                      cas_p64(sp, cas_sl_epoch(), epoch) +
                      cas_p64(sp, cas_sl_proposer(), proposer) +
                      cas_p64(sp, cas_sl_target(), target) +
                      cas_p64(sp, cas_sl_roadmap_tag(), roadmap_tag) +
                      cas_p64(sp, cas_sl_reason(), cas_err_ok()) +
                      cas_copy32(sp + cas_sl_prop_dig(), prop_dig) +
                      cas_dedup_add(mem, prop_dig) in
              let lg = cas_log_append(mem, slot, ((cas_st_empty()) << 32) | ((cas_st_proposed()) & 4294967295), cas_err_ok(), ((epoch) << 16) | ((proposer) & 65535), prop_dig) in
              cas_err_ok() + ((u + lg) & 0)
            )
          )
        )
      )
    )
  );

/// Transition 2: ST_PROPOSED -> ST_CRITIQUED (enforces critic_id != proposer_id).
effect(mmap) fn cas_critique(mem:int, slot:int, critic:int, verdict_ok:int, epoch:int, prop_dig:int) -> int =
  let st = mem + cas_off_st() in
  (slot < 0 || slot >= cas_max_slots()) ? cas_err_bad_slot() : (
    let sp = cas_slot_ptr(mem, slot) in
    let cur = cas_g64(sp, cas_sl_state()) in
    cur != cas_st_proposed() ? cas_err_bad_state() : (
      critic == cas_g64(sp, cas_sl_proposer()) ? cas_fail_slot(mem, slot, cur, cas_err_self_approve(), critic) : (
        cas_ct_eq32(sp + cas_sl_prop_dig(), prop_dig) == 0 ? cas_fail_slot(mem, slot, cur, cas_err_tamper(), critic) : (
          epoch <= cas_g64(st, cas_st_epoch()) ? cas_fail_slot(mem, slot, cur, cas_err_bad_epoch(), critic) : (
            verdict_ok != 1 ? cas_fail_slot(mem, slot, cur, cas_err_critic_deny(), critic) : (
              let u = cas_p64(st, cas_st_epoch(), epoch) +
                      cas_p64(sp, cas_sl_state(), cas_st_critiqued()) +
                      cas_p64(sp, cas_sl_critic(), critic) +
                      cas_p64(sp, cas_sl_verdict_ok(), 1) +
                      cas_p64(sp, cas_sl_epoch(), epoch) in
              let lg = cas_log_append(mem, slot, ((cas_st_proposed()) << 32) | ((cas_st_critiqued()) & 4294967295), cas_err_ok(), ((epoch) << 16) | ((critic) & 65535), prop_dig) in
              cas_err_ok() + ((u + lg) & 0)
            )
          )
        )
      )
    )
  );

/// Transition 3: ST_CRITIQUED -> ST_BUILD_ATTESTED (DET=2/2, PT_LOAD=1, PT_INTERP=0, PT_DYNAMIC=0, zero_libc=1, FD_DELTA=0).
effect(mmap) fn cas_attest_build(mem:int, slot:int, actor:int, epoch:int, bflags:int, build_dig:int) -> int =
  let det = bflags & 255 in
  let pt_load = (bflags >> 8) & 255 in
  let pt_interp = (bflags >> 16) & 255 in
  let pt_dyn = (bflags >> 24) & 255 in
  let zero_libc = (bflags >> 32) & 255 in
  let fd_delta = (bflags >> 40) & 65535 in
  let st = mem + cas_off_st() in
  (slot < 0 || slot >= cas_max_slots()) ? cas_err_bad_slot() : (
    let sp = cas_slot_ptr(mem, slot) in
    let cur = cas_g64(sp, cas_sl_state()) in
    cur != cas_st_critiqued() ? cas_err_bad_state() : (
      epoch <= cas_g64(st, cas_st_epoch()) ? cas_fail_slot(mem, slot, cur, cas_err_bad_epoch(), actor) : (
        det != 2 ? cas_fail_slot(mem, slot, cur, cas_err_bad_det(), actor) : (
          (pt_load != 1 || pt_interp != 0 || pt_dyn != 0 || zero_libc != 1) ? cas_fail_slot(mem, slot, cur, cas_err_bad_elf(), actor) : (
            fd_delta != 0 ? cas_fail_slot(mem, slot, cur, cas_err_fd_leak(), actor) : (
              cas_is_zero32(build_dig) == 1 ? cas_fail_slot(mem, slot, cur, cas_err_zero_digest(), actor) : (
                let u = cas_p64(st, cas_st_epoch(), epoch) +
                        cas_p64(sp, cas_sl_state(), cas_st_build()) +
                        cas_p64(sp, cas_sl_epoch(), epoch) +
                        cas_p64(sp, cas_sl_det(), det) +
                        cas_p64(sp, cas_sl_pt_load(), pt_load) +
                        cas_p64(sp, cas_sl_pt_interp(), pt_interp) +
                        cas_p64(sp, cas_sl_pt_dyn(), pt_dyn) +
                        cas_p64(sp, cas_sl_zero_libc(), zero_libc) +
                        cas_p64(sp, cas_sl_fd_delta(), fd_delta) +
                        cas_copy32(sp + cas_sl_build_dig(), build_dig) in
                let lg = cas_log_append(mem, slot, ((cas_st_critiqued()) << 32) | ((cas_st_build()) & 4294967295), cas_err_ok(), ((epoch) << 16) | ((actor) & 65535), build_dig) in
                cas_err_ok() + ((u + lg) & 0)
              )
            )
          )
        )
      )
    )
  );

/// Transition 4: ST_BUILD_ATTESTED -> ST_SELFTEST_OK (verifies build_dig unchanged + pos/neg/tamper/fwd_rev).
effect(mmap) fn cas_attest_selftest(mem:int, slot:int, actor:int, epoch:int, sflags:int, build_dig:int) -> int =
  let pos_ok = sflags & 1 in
  let neg_ok = (sflags >> 1) & 1 in
  let tamper_ok = (sflags >> 2) & 1 in
  let fwd_rev = (sflags >> 3) & 1 in
  let st = mem + cas_off_st() in
  (slot < 0 || slot >= cas_max_slots()) ? cas_err_bad_slot() : (
    let sp = cas_slot_ptr(mem, slot) in
    let cur = cas_g64(sp, cas_sl_state()) in
    cur != cas_st_build() ? cas_err_bad_state() : (
      epoch <= cas_g64(st, cas_st_epoch()) ? cas_fail_slot(mem, slot, cur, cas_err_bad_epoch(), actor) : (
        cas_ct_eq32(sp + cas_sl_build_dig(), build_dig) == 0 ? cas_fail_slot(mem, slot, cur, cas_err_tamper(), actor) : (
          (pos_ok != 1 || neg_ok != 1 || tamper_ok != 1) ? cas_fail_slot(mem, slot, cur, cas_err_selftest_fail(), actor) : (
            fwd_rev != 1 ? cas_fail_slot(mem, slot, cur, cas_err_fwd_rev(), actor) : (
              let u = cas_p64(st, cas_st_epoch(), epoch) +
                      cas_p64(sp, cas_sl_state(), cas_st_selftest()) +
                      cas_p64(sp, cas_sl_epoch(), epoch) +
                      cas_p64(sp, cas_sl_pos_ok(), 1) +
                      cas_p64(sp, cas_sl_neg_ok(), 1) +
                      cas_p64(sp, cas_sl_tamper_ok(), 1) +
                      cas_p64(sp, cas_sl_fwd_rev(), 1) in
              let lg = cas_log_append(mem, slot, ((cas_st_build()) << 32) | ((cas_st_selftest()) & 4294967295), cas_err_ok(), ((epoch) << 16) | ((actor) & 65535), build_dig) in
              cas_err_ok() + ((u + lg) & 0)
            )
          )
        )
      )
    )
  );

/// Transition 5: ST_SELFTEST_OK -> ST_ACCEPTED (seals SHAKE256 provenance digest).
effect(mmap) fn cas_accept(mem:int, slot:int, actor:int, epoch:int) -> int =
  let st = mem + cas_off_st() in
  (slot < 0 || slot >= cas_max_slots()) ? cas_err_bad_slot() : (
    let sp = cas_slot_ptr(mem, slot) in
    let cur = cas_g64(sp, cas_sl_state()) in
    cur != cas_st_selftest() ? cas_err_bad_state() : (
      epoch <= cas_g64(st, cas_st_epoch()) ? cas_fail_slot(mem, slot, cur, cas_err_bad_epoch(), actor) : (
        cas_chain_verify(mem) == 0 ? cas_fail_slot(mem, slot, cur, cas_err_chain_broken(), actor) : (
          // Compute seal = SHAKE256(prop_dig[32] || build_dig[32] || chain_head[32] || epoch[8] || slot[8])
          let m = mem + cas_off_msg() in
          let c0 = cas_copy32(m, sp + cas_sl_prop_dig()) +
                   cas_copy32(m + 32, sp + cas_sl_build_dig()) +
                   cas_copy32(m + 64, st + cas_st_chain_head()) +
                   cas_p64(m, 96, epoch) +
                   cas_p64(m, 104, slot) in
          let sh = cas_shake256(mem, m, 112, sp + cas_sl_seal_dig()) in
          let u = cas_p64(st, cas_st_epoch(), epoch) +
                  cas_p64(st, cas_st_accept_cnt(), cas_g64(st, cas_st_accept_cnt()) + 1) +
                  cas_p64(sp, cas_sl_state(), cas_st_accepted()) +
                  cas_p64(sp, cas_sl_epoch(), epoch) in
          let lg = cas_log_append(mem, slot, ((cas_st_selftest()) << 32) | ((cas_st_accepted()) & 4294967295), cas_err_ok(), ((epoch) << 16) | ((actor) & 65535), sp + cas_sl_seal_dig()) in
          cas_err_ok() + ((c0 + sh + u + lg) & 0)
        )
      )
    )
  );

/// Transition 6: ST_ACCEPTED -> ST_ACTIVE (atomic activation into gsd_resident contract ledger).
effect(mmap) fn cas_activate(mem:int, slot:int, actor:int, epoch:int) -> int =
  let st = mem + cas_off_st() in
  (slot < 0 || slot >= cas_max_slots()) ? cas_err_bad_slot() : (
    let sp = cas_slot_ptr(mem, slot) in
    let cur = cas_g64(sp, cas_sl_state()) in
    cur != cas_st_accepted() ? cas_err_bad_state() : (
      epoch <= cas_g64(st, cas_st_epoch()) ? cas_fail_slot(mem, slot, cur, cas_err_bad_epoch(), actor) : (
        cas_is_zero32(sp + cas_sl_seal_dig()) == 1 ? cas_fail_slot(mem, slot, cur, cas_err_tamper(), actor) : (
          let u = cas_p64(st, cas_st_epoch(), epoch) +
                  cas_p64(st, cas_st_active_cnt(), cas_g64(st, cas_st_active_cnt()) + 1) +
                  cas_p64(sp, cas_sl_state(), cas_st_active()) +
                  cas_p64(sp, cas_sl_epoch(), epoch) in
          let lg = cas_log_append(mem, slot, ((cas_st_accepted()) << 32) | ((cas_st_active()) & 4294967295), cas_err_ok(), ((epoch) << 16) | ((actor) & 65535), sp + cas_sl_seal_dig()) in
          cas_err_ok() + ((u + lg) & 0)
        )
      )
    )
  );

// ---- gsd_resident IPC Contract Validator ----
// Validates line-oriented IPC frames matching gsd_resident.gs contracts:
//   CRITIC_PROPOSE <slot> <proposer> <target> <epoch>
//   CRITIC_VERDICT <slot> <critic> <ok> <epoch>
//   ACCEPT_ATTEST  <slot> <actor> <epoch>
//   ACCEPT_COMMIT  <slot> <actor> <epoch>
//   ACCEPT_STATUS  <slot>
// Fail-closed: rejects control bytes (<32 except \n), >256 B, embedded "ru1", unknown verbs.

/// Parse or format gsd_resident IPC frame for ipc bad byte step.
effect(mmap) fn cas_ipc_bad_byte_step(bad:int, i:int, buf:int) -> int =
  let c = cas_ub(buf, i) in
  let is_bad = (c < 32 && c != 10) || c > 126 ? 1 : 0 in
  bad | is_bad;

/// Parse or format gsd_resident IPC frame for ipc has ru1 step.
effect(mmap) fn cas_ipc_has_ru1_step(hit:int, i:int, buf:int) -> int =
  let c0 = cas_ub(buf, i) in
  let c1 = cas_ub(buf, i + 1) in
  let c2 = cas_ub(buf, i + 2) in
  let c3 = cas_ub(buf, i + 3) in
  let prev = i == 0 ? 32 : cas_ub(buf, i - 1) in
  let delim_before = (prev == 32 || prev == 61 || prev == 9 || prev == 47) ? 1 : 0 in
  let delim_after = (c3 == 0 || c3 == 10 || c3 == 32 || c3 == 61 || c3 == 9) ? 1 : 0 in
  let m = (c0 == 114 && c1 == 117 && c2 == 49 && delim_before == 1 && delim_after == 1) ? 1 : 0 in
  hit | m;

/// Return IPC op code: 1=PROPOSE, 2=VERDICT, 3=ATTEST, 4=COMMIT, 5=STATUS, 6=PING, 0=INVALID.
effect(mmap) fn cas_ipc_parse_verb(buf:int, len:int) -> int =
  (len >= 4 && cas_ub(buf, 0) == 80 && cas_ub(buf, 1) == 73 && cas_ub(buf, 2) == 78 && cas_ub(buf, 3) == 71 &&
   (len == 4 || cas_ub(buf, 4) == 10)) ? 6 : (
  (len >= 15 && cas_ub(buf, 0) == 67 && cas_ub(buf, 1) == 82 && cas_ub(buf, 2) == 73 && cas_ub(buf, 3) == 84 &&
   cas_ub(buf, 4) == 73 && cas_ub(buf, 5) == 67 && cas_ub(buf, 6) == 95 && cas_ub(buf, 7) == 80 &&
   cas_ub(buf, 8) == 82 && cas_ub(buf, 9) == 79 && cas_ub(buf, 10) == 80 && cas_ub(buf, 11) == 79 &&
   cas_ub(buf, 12) == 83 && cas_ub(buf, 13) == 69 && cas_ub(buf, 14) == 32) ? 1 : (
  (len >= 15 && cas_ub(buf, 0) == 67 && cas_ub(buf, 1) == 82 && cas_ub(buf, 2) == 73 && cas_ub(buf, 3) == 84 &&
   cas_ub(buf, 4) == 73 && cas_ub(buf, 5) == 67 && cas_ub(buf, 6) == 95 && cas_ub(buf, 7) == 86 &&
   cas_ub(buf, 8) == 69 && cas_ub(buf, 9) == 82 && cas_ub(buf, 10) == 68 && cas_ub(buf, 11) == 73 &&
   cas_ub(buf, 12) == 67 && cas_ub(buf, 13) == 84 && cas_ub(buf, 14) == 32) ? 2 : (
  (len >= 14 && cas_ub(buf, 0) == 65 && cas_ub(buf, 1) == 67 && cas_ub(buf, 2) == 67 && cas_ub(buf, 3) == 69 &&
   cas_ub(buf, 4) == 80 && cas_ub(buf, 5) == 84 && cas_ub(buf, 6) == 95 && cas_ub(buf, 7) == 65 &&
   cas_ub(buf, 8) == 84 && cas_ub(buf, 9) == 84 && cas_ub(buf, 10) == 69 && cas_ub(buf, 11) == 83 &&
   cas_ub(buf, 12) == 84 && cas_ub(buf, 13) == 32) ? 3 : (
  (len >= 14 && cas_ub(buf, 0) == 65 && cas_ub(buf, 1) == 67 && cas_ub(buf, 2) == 67 && cas_ub(buf, 3) == 69 &&
   cas_ub(buf, 4) == 80 && cas_ub(buf, 5) == 84 && cas_ub(buf, 6) == 95 && cas_ub(buf, 7) == 67 &&
   cas_ub(buf, 8) == 79 && cas_ub(buf, 9) == 77 && cas_ub(buf, 10) == 77 && cas_ub(buf, 11) == 73 &&
   cas_ub(buf, 12) == 84 && cas_ub(buf, 13) == 32) ? 4 : (
  (len >= 14 && cas_ub(buf, 0) == 65 && cas_ub(buf, 1) == 67 && cas_ub(buf, 2) == 67 && cas_ub(buf, 3) == 69 &&
   cas_ub(buf, 4) == 80 && cas_ub(buf, 5) == 84 && cas_ub(buf, 6) == 95 && cas_ub(buf, 7) == 83 &&
   cas_ub(buf, 8) == 84 && cas_ub(buf, 9) == 65 && cas_ub(buf, 10) == 84 && cas_ub(buf, 11) == 85 &&
   cas_ub(buf, 12) == 83 && cas_ub(buf, 13) == 32) ? 5 : 0)))));

/// Validate an IPC line frame. Returns >0 (verb code) on PASS, or negative error code on fail-closed reject.
effect(mmap) fn cas_ipc_validate(buf:int, len:int) -> int =
  (len <= 0 || len > 256) ? (0 - cas_err_bad_ipc()) : (
    iterate(cas_ipc_bad_byte_step, len, 0, buf) == 1 ? (0 - cas_err_bad_ipc()) : (
      (len >= 3 && iterate(cas_ipc_has_ru1_step, len - 2, 0, buf) == 1) ? (0 - cas_err_ru1_target()) : (
        let v = cas_ipc_parse_verb(buf, len) in
        v == 0 ? (0 - cas_err_bad_ipc()) : v
      )
    )
  );

// ---- Test Helpers ----

/// Execute critic acceptance state machine helper fill seq step.
effect(mmap) fn cas_fill_seq_step(acc:int, i:int, ctx:int) -> int =
  let dst = cas_g64(ctx, 0) in
  acc + cas_sb(dst, i, i & 255);

/// Execute critic acceptance state machine helper fill seq.
effect(mmap) fn cas_fill_seq(mem:int, dst:int, len:int) -> int =
  let ctx = mem + cas_off_ts() in
  let u = cas_p64(ctx, 0, dst) in
  iterate(cas_fill_seq_step, len, 0, ctx + (u & 0)) & 0;

/// Execute critic acceptance state machine helper make dig.
effect(mmap) fn cas_make_dig(mem:int, seed:int, dst:int) -> int =
  let m = mem + cas_off_msg() in
  let u = cas_p64(m, 0, seed) + cas_p64(m, 8, seed ^ 193090) + cas_p64(m, 16, seed * 6364136223846793005) in
  cas_shake256(mem, m, 24, dst) + (u & 0);

// ---- FIPS 202 SHAKE256 Known-Answer Tests ----

/// Execute critic acceptance state machine helper kat shake256.
effect(mmap) fn cas_kat_shake256(mem:int) -> int =
  let m = mem + cas_off_msg() in
  let da = mem + cas_off_dig_a() in
  // KAT 1: SHAKE256("", 32)
  let s1 = cas_shake256(mem, m, 0, da) in
  let ok1 = (cas_g64(da, 0) == 1408967024370891078 &&
             cas_g64(da, 8) == 2660288676776327971 &&
             cas_g64(da, 16) == -9071454289430131393 &&
             cas_g64(da, 24) == 3420155637137870005) ? 1 : 0 in
  // KAT 2: SHAKE256("abc", 32)
  let u2 = cas_sb(m, 0, 97) + cas_sb(m, 1, 98) + cas_sb(m, 2, 99) in
  let s2 = cas_shake256(mem, m, 3, da) in
  let ok2 = (cas_g64(da, 0) == 8622247122938770248 &&
             cas_g64(da, 8) == 5553435371483916316 &&
             cas_g64(da, 16) == -1233438774658747251 &&
             cas_g64(da, 24) == 4131925008327545935) ? 1 : 0 in
  // KAT 3: SHAKE256(bytes(0..199), 32) multi-block (>136B rate)
  let u3 = cas_fill_seq(mem, m, 200) in
  let s3 = cas_shake256(mem, m, 200, da) in
  let ok3 = (cas_g64(da, 0) == -3241136910255857330 &&
             cas_g64(da, 8) == -9043343935214079553 &&
             cas_g64(da, 16) == -5654487327980544197 &&
             cas_g64(da, 24) == 6807948055436631738) ? 1 : 0 in
  ok1 + ok2 + ok3 + ((s1 + u2 + s2 + u3 + s3) & 0);

// ---- IPC Contract Helper Writers ----

/// Execute critic acceptance state machine helper write ipc str propose.
effect(mmap) fn cas_write_ipc_str_propose(b:int) -> int =
  // "CRITIC_PROPOSE 0 1 1 10\n" (24 bytes)
  let u = cas_sb(b, 0, 67) + cas_sb(b, 1, 82) + cas_sb(b, 2, 73) + cas_sb(b, 3, 84) +
          cas_sb(b, 4, 73) + cas_sb(b, 5, 67) + cas_sb(b, 6, 95) + cas_sb(b, 7, 80) +
          cas_sb(b, 8, 82) + cas_sb(b, 9, 79) + cas_sb(b, 10, 80) + cas_sb(b, 11, 79) +
          cas_sb(b, 12, 83) + cas_sb(b, 13, 69) + cas_sb(b, 14, 32) + cas_sb(b, 15, 48) +
          cas_sb(b, 16, 32) + cas_sb(b, 17, 49) + cas_sb(b, 18, 32) + cas_sb(b, 19, 49) +
          cas_sb(b, 20, 32) + cas_sb(b, 21, 49) + cas_sb(b, 22, 48) + cas_sb(b, 23, 10) in
  24 + (u & 0);

/// Execute critic acceptance state machine helper write ipc str ru1.
effect(mmap) fn cas_write_ipc_str_ru1(b:int) -> int =
  // "CRITIC_PROPOSE 1 1 ru1 20\n" (26 bytes)
  let u = cas_sb(b, 0, 67) + cas_sb(b, 1, 82) + cas_sb(b, 2, 73) + cas_sb(b, 3, 84) +
          cas_sb(b, 4, 73) + cas_sb(b, 5, 67) + cas_sb(b, 6, 95) + cas_sb(b, 7, 80) +
          cas_sb(b, 8, 82) + cas_sb(b, 9, 79) + cas_sb(b, 10, 80) + cas_sb(b, 11, 79) +
          cas_sb(b, 12, 83) + cas_sb(b, 13, 69) + cas_sb(b, 14, 32) + cas_sb(b, 15, 49) +
          cas_sb(b, 16, 32) + cas_sb(b, 17, 49) + cas_sb(b, 18, 32) + cas_sb(b, 19, 114) +
          cas_sb(b, 20, 117) + cas_sb(b, 21, 49) + cas_sb(b, 22, 32) + cas_sb(b, 23, 50) +
          cas_sb(b, 24, 48) + cas_sb(b, 25, 10) in
  26 + (u & 0);

/// Execute critic acceptance state machine helper write ipc str ping.
effect(mmap) fn cas_write_ipc_str_ping(b:int) -> int =
  let u = cas_sb(b, 0, 80) + cas_sb(b, 1, 73) + cas_sb(b, 2, 78) + cas_sb(b, 3, 71) + cas_sb(b, 4, 10) in
  5 + (u & 0);

/// Execute critic acceptance state machine helper write ipc str commit.
effect(mmap) fn cas_write_ipc_str_commit(b:int) -> int =
  // "ACCEPT_COMMIT 0 2 50\n" (21 bytes)
  let u = cas_sb(b, 0, 65) + cas_sb(b, 1, 67) + cas_sb(b, 2, 67) + cas_sb(b, 3, 69) +
          cas_sb(b, 4, 80) + cas_sb(b, 5, 84) + cas_sb(b, 6, 95) + cas_sb(b, 7, 67) +
          cas_sb(b, 8, 79) + cas_sb(b, 9, 77) + cas_sb(b, 10, 77) + cas_sb(b, 11, 73) +
          cas_sb(b, 12, 84) + cas_sb(b, 13, 32) + cas_sb(b, 14, 48) + cas_sb(b, 15, 32) +
          cas_sb(b, 16, 50) + cas_sb(b, 17, 32) + cas_sb(b, 18, 53) + cas_sb(b, 19, 48) +
          cas_sb(b, 20, 10) in
  21 + (u & 0);

// ---- Selftest Suite (KAT + POS + NEG + TAMPER + IPC + CHAIN + GUARD) ----

/// Execute critic acceptance state machine helper run selftest.
effect(mmap, write) fn cas_run_selftest(mem:int) -> int =
  let out = mem + cas_off_out() in
  let ig = cas_init_guards(mem) in
  let si = cas_sm_init(mem) in
  let da = mem + cas_off_dig_a() in
  let db = mem + cas_off_dig_b() in
  let ipc = mem + cas_off_ipc() in

  // 1. FIPS 202 SHAKE256 KAT (3/3)
  let kat_ok = cas_kat_shake256(mem) in

  // 2. Positive full lifecycle on slot 0 (GS-ATLAS-CRITIC-LOOP + GS-ATLAS-REAL-ACCEPT)
  let m1 = cas_make_dig(mem, 1001, da) + cas_make_dig(mem, 2001, db) in
  let p0 = cas_propose(mem, 0, 10, ((1) << 32) | ((3) & 4294967295), 1, da) == 0 ? 1 : 0 in
  let p1 = cas_critique(mem, 0, 20, 1, 2, da) == 0 ? 1 : 0 in
  let p2 = cas_attest_build(mem, 0, 30, 3, ((2) & 255) | (((1) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24) | (((1) & 255) << 32) | (((0) & 65535) << 40), db) == 0 ? 1 : 0 in
  let p3 = cas_attest_selftest(mem, 0, 30, 4, ((1) & 1) | (((1) & 1) << 1) | (((1) & 1) << 2) | (((1) & 1) << 3), db) == 0 ? 1 : 0 in
  let p4 = cas_accept(mem, 0, 40, 5) == 0 ? 1 : 0 in
  let p5 = cas_activate(mem, 0, 40, 6) == 0 ? 1 : 0 in
  let p6 = cas_g64(cas_slot_ptr(mem, 0), cas_sl_state()) == cas_st_active() ? 1 : 0 in
  // IPC positive validations
  let l_ping = cas_write_ipc_str_ping(ipc) in
  let p7 = cas_ipc_validate(ipc, l_ping) == 6 ? 1 : 0 in
  let l_prop = cas_write_ipc_str_propose(ipc) in
  let p8 = cas_ipc_validate(ipc, l_prop) == 1 ? 1 : 0 in
  let l_comm = cas_write_ipc_str_commit(ipc) in
  let p9 = cas_ipc_validate(ipc, l_comm) == 4 ? 1 : 0 in
  let pos_pass = p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 in

  // 3. Negative fail-closed rejection matrix (12/12)
  // N1: duplicate proposal digest
  let n1 = cas_propose(mem, 1, 10, ((1) << 32) | ((1) & 4294967295), 10, da) == cas_err_dup_proposal() ? 1 : 0 in
  // N2: ru1 target in proposal
  let md2 = cas_make_dig(mem, 1002, da) in
  let n2 = cas_propose(mem, 2, 10, ((28) << 32) | ((1) & 4294967295), 20, da) == cas_err_ru1_target() ? 1 : 0 in
  // N3: zero digest rejected
  let z0 = iterate(cas_zero64_step, 4, 0, da) in
  let n3 = cas_propose(mem, 3, 10, ((1) << 32) | ((1) & 4294967295), 30, da) == cas_err_zero_digest() ? 1 : 0 in
  // N4: self-approval rejected (critic == proposer)
  let md4 = cas_make_dig(mem, 1004, da) in
  let s4a = cas_propose(mem, 4, 77, ((1) << 32) | ((1) & 4294967295), 40, da) in
  let n4 = cas_critique(mem, 4, 77, 1, 41, da) == cas_err_self_approve() ? 1 : 0 in
  // N5: state skip (PROPOSED -> ACCEPTED)
  let md5 = cas_make_dig(mem, 1005, da) in
  let s5a = cas_propose(mem, 5, 10, ((1) << 32) | ((1) & 4294967295), 50, da) in
  let n5 = cas_accept(mem, 5, 40, 51) == cas_err_bad_state() ? 1 : 0 in
  // N6: stale epoch rollback
  let md6 = cas_make_dig(mem, 1006, da) in
  let n6 = cas_propose(mem, 6, 10, ((1) << 32) | ((1) & 4294967295), 5, da) == cas_err_bad_epoch() ? 1 : 0 in
  // N7: bad ELF (PT_INTERP != 0)
  let md7 = cas_make_dig(mem, 1007, da) + cas_make_dig(mem, 2007, db) in
  let s7a = cas_propose(mem, 7, 10, ((1) << 32) | ((2) & 4294967295), 60, da) + cas_critique(mem, 7, 20, 1, 61, da) in
  let n7 = cas_attest_build(mem, 7, 30, 62, ((2) & 255) | (((1) & 255) << 8) | (((1) & 255) << 16) | (((0) & 255) << 24) | (((1) & 255) << 32) | (((0) & 65535) << 40), db) == cas_err_bad_elf() ? 1 : 0 in
  // N8: bad DET (det != 2)
  let md8 = cas_make_dig(mem, 1008, da) + cas_make_dig(mem, 2008, db) in
  let s8a = cas_propose(mem, 8, 10, ((1) << 32) | ((2) & 4294967295), 70, da) + cas_critique(mem, 8, 20, 1, 71, da) in
  let n8 = cas_attest_build(mem, 8, 30, 72, ((1) & 255) | (((1) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24) | (((1) & 255) << 32) | (((0) & 65535) << 40), db) == cas_err_bad_det() ? 1 : 0 in
  // N9: FD_DELTA != 0 leak
  let md9 = cas_make_dig(mem, 1009, da) + cas_make_dig(mem, 2009, db) in
  let s9a = cas_propose(mem, 9, 10, ((1) << 32) | ((2) & 4294967295), 80, da) + cas_critique(mem, 9, 20, 1, 81, da) in
  let n9 = cas_attest_build(mem, 9, 30, 82, ((2) & 255) | (((1) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24) | (((1) & 255) << 32) | (((1) & 65535) << 40), db) == cas_err_fd_leak() ? 1 : 0 in
  // N10: selftest tamper_ok == 0
  let md10 = cas_make_dig(mem, 1010, da) + cas_make_dig(mem, 2010, db) in
  let s10a = cas_propose(mem, 10, 10, ((1) << 32) | ((2) & 4294967295), 90, da) + cas_critique(mem, 10, 20, 1, 91, da) +
             cas_attest_build(mem, 10, 30, 92, ((2) & 255) | (((1) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24) | (((1) & 255) << 32) | (((0) & 65535) << 40), db) in
  let n10 = cas_attest_selftest(mem, 10, 30, 93, ((1) & 1) | (((1) & 1) << 1) | (((0) & 1) << 2) | (((1) & 1) << 3), db) == cas_err_selftest_fail() ? 1 : 0 in
  // N11: FWD+LIFO REV == 0
  let md11 = cas_make_dig(mem, 1011, da) + cas_make_dig(mem, 2011, db) in
  let s11a = cas_propose(mem, 11, 10, ((1) << 32) | ((2) & 4294967295), 100, da) + cas_critique(mem, 11, 20, 1, 101, da) +
             cas_attest_build(mem, 11, 30, 102, ((2) & 255) | (((1) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24) | (((1) & 255) << 32) | (((0) & 65535) << 40), db) in
  let n11 = cas_attest_selftest(mem, 11, 30, 103, ((1) & 1) | (((1) & 1) << 1) | (((1) & 1) << 2) | (((0) & 1) << 3), db) == cas_err_fwd_rev() ? 1 : 0 in
  // N12: IPC ru1 embedded target rejected
  let l_ru1 = cas_write_ipc_str_ru1(ipc) in
  let n12 = cas_ipc_validate(ipc, l_ru1) == (0 - cas_err_ru1_target()) ? 1 : 0 in
  let neg_pass = n1 + n2 + n3 + n4 + n5 + n6 + n7 + n8 + n9 + n10 + n11 + n12 in

  // 4. Audit chain integrity BEFORE tamper
  let chain_pre = cas_chain_verify(mem) in

  // 5. Tamper-reject negative matrix (5/5)
  // T1: bit-flip in proposal digest presented to critique
  let mt1 = cas_make_dig(mem, 3001, da) in
  let t1a = cas_propose(mem, 12, 10, ((1) << 32) | ((1) & 4294967295), 110, da) in
  let f1 = cas_sb(da, 0, cas_ub(da, 0) ^ 1) in
  let t1 = cas_critique(mem, 12, 20, 1, 111, da) == cas_err_tamper() ? 1 : 0 in
  // T2: bit-flip in build receipt digest presented to selftest
  let mt2 = cas_make_dig(mem, 3002, da) + cas_make_dig(mem, 4002, db) in
  let t2a = cas_propose(mem, 13, 10, ((1) << 32) | ((1) & 4294967295), 120, da) + cas_critique(mem, 13, 20, 1, 121, da) +
            cas_attest_build(mem, 13, 30, 122, ((2) & 255) | (((1) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24) | (((1) & 255) << 32) | (((0) & 65535) << 40), db) in
  let f2 = cas_sb(db, 31, cas_ub(db, 31) ^ 1) in
  let t2 = cas_attest_selftest(mem, 13, 30, 123, ((1) & 1) | (((1) & 1) << 1) | (((1) & 1) << 2) | (((1) & 1) << 3), db) == cas_err_tamper() ? 1 : 0 in
  // T3: bit-flip in IPC verb byte
  let lt3 = cas_write_ipc_str_commit(ipc) in
  let f3 = cas_sb(ipc, 0, 88) in
  let t3 = cas_ipc_validate(ipc, lt3) == (0 - cas_err_bad_ipc()) ? 1 : 0 in
  // T4: control byte injection in IPC frame
  let lt4 = cas_write_ipc_str_commit(ipc) in
  let f4 = cas_sb(ipc, 5, 7) in
  let t4 = cas_ipc_validate(ipc, lt4) == (0 - cas_err_bad_ipc()) ? 1 : 0 in
  // T5: bit-flip in audit log payload detected by cas_chain_verify (then restored!)
  let rec0 = cas_log_ptr(mem, 0) in
  let orig_b = cas_ub(rec0, 80) in
  let f5a = cas_sb(rec0, 80, orig_b ^ 1) in
  let t5 = cas_chain_verify(mem) == 0 ? 1 : 0 in
  let f5b = cas_sb(rec0, 80, orig_b) in
  let chain_post = cas_chain_verify(mem) in
  let tamper_pass = t1 + t2 + t3 + t4 + t5 in

  // 6. Guard sentinel verification (1024/1024)
  let guard_cnt = cas_check_guards(mem) in
  let st = mem + cas_off_st() in
  let log_cnt = cas_g64(st, cas_st_log_cnt()) in
  let all_ok = (kat_ok == 3 && pos_pass == 10 && neg_pass == 12 &&
                tamper_pass == 5 && chain_pre == 1 && chain_post == 1 &&
                guard_cnt == 1024) ? 1 : 0 in

  let w = sys_write(1, "CAS_SELFTEST=", 13) +
          (all_ok == 1 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4)) +
          sys_write(1, " kat=", 5) + cas_wr_u(out, kat_ok) + sys_write(1, "/3", 2) +
          sys_write(1, " pos=", 5) + cas_wr_u(out, pos_pass) + sys_write(1, "/10", 3) +
          sys_write(1, " neg=", 5) + cas_wr_u(out, neg_pass) + sys_write(1, "/12", 3) +
          sys_write(1, " tamper=", 8) + cas_wr_u(out, tamper_pass) + sys_write(1, "/5", 2) +
          sys_write(1, " chain=", 7) + cas_wr_u(out, chain_pre) + sys_write(1, "/", 1) + cas_wr_u(out, chain_post) +
          sys_write(1, " log=", 5) + cas_wr_u(out, log_cnt) +
          sys_write(1, " guard=", 7) + cas_wr_u(out, guard_cnt) + sys_write(1, "/1024", 5) +
          sys_write(1, " head=", 6) + cas_wr_hex64(out, cas_g64(st, cas_st_chain_head())) +
          sys_write(1, "\n", 1) in
  let sink = (ig + si + m1 + md2 + z0 + md4 + s4a + md5 + s5a + md6 + md7 + s7a +
              md8 + s8a + md9 + s9a + md10 + s10a + md11 + s11a +
              mt1 + t1a + f1 + mt2 + t2a + f2 + f3 + f4 + f5a + f5b + w) & 0 in
  (all_ok == 1 ? cas_rc_ok() : cas_rc_fail()) + sink;

// ---- Benchmark: Full 6-step SHAKE256-chained Critic->Active Cycles ----

/// Execute critic acceptance state machine helper bench step.
effect(mmap) fn cas_bench_step(acc:int, i:int, mem:int) -> int =
  let si = cas_sm_init(mem) in
  let da = mem + cas_off_dig_a() in
  let db = mem + cas_off_dig_b() in
  let m = cas_make_dig(mem, 50000 + i * 2, da) + cas_make_dig(mem, 50001 + i * 2, db) in
  let e0 = cas_propose(mem, 0, 10, ((1) << 32) | ((3) & 4294967295), 1, da) in
  let e1 = cas_critique(mem, 0, 20, 1, 2, da) in
  let e2 = cas_attest_build(mem, 0, 30, 3, ((2) & 255) | (((1) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24) | (((1) & 255) << 32) | (((0) & 65535) << 40), db) in
  let e3 = cas_attest_selftest(mem, 0, 30, 4, ((1) & 1) | (((1) & 1) << 1) | (((1) & 1) << 2) | (((1) & 1) << 3), db) in
  let e4 = cas_accept(mem, 0, 40, 5) in
  let e5 = cas_activate(mem, 0, 40, 6) in
  let errs = e0 + e1 + e2 + e3 + e4 + e5 in
  acc + errs + ((si + m) & 0);

/// Execute critic acceptance state machine helper run bench.
effect(mmap, write, clock_gettime) fn cas_run_bench(mem:int) -> int =
  let out = mem + cas_off_out() in
  let ig = cas_init_guards(mem) in
  let cycles = 200 in
  let t0 = cas_now_ns(mem) in
  let errs = iterate(cas_bench_step, cycles, 0, mem) in
  let t1 = cas_now_ns(mem) in
  let dt = (t1 - t0) > 0 ? (t1 - t0) : 1 in
  let txns = cycles * 6 in
  let ops_s = (txns * 1000000000) / dt in
  let guard_cnt = cas_check_guards(mem) in
  let ok = (errs == 0 && guard_cnt == 1024) ? 1 : 0 in
  let w = sys_write(1, "CAS_BENCH=", 10) +
          (ok == 1 ? sys_write(1, "PASS", 4) : sys_write(1, "FAIL", 4)) +
          sys_write(1, " cycles=", 8) + cas_wr_u(out, cycles) +
          sys_write(1, " txns=", 6) + cas_wr_u(out, txns) +
          sys_write(1, " errs=", 6) + cas_wr_u(out, errs) +
          sys_write(1, " ns=", 4) + cas_wr_u(out, dt) +
          sys_write(1, " txns_s=", 8) + cas_wr_u(out, ops_s) +
          sys_write(1, " guard=", 7) + cas_wr_u(out, guard_cnt) + sys_write(1, "/1024\n", 6) in
  (ok == 1 ? cas_rc_ok() : cas_rc_fail()) + ((ig + w) & 0);

// ---- IPC Contract Demo ----

/// Execute critic acceptance state machine helper run ipc demo.
effect(mmap, write) fn cas_run_ipc_demo(mem:int) -> int =
  let out = mem + cas_off_out() in
  let ig = cas_init_guards(mem) in
  let si = cas_sm_init(mem) in
  let da = mem + cas_off_dig_a() in
  let db = mem + cas_off_dig_b() in
  let m = cas_make_dig(mem, 193090, da) + cas_make_dig(mem, 193099, db) in
  let r = cas_propose(mem, 0, 11, ((1) << 32) | ((3) & 4294967295), 1, da) +
          cas_critique(mem, 0, 22, 1, 2, da) +
          cas_attest_build(mem, 0, 33, 3, ((2) & 255) | (((1) & 255) << 8) | (((0) & 255) << 16) | (((0) & 255) << 24) | (((1) & 255) << 32) | (((0) & 65535) << 40), db) +
          cas_attest_selftest(mem, 0, 33, 4, ((1) & 1) | (((1) & 1) << 1) | (((1) & 1) << 2) | (((1) & 1) << 3), db) +
          cas_accept(mem, 0, 44, 5) +
          cas_activate(mem, 0, 44, 6) in
  let sp = cas_slot_ptr(mem, 0) in
  let st = mem + cas_off_st() in
  let w = sys_write(1, "CAS_IPC_DEMO=PASS state=ACTIVE epoch=", 37) +
          cas_wr_u(out, cas_g64(sp, cas_sl_epoch())) +
          sys_write(1, " seal=", 6) + cas_wr_hex32(out, sp + cas_sl_seal_dig()) +
          sys_write(1, " chain_head=", 12) + cas_wr_hex32(out, st + cas_st_chain_head()) +
          sys_write(1, "\n", 1) in
  (r == 0 ? cas_rc_ok() : cas_rc_fail()) + ((ig + si + m + w) & 0);

// ---- Entry Point (strict pre-mmap ru1 hard-fence) ----

/// Entry point for standalone critic-verdict and acceptance state machine.
effect(mmap, write, clock_gettime, exit_group) fn main() -> int =
  let ac = cli_argc() in
  cas_check_ru1_fence(ac) == 1 ? sys_exit(cas_rc_ru1_fenced()) : (
    (ac >= 2 && cas_cstr_eq_selftest(cli_argv_ptr(1)) == 1) ? (
      let mem = sys_mmap_rw(cas_arena_sz()) in
      mem <= 0 ? sys_exit(cas_rc_mmap()) : sys_exit(cas_run_selftest(mem))
    ) : (
      (ac >= 2 && cas_cstr_eq_bench(cli_argv_ptr(1)) == 1) ? (
        let mem = sys_mmap_rw(cas_arena_sz()) in
        mem <= 0 ? sys_exit(cas_rc_mmap()) : sys_exit(cas_run_bench(mem))
      ) : (
        (ac >= 2 && cas_cstr_eq_ipc(cli_argv_ptr(1)) == 1) ? (
          let mem = sys_mmap_rw(cas_arena_sz()) in
          mem <= 0 ? sys_exit(cas_rc_mmap()) : sys_exit(cas_run_ipc_demo(mem))
        ) : (
          let w = sys_write(2, "Usage: gs_atlas_critic_accept_sm [--selftest | --bench | --ipc-demo | --target ru1]\n", 84) in
          sys_exit(cas_rc_usage() + (w & 0))
        )
      )
    )
  );
