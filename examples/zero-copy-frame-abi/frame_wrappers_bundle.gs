// Consolidated domain module: examples/zero-copy-frame-abi/frame_wrappers_bundle.gs
// Members: examples/zero-copy-frame-abi/greenchat_frame_wrapper.gs, examples/zero-copy-frame-abi/ledger_frame_wrapper.gs, examples/zero-copy-frame-abi/myvpn_frame_parity.gs, examples/zero-copy-frame-abi/office_managers_frame_wrapper.gs, examples/zero-copy-frame-abi/slteshka_frame_wrapper.gs, examples/zero-copy-frame-abi/tender_frame_wrapper.gs

// === begin examples/zero-copy-frame-abi/greenchat_frame_wrapper.gs ===
// Zero-Copy Frame/Slice ABI v1 wrapper for apps/pure-gs/greenchat/main.gs (16q)
// Header: [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=payload_len(32)
// Payload: 16 logical 64-bit fields encoded as 32 i32 (lo, hi) pairs in slots [4..35]

fn fabi_gc_magic() -> int = 1196639793;

fn fabi_gc_validate(frame:ints) -> int =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let plen = ints_get(frame, 3, 0) in
  magic != fabi_gc_magic() ? 1 :
  (ver != 1 ? 2 :
  (plen < 32 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

fn fabi_gc_u64(frame:ints, idx:int) -> int =
  let lo = ints_get(frame, idx, 0) in
  let hi = ints_get(frame, idx + 1, 0) in
  let lo_u = lo < 0 ? lo + 4294967296 : lo in
  hi * 4294967296 + lo_u;

fn greenchat_frame_decide_scalar(frame:ints) -> int =
  let status = fabi_gc_validate(frame) in
  status != 0 ? (0 - status) :
  gc26_unified_core_step(
    fabi_gc_u64(frame, 4),
    fabi_gc_u64(frame, 6),
    fabi_gc_u64(frame, 8),
    fabi_gc_u64(frame, 10),
    fabi_gc_u64(frame, 12),
    fabi_gc_u64(frame, 14),
    fabi_gc_u64(frame, 16),
    fabi_gc_u64(frame, 18),
    fabi_gc_u64(frame, 20),
    fabi_gc_u64(frame, 22),
    fabi_gc_u64(frame, 24),
    fabi_gc_u64(frame, 26),
    fabi_gc_u64(frame, 28),
    fabi_gc_u64(frame, 30),
    fabi_gc_u64(frame, 32),
    fabi_gc_u64(frame, 34)
  );
// === end examples/zero-copy-frame-abi/greenchat_frame_wrapper.gs ===

// === begin examples/zero-copy-frame-abi/ledger_frame_wrapper.gs ===
// Zero-Copy Frame/Slice ABI v1 wrapper for apps/pure-gs/ledger/main.gs (15q)
// Header: [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=payload_len(30)
// Payload: 15 logical 64-bit fields encoded as 30 i32 (lo, hi) pairs in slots [4..33]

fn fabi_ld_magic() -> int = 1196639793;

fn fabi_ld_validate(frame:ints) -> int =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let plen = ints_get(frame, 3, 0) in
  magic != fabi_ld_magic() ? 1 :
  (ver != 1 ? 2 :
  (plen < 30 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

fn fabi_ld_u64(frame:ints, idx:int) -> int =
  let lo = ints_get(frame, idx, 0) in
  let hi = ints_get(frame, idx + 1, 0) in
  let lo_u = lo < 0 ? lo + 4294967296 : lo in
  hi * 4294967296 + lo_u;

fn ledger_frame_decide_scalar(frame:ints) -> int =
  let status = fabi_ld_validate(frame) in
  status != 0 ? (0 - status) :
  verify_ledger_record_v74(
    fabi_ld_u64(frame, 4),
    fabi_ld_u64(frame, 6),
    fabi_ld_u64(frame, 8),
    fabi_ld_u64(frame, 10),
    fabi_ld_u64(frame, 12),
    fabi_ld_u64(frame, 14),
    fabi_ld_u64(frame, 16),
    fabi_ld_u64(frame, 18),
    fabi_ld_u64(frame, 20),
    fabi_ld_u64(frame, 22),
    fabi_ld_u64(frame, 24),
    fabi_ld_u64(frame, 26),
    fabi_ld_u64(frame, 28),
    fabi_ld_u64(frame, 30),
    fabi_ld_u64(frame, 32)
  );
// === end examples/zero-copy-frame-abi/ledger_frame_wrapper.gs ===

// === begin examples/zero-copy-frame-abi/myvpn_frame_parity.gs ===
// MyVPN decision logic on Zero-Copy Frame/Slice ABI v1 (--regions 1, --scalars 0)
// Replaces packed scalar ABI with 16 unpacked logical payload slots [4..19]
// Header: [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=payload_len(16)

fn fabi_magic() -> int = 1196639793;

fn fabi_validate_myvpn(frame:ints) -> int =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let plen = ints_get(frame, 3, 0) in
  magic != fabi_magic() ? 1 :
  (ver != 1 ? 2 :
  (plen < 14 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

fn mvpn_v326_pick(
rtt_a:int,
load_a:int,
rtt_b:int,
load_b:int,
quota_a:int,
quota_b:int,
relay_mask:int,
drain_a:int,
drain_b:int,
cb_a_open:int,
cb_b_open:int,
flap_count:int
) -> int =
let a_ok = (relay_mask == 1 || relay_mask == 3) && quota_a < 100 && cb_a_open == 0 ? 1 : 0 in
let b_ok = relay_mask >= 2 && quota_b < 100 && cb_b_open == 0 ? 1 : 0 in
let sa = rtt_a + load_a + (quota_a >= 85 ? 25 : 0) in
let sb = rtt_b + load_b + (quota_b >= 85 ? 25 : 0) in
let hm = flap_count >= 2 ? 20 : 0 in
a_ok == 0 && b_ok == 0 ? 0 :
(a_ok == 1 && b_ok == 0 ? 1 :
(a_ok == 0 && b_ok == 1 ? 2 :
(drain_a == 1 && drain_b == 0 ? 2 :
(drain_b == 1 && drain_a == 0 ? 1 :
(sb + hm < sa ? 2 :
(sa < sb || load_a <= load_b ? 1 : 2))))));

fn mvpn_v326_transport(pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int) -> int =
let rtt = pick == 2 ? rtt_b : rtt_a in
quic_ok == 1 && loss_pct <= 5 && rtt <= 200 ? 2 :
(quic_ok == 0 || loss_pct >= 15 ? 3 : 1);

// Scalar-result parity entry (ordinal 4): returns pick*10+mode or negative error code
fn myvpn_frame_decide_scalar(frame:ints) -> int =
  let status = fabi_validate_myvpn(frame) in
  status != 0 ? (0 - status) :
  let rtt_a = ints_get(frame, 4, 0) in
  let load_a = ints_get(frame, 5, 0) in
  let rtt_b = ints_get(frame, 6, 0) in
  let load_b = ints_get(frame, 7, 0) in
  let quota_a = ints_get(frame, 8, 0) in
  let quota_b = ints_get(frame, 9, 0) in
  let relay_mask = ints_get(frame, 10, 0) in
  let drain_a = ints_get(frame, 11, 0) in
  let drain_b = ints_get(frame, 12, 0) in
  let cb_a_open = ints_get(frame, 13, 0) in
  let cb_b_open = ints_get(frame, 14, 0) in
  let flap_count = ints_get(frame, 15, 0) in
  let quic_ok = ints_get(frame, 16, 0) in
  let loss_pct = ints_get(frame, 17, 0) in
  let pick = mvpn_v326_pick(rtt_a, load_a, rtt_b, load_b, quota_a, quota_b, relay_mask, drain_a, drain_b, cb_a_open, cb_b_open, flap_count) in
  let mode = mvpn_v326_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) in
  pick * 10 + mode;

// Region-result entry (ordinal 5 / last): writes response frame in-place
fn myvpn_frame_decide(frame:ints) -> ints =
  let status = fabi_validate_myvpn(frame) in
  let rtt_a = ints_get(frame, 4, 0) in
  let load_a = ints_get(frame, 5, 0) in
  let rtt_b = ints_get(frame, 6, 0) in
  let load_b = ints_get(frame, 7, 0) in
  let quota_a = ints_get(frame, 8, 0) in
  let quota_b = ints_get(frame, 9, 0) in
  let relay_mask = ints_get(frame, 10, 0) in
  let drain_a = ints_get(frame, 11, 0) in
  let drain_b = ints_get(frame, 12, 0) in
  let cb_a_open = ints_get(frame, 13, 0) in
  let cb_b_open = ints_get(frame, 14, 0) in
  let flap_count = ints_get(frame, 15, 0) in
  let quic_ok = ints_get(frame, 16, 0) in
  let loss_pct = ints_get(frame, 17, 0) in
  let pick = status == 0 ? mvpn_v326_pick(rtt_a, load_a, rtt_b, load_b, quota_a, quota_b, relay_mask, drain_a, drain_b, cb_a_open, cb_b_open, flap_count) : 0 in
  let mode = status == 0 ? mvpn_v326_transport(pick, rtt_a, rtt_b, quic_ok, loss_pct) : 0 in
  let f1 = ints_set(frame, 0, fabi_magic()) in
  let f2 = ints_set(f1, 1, status) in
  let f3 = ints_set(f2, 2, status == 0 ? 2 : 0) in
  let f4 = ints_set(f3, 3, status * 100 + pick * 10 + mode) in
  let f5 = ints_set(f4, 4, pick) in
  ints_set(f5, 5, mode);
// === end examples/zero-copy-frame-abi/myvpn_frame_parity.gs ===

// === begin examples/zero-copy-frame-abi/office_managers_frame_wrapper.gs ===
// Zero-Copy Frame/Slice ABI v1 wrapper for apps/pure-gs/office-managers-os/main.gs (8q)
// Header: [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=payload_len(16)
// Payload: 8 logical 64-bit fields encoded as 16 i32 (lo, hi) pairs in slots [4..19]

fn fabi_om_magic() -> int = 1196639793;

fn fabi_om_validate(frame:ints) -> int =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let plen = ints_get(frame, 3, 0) in
  magic != fabi_om_magic() ? 1 :
  (ver != 1 ? 2 :
  (plen < 16 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

fn fabi_om_u64(frame:ints, idx:int) -> int =
  let lo = ints_get(frame, idx, 0) in
  let hi = ints_get(frame, idx + 1, 0) in
  let lo_u = lo < 0 ? lo + 4294967296 : lo in
  hi * 4294967296 + lo_u;

fn office_managers_frame_decide_scalar(frame:ints) -> int =
  let status = fabi_om_validate(frame) in
  status != 0 ? (0 - status) :
  om_gs_governance_v113(
    fabi_om_u64(frame, 4),
    fabi_om_u64(frame, 6),
    fabi_om_u64(frame, 8),
    fabi_om_u64(frame, 10),
    fabi_om_u64(frame, 12),
    fabi_om_u64(frame, 14),
    fabi_om_u64(frame, 16),
    fabi_om_u64(frame, 18)
  );
// === end examples/zero-copy-frame-abi/office_managers_frame_wrapper.gs ===

// === begin examples/zero-copy-frame-abi/slteshka_frame_wrapper.gs ===
// Zero-Copy Frame/Slice ABI v1 wrapper for apps/pure-gs/slteshka/main.gs (15q)
// Header: [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=payload_len(30)
// Payload: 15 logical 64-bit fields encoded as 30 i32 (lo, hi) pairs in slots [4..33]

fn fabi_sl_magic() -> int = 1196639793;

fn fabi_sl_validate(frame:ints) -> int =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let plen = ints_get(frame, 3, 0) in
  magic != fabi_sl_magic() ? 1 :
  (ver != 1 ? 2 :
  (plen < 30 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

fn fabi_sl_u64(frame:ints, idx:int) -> int =
  let lo = ints_get(frame, idx, 0) in
  let hi = ints_get(frame, idx + 1, 0) in
  let lo_u = lo < 0 ? lo + 4294967296 : lo in
  hi * 4294967296 + lo_u;

fn slteshka_frame_decide_scalar(frame:ints) -> int =
  let status = fabi_sl_validate(frame) in
  status != 0 ? (0 - status) :
  slteshka_security_engine_v102(
    fabi_sl_u64(frame, 4),
    fabi_sl_u64(frame, 6),
    fabi_sl_u64(frame, 8),
    fabi_sl_u64(frame, 10),
    fabi_sl_u64(frame, 12),
    fabi_sl_u64(frame, 14),
    fabi_sl_u64(frame, 16),
    fabi_sl_u64(frame, 18),
    fabi_sl_u64(frame, 20),
    fabi_sl_u64(frame, 22),
    fabi_sl_u64(frame, 24),
    fabi_sl_u64(frame, 26),
    fabi_sl_u64(frame, 28),
    fabi_sl_u64(frame, 30),
    fabi_sl_u64(frame, 32)
  );
// === end examples/zero-copy-frame-abi/slteshka_frame_wrapper.gs ===

// === begin examples/zero-copy-frame-abi/tender_frame_wrapper.gs ===
// Zero-Copy Frame/Slice ABI v1 wrapper for apps/pure-gs/tender/main.gs (6q)
// Header: [0]=magic(1196639793/"GSF1"), [1]=version(1), [2]=opcode(1), [3]=payload_len(12)
// Payload: 6 logical 64-bit fields encoded as 12 i32 (lo, hi) pairs in slots [4..15]

fn fabi_td_magic() -> int = 1196639793;

fn fabi_td_validate(frame:ints) -> int =
  let magic = ints_get(frame, 0, 0) in
  let ver = ints_get(frame, 1, 0) in
  let op = ints_get(frame, 2, 0) in
  let plen = ints_get(frame, 3, 0) in
  magic != fabi_td_magic() ? 1 :
  (ver != 1 ? 2 :
  (plen < 12 || plen > 60 ? 3 :
  (op != 1 ? 4 : 0)));

fn fabi_td_u64(frame:ints, idx:int) -> int =
  let lo = ints_get(frame, idx, 0) in
  let hi = ints_get(frame, idx + 1, 0) in
  let lo_u = lo < 0 ? lo + 4294967296 : lo in
  hi * 4294967296 + lo_u;

fn tender_frame_decide_scalar(frame:ints) -> int =
  let status = fabi_td_validate(frame) in
  status != 0 ? (0 - status) :
  ts_engine_v28(
    fabi_td_u64(frame, 4),
    fabi_td_u64(frame, 6),
    fabi_td_u64(frame, 8),
    fabi_td_u64(frame, 10),
    fabi_td_u64(frame, 12),
    fabi_td_u64(frame, 14)
  );
// === end examples/zero-copy-frame-abi/tender_frame_wrapper.gs ===

