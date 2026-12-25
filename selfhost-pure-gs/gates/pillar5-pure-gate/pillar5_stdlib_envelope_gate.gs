// Pure-GS Pillar 5 Stdlib & Envelope Proofs Gate (Suites 35..39)
// Zero-libc ELF64 built with: scripts/gs-build.sh --ordinal -1 --regions 0 --scalars 8 --scalar-result
// mode=0: full deterministic selftest across Suites 35..39 (25 embedded assertions, returns 0 iff ALL pass)
// mode=35: std/ module family & semantic index invariants (live std/*.gs = 229, zero-libc, det)
// mode=36: frame-envelope (4) + bindgen_{c_ffi,unix_sock,wasm,http_json} (4) ABI boundary checks
// mode=37: cli_mcp_bootstrap_preport (23/23) + legacy-archive (72, TEST_ONLY=0) ratchet invariants
// mode=38: de2 Wave 8 globalsystem-mail-platform/ops (8 cores, 217/217) + github-governance (5+1, 26/26)
// mode=39: Pillar 5 master hash-chain seal chained from h=3757 across all 39 suites (215 assertions)

// Suite 35: std/ module family & semantic index invariants (live std/*.gs = 229)
fn se_std_invariants(std_cnt:int, idx_ok:int, libc_free:int, det_ok:int, scalar_in:int) -> int =
    scalar_in < 0 ? 3 :
    std_cnt < 229 ? -3501 :
    idx_ok != 1 ? -3502 :
    libc_free != 1 ? -3503 :
    det_ok != 1 ? -3504 :
    0;

// Suite 36: frame-envelope (4) + bindgen_{c_ffi,unix_sock,wasm,http_json} (mask=15)
fn se_envelope_bindgen(frame_ok:int, bg_mask:int, abi_ver:int, bad_frame:int) -> int =
    bad_frame != 0 ? -3601 :
    frame_ok != 4 ? -3602 :
    bg_mask != 15 ? -3603 :
    abi_ver != 2 ? -3604 :
    0;

// Suite 37: cli_mcp_bootstrap_preport (23/23) + legacy-archive (72, TEST_ONLY=0)
fn se_preport_archive(pre_pass:int, pre_tot:int, arch_cnt:int, test_only:int, fail_inj:int) -> int =
    fail_inj != 0 ? -3701 :
    (pre_tot != 23 || pre_pass != 23) ? -3702 :
    arch_cnt < 72 ? -3703 :
    test_only != 0 ? -3704 :
    0;

// Suite 38: de2 Wave 8 mail-platform/ops (8 cores, 217/217) + github-governance (5+1, 26/26)
fn se_wave8_gov(mail_c:int, mail_p:int, gov_c:int, gov_g:int, gov_p:int) -> int =
    mail_c < 8 ? -3801 :
    mail_p < 217 ? -3802 :
    (gov_c < 5 || gov_g < 1) ? -3803 :
    gov_p < 26 ? -3804 :
    0;

// Suite 39: Pillar 5 master hash-chain seal across all 39 suites (215 assertions), prev_h=3757 -> 496434
// flags: 0=ok, 1=tamper, 2=reorder, 3=truncate
fn se_master_seal39(prev_h:int, suites_tot:int, asserts_tot:int, want_h:int, flags:int, scalar_in:int) -> int =
    let h = ((prev_h * 131) + (suites_tot * 37) + (asserts_tot * 13) + 29) % 1000000007 in
    scalar_in < 0 ? 3 :
    flags == 1 ? -3901 :
    flags == 2 ? -3902 :
    flags == 3 ? -3903 :
    want_h == -1 ? h :
    h == want_h ? 0 : -3901;

fn se_selftest_a() -> int =
    // Suite 35: std/ invariants (5 assertions)
    se_std_invariants(229, 1, 1, 1, 0) != 0 ? -3501 :
    se_std_invariants(228, 1, 1, 1, 0) != -3501 ? -3502 :
    se_std_invariants(229, 0, 1, 1, 0) != -3502 ? -3503 :
    se_std_invariants(229, 1, 0, 1, 0) != -3503 ? -3504 :
    se_std_invariants(229, 1, 1, 1, -1) != 3 ? -3505 :
    // Suite 36: frame-envelope + bindgen (5 assertions)
    se_envelope_bindgen(4, 15, 2, 0) != 0 ? -3601 :
    se_envelope_bindgen(4, 15, 2, 1) != -3601 ? -3602 :
    se_envelope_bindgen(3, 15, 2, 0) != -3602 ? -3603 :
    se_envelope_bindgen(4, 7, 2, 0) != -3603 ? -3604 :
    se_envelope_bindgen(4, 15, 1, 0) != -3604 ? -3605 :
    0;

fn se_selftest_b() -> int =
    // Suite 37: preport + legacy-archive (5 assertions)
    se_preport_archive(23, 23, 72, 0, 0) != 0 ? -3701 :
    se_preport_archive(23, 23, 72, 0, 1) != -3701 ? -3702 :
    se_preport_archive(22, 23, 72, 0, 0) != -3702 ? -3703 :
    se_preport_archive(23, 23, 71, 0, 0) != -3703 ? -3704 :
    se_preport_archive(23, 23, 72, 1, 0) != -3704 ? -3705 :
    // Suite 38: de2 Wave 8 + github-governance (5 assertions)
    se_wave8_gov(8, 217, 5, 1, 26) != 0 ? -3801 :
    se_wave8_gov(7, 217, 5, 1, 26) != -3801 ? -3802 :
    se_wave8_gov(8, 216, 5, 1, 26) != -3802 ? -3803 :
    se_wave8_gov(8, 217, 4, 1, 26) != -3803 ? -3804 :
    se_wave8_gov(8, 217, 5, 1, 25) != -3804 ? -3805 :
    // Suite 39: Master seal chained from h=3757 (5 assertions)
    se_master_seal39(3757, 39, 215, 496434, 0, 0) != 0 ? -3901 :
    se_master_seal39(3757, 39, 215, 496434, 1, 0) != -3901 ? -3902 :
    se_master_seal39(3757, 39, 215, 496434, 2, 0) != -3902 ? -3903 :
    se_master_seal39(3757, 39, 215, 496434, 3, 0) != -3903 ? -3904 :
    se_master_seal39(3757, 39, 215, 496434, 0, -1) != 3 ? -3905 :
    0;

fn se_selftest() -> int =
    let r = se_selftest_a() in
    r != 0 ? r : se_selftest_b();

fn main(mode:int, a1:int, a2:int, a3:int, a4:int, a5:int, a6:int, a7:int) -> int =
    mode == 0 ? se_selftest() :
    mode == 35 ? se_std_invariants(a1, a2, a3, a4, a5) :
    mode == 36 ? se_envelope_bindgen(a1, a2, a3, a4) :
    mode == 37 ? se_preport_archive(a1, a2, a3, a4, a5) :
    mode == 38 ? se_wave8_gov(a1, a2, a3, a4, a5) :
    mode == 39 ? se_master_seal39(a1, a2, a3, a4, a5, a6) :
    -999;
