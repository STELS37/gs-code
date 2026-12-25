// Zero-MD Mirror of apps/pure-gs/myvpn/main.gs (read-only reference)
// Covers: mvpn_v326_transport, mvpn_v326_mid, mvpn_v326_hi3
// Eliminates magic integers & 60 decimal bitmasks via named inline helpers.
// Scalar ABI (8 int64 inputs, 1 int64 result):
//   mode_sel (0=transport, 1=mid_hi_bit, 2=hi3_cf_or_gf, 3=selftest_all),
//   a1, a2, a3, a4, a5, a6, a7
// Note: pure-GS S1 compiles inline ternary/arithmetic directly to zero-libc ELF64.

fn zmd_transport_relay() -> int = 1;
fn zmd_transport_quic() -> int = 2;
fn zmd_transport_bypass() -> int = 3;

fn zmd_pick_secondary() -> int = 2;
fn zmd_quic_max_loss() -> int = 5;
fn zmd_quic_max_rtt() -> int = 200;
fn zmd_bypass_min_loss() -> int = 15;

fn zmd_dc(pick:int, dpd_s:int) -> int
  = pick * 1000 + (dpd_s > 0 ? dpd_s : 10) * 10;

fn zmd_dg(pick:int, dpd_s:int, mode:int) -> int
  = pick * 1000 + (dpd_s > 0 ? dpd_s : 5) * 10 + mode;

fn zmd_dm(pick:int, cd_s:int) -> int
  = pick * 1000 + cd_s * 10 + 1;

// Exact Zero-MD mirror of mvpn_v326_transport
fn zmd_mvpn_v326_transport(pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int) -> int
  = let rtt = pick == zmd_pick_secondary() ? rtt_b : rtt_a in
    (quic_ok == 1 && loss_pct <= zmd_quic_max_loss() && rtt <= zmd_quic_max_rtt()) ? zmd_transport_quic() :
    ((quic_ok == 0 || loss_pct >= zmd_bypass_min_loss()) ? zmd_transport_bypass() : zmd_transport_relay());

// Exact Zero-MD mirror of mvpn_v326_mid top guard/control priority ladder (named masks)
fn zmd_mvpn_v326_mid_flag(cf:int, gf:int, pick:int, dpd_s:int, cd_s:int, mode:int) -> int
  = let dc = zmd_dc(pick, dpd_s) in
    let dg = zmd_dg(pick, dpd_s, mode) in
    let dm = zmd_dm(pick, cd_s) in
    let cf_top = 524288 in
    let gf_top = 262144 in
    let cf_b18 = 262144 in
    let gf_b17 = 131072 in
    let cf_b17 = 131072 in
    let gf_b16 = 65536 in
    let cf_b16 = 65536 in
    let gf_b15 = 32768 in
    ((cf & cf_top) != 0) ? (350000 + dc) :
    (((gf & gf_top) != 0) ? (360000 + dm) :
    (((cf & cf_b18) != 0) ? (330000 + dc) :
    (((gf & gf_b17) != 0) ? (340000 + dg) :
    (((cf & cf_b17) != 0) ? (310000 + dc) :
    (((gf & gf_b16) != 0) ? (320000 + dc) :
    (((cf & cf_b16) != 0) ? (290000 + dc) :
    (((gf & gf_b15) != 0) ? (300000 + dg) : 0)))))));

// Exact Zero-MD closed-form mirror of mvpn_v326_hi3 (bit 32..62 via priority index)
fn zmd_hi3_cf_action(bit_k:int, pick:int, dpd_s:int) -> int
  = (bit_k < 33 || bit_k > 62) ? 0 : (630000 + (bit_k - 33) * 20000 + zmd_dc(pick, dpd_s));

fn zmd_hi3_gf_action(bit_k:int, pick:int, dpd_s:int, mode:int) -> int
  = (bit_k < 32 || bit_k > 61) ? 0 : (640000 + (bit_k - 32) * 20000 + zmd_dg(pick, dpd_s, mode));

// Highest-priority hi3 dispatch: cf[k+1] beats gf[k] beats cf[k]
fn zmd_mvpn_v326_hi3_bit(cf_bit:int, gf_bit:int, pick:int, dpd_s:int, mode:int) -> int
  = (cf_bit > gf_bit && cf_bit >= 33 && cf_bit <= 62) ? zmd_hi3_cf_action(cf_bit, pick, dpd_s) :
    ((gf_bit >= 32 && gf_bit <= 61) ? zmd_hi3_gf_action(gf_bit, pick, dpd_s, mode) :
    ((cf_bit >= 33 && cf_bit <= 62) ? zmd_hi3_cf_action(cf_bit, pick, dpd_s) : 0));

// Law: ru_dpi_bypass_mandatory (when loss >= 15 or quic_ok == 0, transport must be Bypass=3)
fn zmd_law_bypass_ok(quic_ok:int, loss_pct:int, transport:int) -> int
  = ((quic_ok == 0 || loss_pct >= zmd_bypass_min_loss()) && transport != zmd_transport_bypass()) ? 1 : 0;

fn zmd_myvpn_mirror_eval(
  mode_sel:int,
  a1:int,
  a2:int,
  a3:int,
  a4:int,
  a5:int,
  a6:int,
  a7:int
) -> int
  = (mode_sel == 0) ? zmd_mvpn_v326_transport(a1, a2, a3, a4, a5) :
    ((mode_sel == 1) ? zmd_mvpn_v326_mid_flag(a1, a2, a3, a4, a5, a6) :
    ((mode_sel == 2) ? zmd_mvpn_v326_hi3_bit(a1, a2, a3, a4, a5) :
    ((mode_sel == 3) ?
      let t_bad = zmd_mvpn_v326_transport(1, 50, 80, 1, 20) in
      zmd_law_bypass_ok(1, 20, t_bad) :
    (a7 < 0 ? 99 : 0))));
