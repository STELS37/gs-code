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
