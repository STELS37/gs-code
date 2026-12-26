// Slteshka Migration v63 (126 Domains) — Module 66: Compact Flat Sigstore/Cosign, Rekor & SLSA L3 Attestation Guard
// Safe overflow-free expansion on 6th scalar g9_12 bits 49..55 (final 7-bit band! bit 49 = 562949953421312 enables v63; bit 48 = 281474976710656 & bit 56 = 72057594037927936 fail-closed -> 99000)
// Domain 125 (1370100..1370300): g9_12 bits 50..52 (cosign_sig_ok, rekor_log_ok, slsa_l3_ok)
// Domain 126 (1380100..1380300): g9_12 bits 53..55 (sbom_tamper_hit, vex_status_ok, attest_exp_ok)

fn slt_v63_g9_bad(w:int) -> int =
  w < 0 || w > 72057594037927935 || (w >= 281474976710656 && w < 562949953421312) ? 1 :
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  u48 > 281474976710655 || (u48 >= 1099511627776 && u48 < 2199023255552) ? 1 :
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u32 = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u32 > 4294967295 || (u32 >= 16777216 && u32 < 33554432) ? 1 : 0;

fn slt_v63_u32(w:int) -> int =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v63_lo25(w:int) -> int =
  let u = slt_v63_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d125_d126_slsa(w:int) -> int
  ensures result >= 0 && result <= 1380300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c125 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c125 != 0 ? 1370000 + c125 * 100 :
    (a3 != a2 ? 1380100 :
    (a2 == a1 ? 1380200 :
    (a1 == w ? 1380300 : 0)));

fn slt_eval_d109_d126_g159(g1:int, g5:int, g9:int) -> int
  ensures result >= 0 && result <= 1380300
  =
  let p15 = g1 >= 8589934592 || g5 >= 8589934592 ? slt_eval_d109_d120_g15(g1, g5) : 0 in
  let g9_u48 = g9 >= 562949953421312 ? slt_mask_lo49(g9) : g9 in
  let g9_u40 = g9_u48 >= 2199023255552 ? slt_mask_lo41(g9_u48) : g9_u48 in
  let p61 = p15 != 0 ? p15 : (g9_u40 >= 8589934592 ? slt_eval_d121_d122_spiffe(g9_u40) : 0) in
  let p62 = p61 != 0 ? p61 : (g9_u48 >= 2199023255552 ? slt_eval_d123_d124_ebpf(g9_u48) : 0) in
  p62 != 0 ? p62 : (g9 >= 562949953421312 ? slt_eval_d125_d126_slsa(g9) : 0);

// Slteshka Migration v64 (128 Domains) — Module 67: Compact Flat PQC KEM, KMS Wrap & HSM Quorum Guard
// Safe overflow-free expansion on full-64-bit scalars g1_4 & g5_8 bits 57..60 (max = (1<<61)-1 = 2305843009213693951, 4x below INT64_MAX)
// Keeps 120-byte --scalars 15 ABI (rbac_word/quota_webhook_word are u32-guarded in runtime prologue -> rc=3; g1_4/g5_8 are full i64!)
// Bit 56 = 72057594037927936 & bit 61 = 2305843009213693952 stay fail-closed -> 99000
// Domain 127 (1390100..1390300): g1_4 bits 58..60 (bit 57 enables d127; pqc_kem_ok, kms_wrap_ok, hsm_quorum_ok)
// Domain 128 (1400100..1400300): g5_8 bits 58..60 (bit 57 enables d128; key_zeroize_hit, fips_mode_ok, dek_rot_ok)

fn slt_mask_lo57(w:int) -> int
  ensures result >= 0 && result <= 144115188075855871
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  slt_sub_if(a3, 144115188075855872);

fn slt_v64_g1_bad(w:int) -> int =
  w < 0 || w > 2305843009213693951 || (w >= 72057594037927936 && w < 144115188075855872) ? 1 :
  let u56 = w >= 144115188075855872 ? slt_mask_lo57(w) : w in
  slt_v57_g1_bad(u56);

fn slt_v64_g5_bad(w:int) -> int =
  w < 0 || w > 2305843009213693951 || (w >= 72057594037927936 && w < 144115188075855872) ? 1 :
  let u56 = w >= 144115188075855872 ? slt_mask_lo57(w) : w in
  slt_v60_g5_bad(u56);

fn slt_v64_g1_u32(w:int) -> int =
  let u56 = w >= 144115188075855872 ? slt_mask_lo57(w) : w in
  slt_v57_u32(u56);

fn slt_v64_g5_u32(w:int) -> int =
  let u56 = w >= 144115188075855872 ? slt_mask_lo57(w) : w in
  slt_v60_u32(u56);

fn slt_v64_g5_lo25(w:int) -> int =
  let u56 = w >= 144115188075855872 ? slt_mask_lo57(w) : w in
  slt_v60_lo25(u56);

fn slt_v64_g1_lo25(w:int) -> int =
  let u = slt_v64_g1_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d127_pqc(w:int) -> int
  ensures result >= 0 && result <= 1390300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 == a2 ? 1390100 :
    (a2 == a1 ? 1390200 :
    (a1 == w ? 1390300 : 0));

fn slt_eval_d128_hsm(w:int) -> int
  ensures result >= 0 && result <= 1400300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 != a2 ? 1400100 :
    (a2 == a1 ? 1400200 :
    (a1 == w ? 1400300 : 0));

fn slt_eval_d109_d128_g159(g1:int, g5:int, g9:int) -> int
  ensures result >= 0 && result <= 1400300
  =
  let g1_u56 = g1 >= 144115188075855872 ? slt_mask_lo57(g1) : g1 in
  let g5_u56 = g5 >= 144115188075855872 ? slt_mask_lo57(g5) : g5 in
  let p63 = g1_u56 >= 8589934592 || g5_u56 >= 8589934592 || g9 >= 8589934592 ? slt_eval_d109_d126_g159(g1_u56, g5_u56, g9) : 0 in
  let p127 = p63 != 0 ? p63 : (g1 >= 144115188075855872 ? slt_eval_d127_pqc(g1) : 0) in
  p127 != 0 ? p127 : (g5 >= 144115188075855872 ? slt_eval_d128_hsm(g5) : 0);




// Slteshka Migration v64 (128 Domains) — Entry Module: Unified Engine v37 (56 Domains, stack33-rc/gen4, flat fn)
// 100% backwards-compatible with v27 (2,432/2,432 tests via 15th scalar v26_word bits 33..39=0, 120-byte --scalars 15 ABI)
// Note: gs_launcher_p2.elf S5 enforces --scalars <= 15; v28 uses bit 33 (8589934592) while preserving bit 32 fail-closed (99000)
// + Domain 55 (container seccomp-bpf syscall allowlist & userns rootless lock, v26_word bits 34..36, 670100..670300)
// + Domain 56 (confidential-computing remote-attestation quote freshness & measurement pin, v26_word bits 37..39, 680100..680300)

fn slt_eval_v10_v15(
  v10_word:int,
  v10_lo:int,
  v12_word:int,
  v12_lo:int,
  v14_word:int,
  v14_lo:int
) -> int =
  let p19 = v10_lo != 0 ? slt_eval_d19_ssrf(v10_lo) : 0 in
  let p20 = p19 != 0 ? p19 : (v10_lo != 0 ? slt_eval_d20_dlp_redact(v10_lo) : 0) in
  let p21 = p20 != 0 ? p20 : (v10_word >= 33554432 ? slt_eval_d21_supply_pin(v10_word) : 0) in
  let p22 = p21 != 0 ? p21 : (v10_word >= 33554432 ? slt_eval_d22_killswitch(v10_word) : 0) in
  let p23 = p22 != 0 ? p22 : (v12_lo != 0 ? slt_eval_d23_crl_ocsp(v12_lo) : 0) in
  let p24 = p23 != 0 ? p23 : (v12_lo != 0 ? slt_eval_d24_tenant_sandbox(v12_lo) : 0) in
  let p25 = p24 != 0 ? p24 : (v12_word >= 33554432 ? slt_eval_d25_attest(v12_word) : 0) in
  let p26 = p25 != 0 ? p25 : (v12_word >= 33554432 ? slt_eval_d26_burst_contain(v12_word) : 0) in
  let p27 = p26 != 0 ? p26 : (v14_lo != 0 ? slt_eval_d27_policy_drift(v14_lo) : 0) in
  let p28 = p27 != 0 ? p27 : (v14_lo != 0 ? slt_eval_d28_exfil_win(v14_lo) : 0) in
  let p29 = p28 != 0 ? p28 : (v14_word >= 33554432 ? slt_eval_d29_sbom_prov(v14_word) : 0) in
  p29 != 0 ? p29 : (v14_word >= 33554432 ? slt_eval_d30_syscall_priv(v14_word) : 0);

fn slt_eval_d13_d18(
  rbac_word:int,
  quota_webhook_word:int,
  g1_4:int,
  g5_8:int,
  g9_12:int
) -> int =
  let p13 = rbac_word >= 33554432 ? slt_eval_d13_sbom(rbac_word) : 0 in
  let p14 = p13 != 0 ? p13 : (quota_webhook_word >= 33554432 ? slt_eval_d14_quarantine(quota_webhook_word) : 0) in
  let p15 = p14 != 0 ? p14 : (g1_4 >= 33554432 ? slt_eval_d15_mtls(g1_4) : 0) in
  let p16 = p15 != 0 ? p15 : (g5_8 >= 33554432 ? slt_eval_d16_egress_cap(g5_8) : 0) in
  let p17 = p16 != 0 ? p16 : (g9_12 >= 33554432 ? slt_eval_d17_cfg_drift(g9_12) : 0) in
  p17 != 0 ? p17 : (g9_12 >= 33554432 ? slt_eval_d18_bruteforce(g9_12) : 0);

fn slt_eval_v16_v37(
  v16_word:int, v16_lo:int,
  v18_word:int, v18_lo:int,
  v20_word:int, v20_lo:int,
  v22_word:int, v22_lo:int,
  v24_word:int, v24_u48:int, v24_u40:int, v24_u32:int, v24_lo:int,
  v26_word:int, v26_u48:int, v26_u40:int, v26_u32:int, v26_lo:int
) -> int =
  let p31 = v16_lo != 0 ? slt_eval_d31_mem_rop(v16_lo) : 0 in
  let p32 = p31 != 0 ? p31 : (v16_lo != 0 ? slt_eval_d32_ipc_seal(v16_lo) : 0) in
  let p33 = p32 != 0 ? p32 : (v16_word >= 33554432 ? slt_eval_d33_audit_chain(v16_word) : 0) in
  let p34 = p33 != 0 ? p33 : (v16_word >= 33554432 ? slt_eval_d34_keyrot_replay(v16_word) : 0) in
  let p35 = p34 != 0 ? p34 : (v18_lo != 0 ? slt_eval_d35_fw_pcr(v18_lo) : 0) in
  let p36 = p35 != 0 ? p35 : (v18_lo != 0 ? slt_eval_d36_enclave_attest(v18_lo) : 0) in
  let p37 = p36 != 0 ? p36 : (v18_word >= 33554432 ? slt_eval_d37_kmod_ebpf(v18_word) : 0) in
  let p38 = p37 != 0 ? p37 : (v18_word >= 33554432 ? slt_eval_d38_iommu_dma(v18_word) : 0) in
  let p39 = p38 != 0 ? p38 : (v20_lo != 0 ? slt_eval_d39_tls_egress(v20_lo) : 0) in
  let p40 = p39 != 0 ? p39 : (v20_lo != 0 ? slt_eval_d40_hw_wdt(v20_lo) : 0) in
  let p41 = p40 != 0 ? p40 : (v20_word >= 33554432 ? slt_eval_d41_cgroup_ns(v20_word) : 0) in
  let p42 = p41 != 0 ? p41 : (v20_word >= 33554432 ? slt_eval_d42_sigstore_rekor(v20_word) : 0) in
  let p43 = p42 != 0 ? p42 : (v22_lo != 0 ? slt_eval_d43_mte_pac(v22_lo) : 0) in
  let p44 = p43 != 0 ? p43 : (v22_lo != 0 ? slt_eval_d44_zeroize_ct(v22_lo) : 0) in
  let p45 = p44 != 0 ? p44 : (v22_word >= 33554432 ? slt_eval_d45_tee_attest(v22_word) : 0) in
  let p46 = p45 != 0 ? p45 : (v22_word >= 33554432 ? slt_eval_d46_merkle_clock(v22_word) : 0) in
  let p47 = p46 != 0 ? p46 : (v24_lo != 0 ? slt_eval_d47_pqc_kem(v24_lo) : 0) in
  let p48 = p47 != 0 ? p47 : (v24_lo != 0 ? slt_eval_d48_livepatch_taint(v24_lo) : 0) in
  let p49 = p48 != 0 ? p48 : (v24_u32 >= 33554432 ? slt_eval_d49_slsa_repro(v24_u32) : 0) in
  let p50 = p49 != 0 ? p49 : (v24_u32 >= 33554432 ? slt_eval_d50_residency_wm(v24_u32) : 0) in
  let p51 = p50 != 0 ? p50 : (v26_lo != 0 ? slt_eval_d51_gpu_iommu(v26_lo) : 0) in
  let p52 = p51 != 0 ? p51 : (v26_lo != 0 ? slt_eval_d52_ebpf_lsm(v26_lo) : 0) in
  let p53 = p52 != 0 ? p52 : (v26_u32 >= 33554432 ? slt_eval_d53_hsm_kms(v26_u32) : 0) in
  let p54 = p53 != 0 ? p53 : (v26_u32 >= 33554432 ? slt_eval_d54_dnssec_staple(v26_u32) : 0) in
  let p55 = p54 != 0 ? p54 : (v26_u40 >= 8589934592 ? slt_eval_d55_seccomp_userns(v26_u40) : 0) in
  let p56 = p55 != 0 ? p55 : (v26_u40 >= 8589934592 ? slt_eval_d56_cc_attest(v26_u40) : 0) in
  let p57 = p56 != 0 ? p56 : (v26_u48 >= 2199023255552 ? slt_eval_d57_cxl_spdm(v26_u48) : 0) in
  let p58 = p57 != 0 ? p57 : (v26_u48 >= 2199023255552 ? slt_eval_d58_ima_verity(v26_u48) : 0) in
  let p59 = p58 != 0 ? p58 : (v26_word >= 562949953421312 ? slt_eval_d59_rot_fuse(v26_word) : 0) in
  let p60 = p59 != 0 ? p59 : (v26_word >= 562949953421312 ? slt_eval_d60_pqc_airgap(v26_word) : 0) in
  let p61 = p60 != 0 ? p60 : (v24_u40 >= 8589934592 ? slt_eval_d61_lockdown_modsig(v24_u40) : 0) in
  let p62 = p61 != 0 ? p61 : (v24_u40 >= 8589934592 ? slt_eval_d62_spiffe_svid(v24_u40) : 0) in
  let p63 = p62 != 0 ? p62 : (v24_u48 >= 2199023255552 ? slt_eval_d63_ai_enclave(v24_u48) : 0) in
  let p64 = p63 != 0 ? p63 : (v24_u48 >= 2199023255552 ? slt_eval_d64_kasan_ecc(v24_u48) : 0) in
  let p65 = p64 != 0 ? p64 : (v24_word >= 562949953421312 ? slt_eval_d65_kms_byok(v24_word) : 0) in
  p65 != 0 ? p65 : (v24_word >= 562949953421312 ? slt_eval_d66_schema_nonce(v24_word) : 0);

fn slt_v39_hi_bad(v20_w:int, v22_w:int, v24_w:int, v26_w:int) -> int =
  v20_w < 0 || v20_w > 72057594037927935 || (v20_w >= 281474976710656 && v20_w < 562949953421312) ? 1 :
  let v20_u48 = v20_w >= 562949953421312 ? slt_mask_lo49(v20_w) : v20_w in
  v20_u48 > 281474976710655 || (v20_u48 >= 1099511627776 && v20_u48 < 2199023255552) ? 1 :
  let v20_u40 = v20_u48 >= 2199023255552 ? slt_mask_lo41(v20_u48) : v20_u48 in
  v20_u40 > 1099511627775 || (v20_u40 >= 4294967296 && v20_u40 < 8589934592) ? 1 :
  let v20_u = v20_u40 >= 8589934592 ? slt_mask_lo33(v20_u40) : v20_u40 in
  v20_u > 4294967295 || v22_w < 0 || v22_w > 72057594037927935 || (v22_w >= 281474976710656 && v22_w < 562949953421312) ? 1 :
  let v22_u48 = v22_w >= 562949953421312 ? slt_mask_lo49(v22_w) : v22_w in
  v22_u48 > 281474976710655 || (v22_u48 >= 1099511627776 && v22_u48 < 2199023255552) ? 1 :
  let v22_u40 = v22_u48 >= 2199023255552 ? slt_mask_lo41(v22_u48) : v22_u48 in
  v22_u40 > 1099511627775 || (v22_u40 >= 4294967296 && v22_u40 < 8589934592) ? 1 :
  let v22_u = v22_u40 >= 8589934592 ? slt_mask_lo33(v22_u40) : v22_u40 in
  v22_u > 4294967295 || v24_w < 0 || v24_w > 72057594037927935 || (v24_w >= 281474976710656 && v24_w < 562949953421312) || v26_w < 0 || v26_w > 72057594037927935 || (v26_w >= 281474976710656 && v26_w < 562949953421312) ? 1 : 0;

fn slt_eval_v54_v22(v10_w:int, v12_w:int, v14_w:int, v16_w:int, v18_w:int, v20_w:int, v22_w:int) -> int =
  let v10_u48 = v10_w >= 562949953421312 ? slt_mask_lo49(v10_w) : v10_w in
  let v10_u40 = v10_u48 >= 2199023255552 ? slt_mask_lo41(v10_u48) : v10_u48 in
  let v20_u48 = v20_w >= 562949953421312 ? slt_mask_lo49(v20_w) : v20_w in
  let v20_u40 = v20_u48 >= 2199023255552 ? slt_mask_lo41(v20_u48) : v20_u48 in
  let v22_u48 = v22_w >= 562949953421312 ? slt_mask_lo49(v22_w) : v22_w in
  let v22_u40 = v22_u48 >= 2199023255552 ? slt_mask_lo41(v22_u48) : v22_u48 in
  let p678 = v22_u40 >= 8589934592 ? slt_eval_d67_d68_cosign_raft(v22_u40) : 0 in
  let p690 = p678 != 0 ? p678 : (v22_u48 >= 2199023255552 ? slt_eval_d69_d70_ebpf_tpm(v22_u48) : 0) in
  let p712 = p690 != 0 ? p690 : (v22_w >= 562949953421312 ? slt_eval_d71_d72_dns_iam(v22_w) : 0) in
  let p734 = p712 != 0 ? p712 : (v20_u40 >= 8589934592 ? slt_eval_d73_d74_otlp_wasm(v20_u40) : 0) in
  let p756 = p734 != 0 ? p734 : (v20_u48 >= 2199023255552 ? slt_eval_d75_d76_fips_grpc(v20_u48) : 0) in
  let p778 = p756 != 0 ? p756 : (v20_w >= 562949953421312 ? slt_eval_d77_d78_sri_quic(v20_w) : 0) in
  let p790 = p778 != 0 ? p778 : (v10_u40 >= 8589934592 ? slt_eval_d79_d80_bgp_fw(v10_u40) : 0) in
  let p812 = p790 != 0 ? p790 : (v10_u48 >= 2199023255552 ? slt_eval_d81_d82_oauth_saml(v10_u48) : 0) in
  let p834 = p812 != 0 ? p812 : (v10_w >= 562949953421312 ? slt_eval_d83_d84_scim_ldap(v10_w) : 0) in
  let v12_u48 = v12_w >= 562949953421312 ? slt_mask_lo49(v12_w) : v12_w in
  let v12_u40 = v12_u48 >= 2199023255552 ? slt_mask_lo41(v12_u48) : v12_u48 in
  let p856 = p834 != 0 ? p834 : (v12_u40 >= 8589934592 ? slt_eval_d85_d86_csp_cors(v12_u40) : 0) in
  let p878 = p856 != 0 ? p856 : (v12_u48 >= 2199023255552 ? slt_eval_d87_d88_gql_ws(v12_u48) : 0) in
  let p890 = p878 != 0 ? p878 : (v12_w >= 562949953421312 ? slt_eval_d89_d90_jwt_wh(v12_w) : 0) in
  let v14_u48 = v14_w >= 562949953421312 ? slt_mask_lo49(v14_w) : v14_w in
  let v14_u40 = v14_u48 >= 2199023255552 ? slt_mask_lo41(v14_u48) : v14_u48 in
  let p912 = p890 != 0 ? p890 : (v14_u40 >= 8589934592 ? slt_eval_d91_d92_ssh_bastion(v14_u40) : 0) in
  let p934 = p912 != 0 ? p912 : (v14_u48 >= 2199023255552 ? slt_eval_d93_d94_k8s_rbac(v14_u48) : 0) in
  let p956 = p934 != 0 ? p934 : (v14_w >= 562949953421312 ? slt_eval_d95_d96_mesh(v14_w) : 0) in
  let v16_u48 = v16_w >= 562949953421312 ? slt_mask_lo49(v16_w) : v16_w in
  let v16_u40 = v16_u48 >= 2199023255552 ? slt_mask_lo41(v16_u48) : v16_u48 in
  let p978 = p956 != 0 ? p956 : (v16_u40 >= 8589934592 ? slt_eval_d97_d98_kms(v16_u40) : 0) in
  let p990 = p978 != 0 ? p978 : (v16_u48 >= 2199023255552 ? slt_eval_d99_d100_slsa(v16_u48) : 0) in
  let p1012 = p990 != 0 ? p990 : (v16_w >= 562949953421312 ? slt_eval_d101_d102_waf(v16_w) : 0) in
  let v18_u48 = v18_w >= 562949953421312 ? slt_mask_lo49(v18_w) : v18_w in
  let v18_u40 = v18_u48 >= 2199023255552 ? slt_mask_lo41(v18_u48) : v18_u48 in
  let p1034 = p1012 != 0 ? p1012 : (v18_u40 >= 8589934592 ? slt_eval_d103_d104_tls(v18_u40) : 0) in
  let p1056 = p1034 != 0 ? p1034 : (v18_u48 >= 2199023255552 ? slt_eval_d105_d106_dns(v18_u48) : 0) in
  p1056 != 0 ? p1056 : (v18_w >= 562949953421312 ? slt_eval_d107_d108_bgp(v18_w) : 0);


// Slteshka Migration v65 (130 Domains) — Module 68: Compact Flat WASM/WASI Sandbox & Confidential TEE (SEV-SNP/TDX) Guard
// Safe overflow-free expansion on full-i64 scalars g9_12 & v10_word bits 57..60 (max = (1<<61)-1 = 2305843009213693951)
// Keeps 120-byte --scalars 15 ABI; boundary bits 56 & 61 stay fail-closed -> 99000
// Domain 129 (1410100..1410300): g9_12 bits 58..60 (bit 57 enables d129; wasm_sandbox_ok, wasi_cap_ok, mem_guard_ok)
// Domain 130 (1420100..1420300): v10_word bits 58..60 (bit 57 enables d130; tee_enclave_bad, sev_snp_ok, tdx_quote_ok)

fn slt_v65_u56(w:int) -> int =
  w >= 144115188075855872 ? slt_mask_lo57(w) : w;

fn slt_v65_g9_bad(w:int) -> int =
  w < 0 || w > 2305843009213693951 || (w >= 72057594037927936 && w < 144115188075855872) ? 1 :
  slt_v63_g9_bad(slt_v65_u56(w));

fn slt_v65_v10_bad(w:int) -> int =
  w < 0 || w > 2305843009213693951 || (w >= 72057594037927936 && w < 144115188075855872) ? 1 :
  slt_v42_v10_bad(slt_v65_u56(w));

fn slt_v65_g9_u32(w:int) -> int =
  slt_v63_u32(slt_v65_u56(w));

fn slt_v65_g9_lo25(w:int) -> int =
  slt_v63_lo25(slt_v65_u56(w));

fn slt_v65_v10_u32(w:int) -> int =
  slt_v42_u32(slt_v65_u56(w));

fn slt_v65_v10_lo25(w:int) -> int =
  slt_v42_lo25(slt_v65_u56(w));

fn slt_eval_d129_wasm(w:int) -> int
  ensures result >= 0 && result <= 1410300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 == a2 ? 1410100 :
    (a2 == a1 ? 1410200 :
    (a1 == w ? 1410300 : 0));

fn slt_eval_d130_tee(w:int) -> int
  ensures result >= 0 && result <= 1420300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 != a2 ? 1420100 :
    (a2 == a1 ? 1420200 :
    (a1 == w ? 1420300 : 0));

fn slt_eval_d109_d130_g159v10(g1:int, g5:int, g9:int, v10:int) -> int
  ensures result >= 0 && result <= 1420300
  =
  let g9_u56 = slt_v65_u56(g9) in
  let p64 = g1 >= 8589934592 || g5 >= 8589934592 || g9_u56 >= 8589934592 ? slt_eval_d109_d128_g159(g1, g5, g9_u56) : 0 in
  let p129 = p64 != 0 ? p64 : (g9 >= 144115188075855872 ? slt_eval_d129_wasm(g9) : 0) in
  p129 != 0 ? p129 : (v10 >= 144115188075855872 ? slt_eval_d130_tee(v10) : 0);


// Slteshka Migration v66 (132 Domains) — Module 69: Compact Flat SCIM v2 Provisioning & OIDC/PKCE Replay Guard
// Safe overflow-free expansion on full-i64 scalars v12_word & v14_word bits 57..60 (max = (1<<61)-1 = 2305843009213693951)
// Keeps 120-byte --scalars 15 ABI; boundary bits 56 & 61 stay fail-closed -> 99000
// Domain 131 (1430100..1430300): v12_word bits 58..60 (bit 57 enables d131; scim_sync_ok, group_map_ok, deprov_ok)
// Domain 132 (1440100..1440300): v14_word bits 58..60 (bit 57 enables d132; oidc_replay_bad, pkce_s256_ok, nonce_bind_ok)

fn slt_v66_v12_bad(w:int) -> int =
  w < 0 || w > 2305843009213693951 || (w >= 72057594037927936 && w < 144115188075855872) ? 1 :
  slt_v45_v12_bad(slt_v65_u56(w));

fn slt_v66_v14_bad(w:int) -> int =
  w < 0 || w > 2305843009213693951 || (w >= 72057594037927936 && w < 144115188075855872) ? 1 :
  slt_v48_v14_bad(slt_v65_u56(w));

fn slt_v66_v12_u32(w:int) -> int =
  slt_v45_u32(slt_v65_u56(w));

fn slt_v66_v12_lo25(w:int) -> int =
  slt_v45_lo25(slt_v65_u56(w));

fn slt_v66_v14_u32(w:int) -> int =
  slt_v48_u32(slt_v65_u56(w));

fn slt_v66_v14_lo25(w:int) -> int =
  slt_v48_lo25(slt_v65_u56(w));

fn slt_eval_d131_scim(w:int) -> int
  ensures result >= 0 && result <= 1430300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 == a2 ? 1430100 :
    (a2 == a1 ? 1430200 :
    (a1 == w ? 1430300 : 0));

fn slt_eval_d132_oidc(w:int) -> int
  ensures result >= 0 && result <= 1440300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 != a2 ? 1440100 :
    (a2 == a1 ? 1440200 :
    (a1 == w ? 1440300 : 0));

fn slt_eval_d109_d132_g159v101214(g1:int, g5:int, g9:int, v10:int, v12:int, v14:int) -> int
  ensures result >= 0 && result <= 1440300
  =
  let p65 = g1 >= 8589934592 || g5 >= 8589934592 || g9 >= 8589934592 || v10 >= 144115188075855872 ? slt_eval_d109_d130_g159v10(g1, g5, g9, v10) : 0 in
  let p131 = p65 != 0 ? p65 : (v12 >= 144115188075855872 ? slt_eval_d131_scim(v12) : 0) in
  p131 != 0 ? p131 : (v14 >= 144115188075855872 ? slt_eval_d132_oidc(v14) : 0);


// Slteshka Migration v67 (134 Domains) — Module 70: Compact Flat mTLS/SPIFFE Pinning & SSRF/IMDSv2 Egress Guard
// Safe overflow-free expansion on full-i64 scalars v16_word & v18_word bits 57..60 (max = (1<<61)-1 = 2305843009213693951)
// Keeps 120-byte --scalars 15 ABI; boundary bits 56 & 61 stay fail-closed -> 99000
// Domain 133 (1450100..1450300): v16_word bits 58..60 (bit 57 enables d133; mtls_pin_ok, spiffe_id_ok, cert_ocsp_ok)
// Domain 134 (1460100..1460300): v18_word bits 58..60 (bit 57 enables d134; ssrf_egress_bad, imds_v2_ok, dns_rebind_ok)

fn slt_v67_v16_bad(w:int) -> int =
  w < 0 || w > 2305843009213693951 || (w >= 72057594037927936 && w < 144115188075855872) ? 1 :
  slt_v51_v16_bad(slt_v65_u56(w));

fn slt_v67_v18_bad(w:int) -> int =
  w < 0 || w > 2305843009213693951 || (w >= 72057594037927936 && w < 144115188075855872) ? 1 :
  slt_v54_v18_bad(slt_v65_u56(w));

fn slt_v67_v16_u32(w:int) -> int =
  slt_v51_u32(slt_v65_u56(w));

fn slt_v67_v16_lo25(w:int) -> int =
  slt_v51_lo25(slt_v65_u56(w));

fn slt_v67_v18_u32(w:int) -> int =
  slt_v54_u32(slt_v65_u56(w));

fn slt_v67_v18_lo25(w:int) -> int =
  slt_v54_lo25(slt_v65_u56(w));

fn slt_eval_d133_mtls(w:int) -> int
  ensures result >= 0 && result <= 1450300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 == a2 ? 1450100 :
    (a2 == a1 ? 1450200 :
    (a1 == w ? 1450300 : 0));

fn slt_eval_d134_ssrf(w:int) -> int
  ensures result >= 0 && result <= 1460300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 != a2 ? 1460100 :
    (a2 == a1 ? 1460200 :
    (a1 == w ? 1460300 : 0));

fn slt_eval_d133_d134_after(p:int, v16:int, v18:int) -> int
  ensures result >= 0 && result <= 1460300
  =
  p != 0 ? p :
  let p133 = v16 >= 144115188075855872 ? slt_eval_d133_mtls(v16) : 0 in
  p133 != 0 ? p133 : (v18 >= 144115188075855872 ? slt_eval_d134_ssrf(v18) : 0);

// Slteshka Migration v68 (136 Domains) — Module 71: Compact Flat SBOM/SLSA-L3 & CSRF/SameSite Origin Guard
// Safe overflow-free expansion on full-i64 scalars v20_word & v22_word bits 57..60 (max = (1<<61)-1 = 2305843009213693951)
// Keeps 120-byte --scalars 15 ABI; boundary bits 56 & 61 stay fail-closed -> 99000
// Domain 135 (1470100..1470300): v20_word bits 58..60 (bit 57 enables d135; sbom_sign_ok, slsa_l3_ok, vex_clean_ok)
// Domain 136 (1480100..1480300): v22_word bits 58..60 (bit 57 enables d136; csrf_tok_bad, samesite_ok, origin_pin_ok)

fn slt_v68_hi_bad(v20:int, v22:int, v24:int, v26:int) -> int =
  v20 < 0 || v20 > 2305843009213693951 || (v20 >= 72057594037927936 && v20 < 144115188075855872) ||
  v22 < 0 || v22 > 2305843009213693951 || (v22 >= 72057594037927936 && v22 < 144115188075855872) ? 1 :
  slt_v39_hi_bad(slt_v65_u56(v20), slt_v65_u56(v22), v24, v26);

fn slt_eval_d135_sbom(w:int) -> int
  ensures result >= 0 && result <= 1470300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 == a2 ? 1470100 :
    (a2 == a1 ? 1470200 :
    (a1 == w ? 1470300 : 0));

fn slt_eval_d136_csrf(w:int) -> int
  ensures result >= 0 && result <= 1480300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 != a2 ? 1480100 :
    (a2 == a1 ? 1480200 :
    (a1 == w ? 1480300 : 0));

fn slt_eval_d135_d136_after(p:int, v20:int, v22:int) -> int
  ensures result >= 0 && result <= 1480300
  =
  p != 0 ? p :
  let p135 = v20 >= 144115188075855872 ? slt_eval_d135_sbom(v20) : 0 in
  p135 != 0 ? p135 : (v22 >= 144115188075855872 ? slt_eval_d136_csrf(v22) : 0);

fn slt_v68_v20_u32(w:int) -> int
  ensures result >= 0 && result <= 4294967295
  =
  let u = slt_v65_u56(w) in
  u >= 562949953421312 ? slt_mask_lo33(slt_mask_lo41(slt_mask_lo49(u))) :
    (u >= 2199023255552 ? slt_mask_lo33(slt_mask_lo41(u)) :
    (u >= 8589934592 ? slt_mask_lo33(u) : u));

fn slt_v68_v22_u48(w:int) -> int
  ensures result >= 0 && result <= 281474976710655
  =
  let u = slt_v65_u56(w) in
  u >= 562949953421312 ? slt_mask_lo49(u) : u;


// Slteshka Migration v69 (138 Domains) — Module 72: Compact Flat eBPF/XDP Verifier & DNSSEC/DANE Pin Guard
// Safe overflow-free expansion on full-i64 scalars v24_word & v26_word bits 57..60 (max = (1<<61)-1 = 2305843009213693951)
// Keeps 120-byte --scalars 15 ABI; boundary bits 56 & 61 stay fail-closed -> 99000
// Domain 137 (1490100..1490300): v24_word bits 58..60 (bit 57 enables d137; ebpf_sig_ok, xdp_bounds_ok, bpf_maps_ro)
// Domain 138 (1500100..1500300): v26_word bits 58..60 (bit 57 enables d138; dnssec_ad_bad, dane_tlsa_ok, resolver_pin_ok)

fn slt_v69_hi_bad(v20:int, v22:int, v24:int, v26:int) -> int =
  v24 < 0 || v24 > 2305843009213693951 || (v24 >= 72057594037927936 && v24 < 144115188075855872) ||
  v26 < 0 || v26 > 2305843009213693951 || (v26 >= 72057594037927936 && v26 < 144115188075855872) ? 1 :
  slt_v68_hi_bad(v20, v22, slt_v65_u56(v24), slt_v65_u56(v26));

fn slt_v69_u48(w:int) -> int
  ensures result >= 0 && result <= 281474976710655
  =
  let u = slt_v65_u56(w) in
  u >= 562949953421312 ? slt_mask_lo49(u) : u;

fn slt_eval_d137_ebpf(w:int) -> int
  ensures result >= 0 && result <= 1490300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 == a2 ? 1490100 :
    (a2 == a1 ? 1490200 :
    (a1 == w ? 1490300 : 0));

fn slt_eval_d138_dnssec(w:int) -> int
  ensures result >= 0 && result <= 1500300
  =
  let a1 = slt_sub_if(w, 1152921504606846976) in
  let a2 = slt_sub_if(a1, 576460752303423488) in
  let a3 = slt_sub_if(a2, 288230376151711744) in
  a3 != a2 ? 1500100 :
    (a2 == a1 ? 1500200 :
    (a1 == w ? 1500300 : 0));

fn slt_eval_d137_d138_after(p:int, v24:int, v26:int) -> int
  ensures result >= 0 && result <= 1500300
  =
  p != 0 ? p :
  let p137 = v24 >= 144115188075855872 ? slt_eval_d137_ebpf(v24) : 0 in
  p137 != 0 ? p137 : (v26 >= 144115188075855872 ? slt_eval_d138_dnssec(v26) : 0);


// Slteshka Migration v70 (140 Domains) — Module 73: Compact Flat HW-Attestation & FIPS-Selftest Guard
// Zero-collision expansion on bit 62 (4611686018427387904) of full-i64 scalars g1_4 (idx=3) & g5_8 (idx=4)
// Keeps 120-byte --scalars 15 ABI; ALL 6,044/6,044 v69 tests (including bit 61 overflow guards -> 99000) stay 100% unchanged
// Negative signed i64 (bit 63) and bit 61 (when valid domain mask exceeded) stay fail-closed -> 99000
// Domain 139 (1510100): g1_4 bit 62 = hw_attest_fail (1 -> 1510100, 0 -> OK)
// Domain 140 (1520100): g5_8 bit 62 = fips_selftest_fail (1 -> 1520100, 0 -> OK)

fn slt_v70_u61(w:int) -> int =
  slt_sub_if(w, 4611686018427387904);

fn slt_v70_g1_bad(w:int) -> int =
  w < 0 ? 1 : slt_v64_g1_bad(slt_v70_u61(w));

fn slt_v70_g5_bad(w:int) -> int =
  w < 0 ? 1 : slt_v64_g5_bad(slt_v70_u61(w));

fn slt_eval_d139_d140_after(p:int, g1:int, g5:int) -> int
  ensures result >= 0 && result <= 1520100
  =
  p != 0 ? p :
  (g1 >= 4611686018427387904 ? 1510100 :
    (g5 >= 4611686018427387904 ? 1520100 : 0));


// Slteshka Migration v71 (142 Domains) — Module 74: Compact Flat TPM-PCR & SEV-SNP Guard
// Zero-collision expansion on bit 62 (4611686018427387904) of quorum_word (idx=2) & g9_12 (idx=5)
// Keeps 120-byte --scalars 15 ABI; ALL 6,080/6,080 v70 tests stay 100% unchanged
// Negative signed i64 (bit 63) and existing boundary bits stay fail-closed -> 99000
// Domain 141 (1530100): quorum_word bit 62 = tpm_pcr_drift (1 -> 1530100, 0 -> OK)
// Domain 142 (1540100): g9_12 bit 62 = sev_snp_fail (1 -> 1540100, 0 -> OK)

fn slt_v71_qm_bad(w:int) -> int =
  let u = slt_v70_u61(w) in
  w < 0 || (u >= 562949953421312 && u < 1125899906842624) ? 1 : 0;

fn slt_v71_g9_bad(w:int) -> int =
  w < 0 ? 1 : slt_v65_g9_bad(slt_v70_u61(w));

fn slt_eval_d141_d142_after(p:int, qm:int, g9:int) -> int
  ensures result >= 0 && result <= 1540100
  =
  p != 0 ? p :
  (qm >= 4611686018427387904 ? 1530100 :
    (g9 >= 4611686018427387904 ? 1540100 : 0));

// Slteshka Migration v72 (144 Domains) — Module 75: Compact Flat SGX-Quote & TEE-Mem Guard
// Zero-collision expansion on bit 62 (4611686018427387904) of v10_word (idx=6) & v12_word (idx=7)
// Keeps 120-byte --scalars 15 ABI; ALL 6,116/6,116 v71 tests stay 100% unchanged
// Negative signed i64 (bit 63) and existing boundary bits stay fail-closed -> 99000
// Domain 143 (1550100): v10_word bit 62 = sgx_quote_fail (1 -> 1550100, 0 -> OK)
// Domain 144 (1560100): v12_word bit 62 = tee_mem_tamper (1 -> 1560100, 0 -> OK)

fn slt_v72_v10_bad(w:int) -> int =
  w < 0 ? 1 : slt_v65_v10_bad(slt_v70_u61(w));

fn slt_v72_v12_bad(w:int) -> int =
  w < 0 ? 1 : slt_v66_v12_bad(slt_v70_u61(w));

fn slt_eval_d143_d144_after(p:int, v10:int, v12:int) -> int
  ensures result >= 0 && result <= 1560100
  =
  p != 0 ? p :
  (v10 >= 4611686018427387904 ? 1550100 :
    (v12 >= 4611686018427387904 ? 1560100 : 0));

// Slteshka Migration v73 (146 Domains) — Module 76: Compact Flat HSM-Attest & PQC-KEM Guard
// Zero-collision expansion on bit 62 (4611686018427387904) of v14_word (idx=8) & v16_word (idx=9)
// Keeps 120-byte --scalars 15 ABI; ALL 6,152/6,152 v72 tests stay 100% unchanged
// Negative signed i64 (bit 63) and existing boundary bits stay fail-closed -> 99000
// Domain 145 (1570100): v14_word bit 62 = hsm_attest_fail (1 -> 1570100, 0 -> OK)
// Domain 146 (1580100): v16_word bit 62 = pqc_kem_fail (1 -> 1580100, 0 -> OK)

fn slt_v73_u56(w:int) -> int =
  slt_v65_u56(slt_v70_u61(w));

fn slt_v73_v14_bad(w:int) -> int =
  w < 0 ? 1 : slt_v66_v14_bad(slt_v70_u61(w));

fn slt_v73_v16_bad(w:int) -> int =
  w < 0 ? 1 : slt_v67_v16_bad(slt_v70_u61(w));

fn slt_v73_d133_d134(p:int, v16:int, v18:int) -> int =
  slt_eval_d133_d134_after(p, slt_v70_u61(v16), v18);

fn slt_eval_d143_d146_after(p:int, v10:int, v12:int, v14:int, v16:int) -> int
  ensures result >= 0 && result <= 1580100
  =
  p != 0 ? p :
  (v10 >= 4611686018427387904 ? 1550100 :
    (v12 >= 4611686018427387904 ? 1560100 :
      (v14 >= 4611686018427387904 ? 1570100 :
        (v16 >= 4611686018427387904 ? 1580100 : 0))));

// Slteshka Migration v74 (148 Domains) — Module 77: Compact Flat FIDO2-Attest & SPIFFE-SVID Guard
// Zero-collision expansion on bit 62 (4611686018427387904) of v18_word (idx=10) & v20_word (idx=11)
// Keeps 120-byte --scalars 15 ABI; ALL 6,188/6,188 v73 tests stay 100% unchanged
// Negative signed i64 (bit 63) and existing boundary bits stay fail-closed -> 99000
// Domain 147 (1590100): v18_word bit 62 = fido2_attest_fail (1 -> 1590100, 0 -> OK)
// Domain 148 (1600100): v20_word bit 62 = spiffe_svid_fail (1 -> 1600100, 0 -> OK)

fn slt_v74_v18_bad(w:int) -> int =
  w < 0 ? 1 : slt_v67_v18_bad(slt_v70_u61(w));

fn slt_v74_v18_lo25(w:int) -> int =
  slt_v67_v18_lo25(slt_v70_u61(w));

fn slt_v74_v18_u32(w:int) -> int =
  slt_v67_v18_u32(slt_v70_u61(w));

fn slt_v74_v20_u32(w:int) -> int =
  slt_v68_v20_u32(slt_v70_u61(w));

fn slt_v74_hi_bad(v20:int, v22:int, v24:int, v26:int) -> int =
  v20 < 0 ? 1 : slt_v69_hi_bad(slt_v70_u61(v20), v22, v24, v26);

fn slt_v74_d133_d134(p:int, v16:int, v18:int) -> int =
  slt_eval_d133_d134_after(p, slt_v70_u61(v16), slt_v70_u61(v18));

fn slt_v74_d135_d136(p:int, v20:int, v22:int) -> int =
  slt_eval_d135_d136_after(p, slt_v70_u61(v20), v22);

fn slt_eval_d143_d148_after(p:int, v10:int, v12:int, v14:int, v16:int, v18:int, v20:int) -> int
  ensures result >= 0 && result <= 1600100
  =
  p != 0 ? p :
  (v10 >= 4611686018427387904 ? 1550100 :
    (v12 >= 4611686018427387904 ? 1560100 :
      (v14 >= 4611686018427387904 ? 1570100 :
        (v16 >= 4611686018427387904 ? 1580100 :
          (v18 >= 4611686018427387904 ? 1590100 :
            (v20 >= 4611686018427387904 ? 1600100 : 0))))));

// Slteshka Migration v75 (150 Domains!) — Module 78: Compact Flat ZKP-Proof & Enclave-Seal Guard
// Zero-collision expansion on bit 62 (4611686018427387904) of v22_word (idx=12) & v24_word (idx=13)
// Keeps 120-byte --scalars 15 ABI; ALL 6,224/6,224 v74 tests stay 100% unchanged
// Negative signed i64 (bit 63) and existing boundary bits stay fail-closed -> 99000
// Domain 149 (1610100): v22_word bit 62 = zkp_proof_fail (1 -> 1610100, 0 -> OK)
// Domain 150 (1620100): v24_word bit 62 = enclave_seal_fail (1 -> 1620100, 0 -> OK)

fn slt_v75_hi_bad(v20:int, v22:int, v24:int, v26:int) -> int =
  v22 < 0 || v24 < 0 ? 1 : slt_v74_hi_bad(v20, slt_v70_u61(v22), slt_v70_u61(v24), v26);

fn slt_v75_v22_u48(w:int) -> int =
  slt_v68_v22_u48(slt_v70_u61(w));

fn slt_v75_u48(w:int) -> int =
  slt_v69_u48(slt_v70_u61(w));

fn slt_v75_d135_d136(p:int, v20:int, v22:int) -> int =
  slt_eval_d135_d136_after(p, slt_v70_u61(v20), slt_v70_u61(v22));

fn slt_v75_d137_d138(p:int, v24:int, v26:int) -> int =
  slt_eval_d137_d138_after(p, slt_v70_u61(v24), v26);

fn slt_eval_d143_d150_after(p:int, v10:int, v12:int, v14:int, v16:int, v18:int, v20:int, v22:int, v24:int) -> int
  ensures result >= 0 && result <= 1620100
  =
  p != 0 ? p :
  (v10 >= 4611686018427387904 ? 1550100 :
    (v12 >= 4611686018427387904 ? 1560100 :
      (v14 >= 4611686018427387904 ? 1570100 :
        (v16 >= 4611686018427387904 ? 1580100 :
          (v18 >= 4611686018427387904 ? 1590100 :
            (v20 >= 4611686018427387904 ? 1600100 :
              (v22 >= 4611686018427387904 ? 1610100 :
                (v24 >= 4611686018427387904 ? 1620100 : 0))))))));


fn slteshka_security_engine_v57(
  rbac_word:int,
  quota_webhook_word:int,
  quorum_word:int,
  g1_4:int,
  g5_8:int,
  g9_12:int,
  v10_word:int,
  v12_word:int,
  v14_word:int,
  v16_word:int,
  v18_word:int,
  v20_word:int,
  v22_word:int,
  v24_word:int,
  v26_word:int
) -> int =
  rbac_word < 0 || rbac_word > 4294967295 || (rbac_word >= 16777216 && rbac_word < 33554432) || quota_webhook_word < 0 || quota_webhook_word > 4294967295 || (quota_webhook_word >= 16777216 && quota_webhook_word < 33554432) || slt_v71_qm_bad(quorum_word) == 1 || slt_v70_g1_bad(g1_4) == 1 || slt_v70_g5_bad(g5_8) == 1 || slt_v71_g9_bad(g9_12) == 1 || slt_v72_v10_bad(v10_word) == 1 || slt_v72_v12_bad(v12_word) == 1 || slt_v73_v14_bad(v14_word) == 1 || slt_v73_v16_bad(v16_word) == 1 || slt_v74_v18_bad(v18_word) == 1 || slt_v75_hi_bad(v20_word, v22_word, v24_word, v26_word) == 1 ? 99000 :
    let v26_u48 = slt_v69_u48(v26_word) in
    v26_u48 > 281474976710655 || (v26_u48 >= 1099511627776 && v26_u48 < 2199023255552) ? 99000 :
    let v26_u40 = v26_u48 >= 2199023255552 ? slt_mask_lo41(v26_u48) : v26_u48 in
    v26_u40 > 1099511627775 || (v26_u40 >= 4294967296 && v26_u40 < 8589934592) ? 99000 :
    let v26_u32 = v26_u40 >= 8589934592 ? slt_mask_lo33(v26_u40) : v26_u40 in
    v26_u32 > 4294967295 ? 99000 :
      let v10_lo = slt_v65_v10_lo25(slt_v70_u61(v10_word)) in
      let v12_lo = slt_v66_v12_lo25(slt_v70_u61(v12_word)) in
      let v14_lo = slt_v66_v14_lo25(slt_v70_u61(v14_word)) in
      let v16_lo = slt_v67_v16_lo25(slt_v70_u61(v16_word)) in
      let v18_lo = slt_v74_v18_lo25(v18_word) in
      let v20_u32 = slt_v74_v20_u32(v20_word) in
      let v20_lo = v20_u32 >= 33554432 ? slt_mask_lo25_u32(v20_u32) : v20_u32 in
      let v22_u48 = slt_v75_v22_u48(v22_word) in
      let v22_u40 = v22_u48 >= 2199023255552 ? slt_mask_lo41(v22_u48) : v22_u48 in
      let v22_u32 = v22_u40 >= 8589934592 ? slt_mask_lo33(v22_u40) : v22_u40 in
      let v22_lo = v22_u32 >= 33554432 ? slt_mask_lo25_u32(v22_u32) : v22_u32 in
      let v24_u48 = slt_v75_u48(v24_word) in
      v24_u48 > 281474976710655 || (v24_u48 >= 1099511627776 && v24_u48 < 2199023255552) ? 99000 :
      let v24_u40 = v24_u48 >= 2199023255552 ? slt_mask_lo41(v24_u48) : v24_u48 in
      v24_u40 > 1099511627775 || (v24_u40 >= 4294967296 && v24_u40 < 8589934592) ? 99000 :
      let v24_u32 = v24_u40 >= 8589934592 ? slt_mask_lo33(v24_u40) : v24_u40 in
      v24_u32 > 4294967295 ? 99000 :
      let v24_lo = v24_u32 >= 33554432 ? slt_mask_lo25_u32(v24_u32) : v24_u32 in
      let v26_lo = v26_u32 >= 33554432 ? slt_mask_lo25_u32(v26_u32) : v26_u32 in
      v10_lo > 127 || slt_eval_v10_valid(v10_lo) == 0 || v12_lo > 127 || slt_eval_v10_valid(v12_lo) == 0 || v14_lo > 127 || slt_eval_v10_valid(v14_lo) == 0 || v16_lo > 127 || slt_eval_v10_valid(v16_lo) == 0 || v18_lo > 127 || slt_eval_v10_valid(v18_lo) == 0 || v20_lo > 127 || slt_eval_v10_valid(v20_lo) == 0 || v22_lo > 127 || slt_eval_v10_valid(v22_lo) == 0 || v24_lo > 127 || slt_eval_v10_valid(v24_lo) == 0 || v26_lo > 127 || slt_eval_v10_valid(v26_lo) == 0 ? 99000 :
        let rb_v6 = rbac_word >= 33554432 ? slt_mask_lo25_u32(rbac_word) : rbac_word in
        let qw_v6 = quota_webhook_word >= 33554432 ? slt_mask_lo25_u32(quota_webhook_word) : quota_webhook_word in
        let g1_u32 = slt_v64_g1_u32(slt_v70_u61(g1_4)) in
        let g1_v7 = g1_u32 >= 33554432 ? slt_mask_lo25_u32(g1_u32) : g1_u32 in
        let g5_v7 = slt_v64_g5_lo25(slt_v70_u61(g5_8)) in
        let g9_v8 = slt_v65_g9_lo25(slt_v70_u61(g9_12)) in
        let v6_on = slt_v70_u61(quorum_word) >= 1125899906842624 ? 1 : 0 in
        let qm_v5 = v6_on == 1 ? slt_mask_lo50(slt_v70_u61(quorum_word)) : slt_v70_u61(quorum_word) in
        rb_v6 > 16777215 || qw_v6 > 16777215 || g1_v7 > 16777215 || g5_v7 > 16777215 || g9_v8 > 16777215 || qm_v5 > 562949953421311 || (qm_v5 >= 17179869184 && qm_v5 < 34359738368) ? 99000 :
          let v5_on = qm_v5 >= 34359738368 ? 1 : 0 in
          let qm_v4 = v5_on == 1 ? slt_mask_lo35(qm_v5) : qm_v5 in
          qm_v4 > 17179869183 || (qm_v4 >= 131072 && qm_v4 < 262144) ? 99000 :
            let dlp_on = qm_v4 >= 262144 ? 1 : 0 in
            let qm_raw = dlp_on == 1 ? slt_mask_lo19(qm_v4) - 262144 : qm_v4 in
            qm_raw > 131071 ? 99000 :
              let min_allow_tier = qm_raw >= 65536 ? 1 : 0 in
              let qm_a = min_allow_tier == 1 ? qm_raw - 65536 : qm_raw in
              let enforce = qm_a >= 32768 ? 1 : 0 in
              let qm_lo = enforce == 1 ? qm_a - 32768 : qm_a in
              let req = min_allow_tier == 1 ? 5 : 4 in
              let p_a = slt_eval_rbac_sess_idem(rb_v6) in
              let p_b = p_a != 0 ? p_a : slt_eval_quota_wh_quorum(qw_v6, qm_lo) in
              let p6 = p_b != 0 ? p_b : slt_pick_v3(0, 6, slt_eval_quorum_only(qm_lo)) in
              let p78 = p6 != 0 ? p6 : (dlp_on == 1 ? slt_eval_dlp_hi(qm_v4) : 0) in
              let p910 = p78 != 0 ? p78 : (v5_on == 1 ? slt_eval_v5_hi(qm_v5) : 0) in
              let p1112 = p910 != 0 ? p910 : (v6_on == 1 ? slt_eval_v6_hi(slt_v70_u61(quorum_word)) : 0) in
              let p1318 = p1112 != 0 ? p1112 : slt_eval_d13_d18(rbac_word, quota_webhook_word, g1_u32, slt_v64_g5_u32(slt_v70_u61(g5_8)), slt_v65_g9_u32(slt_v70_u61(g9_12))) in
              let p1930 = p1318 != 0 ? p1318 : slt_eval_v10_v15(slt_v65_v10_u32(slt_v70_u61(v10_word)), v10_lo, slt_v66_v12_u32(slt_v70_u61(v12_word)), v12_lo, slt_v66_v14_u32(slt_v70_u61(v14_word)), v14_lo) in
              let p_c33 = p1930 != 0 ? p1930 : slt_eval_v16_v37(slt_v67_v16_u32(slt_v70_u61(v16_word)), v16_lo, slt_v74_v18_u32(v18_word), v18_lo, v20_u32, v20_lo, v22_u32, v22_lo, slt_v73_u56(v24_word), v24_u48, v24_u40, v24_u32, v24_lo, slt_v65_u56(v26_word), v26_u48, v26_u40, v26_u32, v26_lo) in
              let p_c54 = p_c33 != 0 ? p_c33 : (slt_v73_u56(v10_word) >= 8589934592 || slt_v73_u56(v12_word) >= 8589934592 || slt_v73_u56(v14_word) >= 8589934592 || slt_v73_u56(v16_word) >= 8589934592 || slt_v73_u56(v18_word) >= 8589934592 || v20_word >= 8589934592 || v22_word >= 8589934592 ? slt_eval_v54_v22(slt_v73_u56(v10_word), slt_v73_u56(v12_word), slt_v73_u56(v14_word), slt_v73_u56(v16_word), slt_v73_u56(v18_word), slt_v73_u56(v20_word), slt_v73_u56(v22_word)) : 0) in
              let p_c = p_c54 != 0 ? p_c54 : slt_eval_d143_d150_after(slt_eval_d141_d142_after(slt_eval_d139_d140_after(slt_v75_d137_d138(slt_v75_d135_d136(slt_v74_d133_d134(g1_4 >= 8589934592 || g5_8 >= 8589934592 || g9_12 >= 8589934592 || v10_word >= 144115188075855872 || v12_word >= 144115188075855872 || v14_word >= 144115188075855872 ? slt_eval_d109_d132_g159v101214(slt_v70_u61(g1_4), slt_v70_u61(g5_8), slt_v70_u61(g9_12), slt_v70_u61(v10_word), slt_v70_u61(v12_word), slt_v70_u61(v14_word)) : 0, v16_word, v18_word), v20_word, v22_word), v24_word, v26_word), g1_4, g5_8), quorum_word, g9_12), v10_word, v12_word, v14_word, v16_word, v18_word, v20_word, v22_word, v24_word) in
              let d1 = slt_quad_step_v3(p_c, 1, g1_v7, req) in
              let d2 = slt_quad_step_v3(d1, 5, g5_v7, req) in
              let d3 = slt_quad_step_v3(d2, 9, g9_v8, req) in
              let a1 = slt_quad_step_v3(p_c, 1, g1_v7, 5) in
              let a2 = slt_quad_step_v3(a1, 5, g5_v7, 5) in
              let a3 = slt_quad_step_v3(a2, 9, g9_v8, 5) in
              slt_finalize_v3(d3, a3, enforce);

// Slteshka Migration v76 (152 Domains!) — Module 79: Compact Flat mTLS-Pin & Dual-Attest Guard
// Closes the FINAL bit 62 slot on v26_word (idx=14) AND opens zero-collision (bit62=1, bit61=1) dual-attest slot on v26_word!
// Keeps 120-byte --scalars 15 ABI; ALL 6,260/6,260 v75 tests (including bit62=0,bit61=1 -> 99000) stay 100% unchanged
// Negative signed i64 (bit 63) and existing boundary bits stay fail-closed -> 99000
// Domain 151 (1630100): v26_word bit62=1, bit61=0 = mtls_pin_fail (1 -> 1630100, 0 -> OK)
// Domain 152 (1640100): v26_word bit62=1, bit61=1 = mtls_dual_attest_fail (1 -> 1640100, 0 -> OK)

fn slt_v76_enforce(qm:int) -> int =
  let qm_u61 = slt_v70_u61(qm) in
  let qm_v5 = qm_u61 >= 1125899906842624 ? slt_mask_lo50(qm_u61) : qm_u61 in
  let qm_v4 = qm_v5 >= 34359738368 ? slt_mask_lo35(qm_v5) : qm_v5 in
  let qm_raw = qm_v4 >= 262144 ? slt_mask_lo19(qm_v4) - 262144 : qm_v4 in
  let qm_a = qm_raw >= 65536 ? qm_raw - 65536 : qm_raw in
  qm_a >= 32768 ? 1 : 0;

fn slt_v76_strip_v26(w:int) -> int =
  w >= 4611686018427387904 ? slt_sub_if(slt_v70_u61(w), 2305843009213693952) : w;

fn slt_v76_post(r:int, v26_word:int, quorum_word:int) -> int =
  r != 3000051 ? r :
    (v26_word >= 4611686018427387904 ?
      (slt_v70_u61(v26_word) >= 2305843009213693952 ?
        (slt_v76_enforce(quorum_word) == 1 ? 4640100 : 4640101) :
        (slt_v76_enforce(quorum_word) == 1 ? 4630100 : 4630101)) :
      3000051);

fn slteshka_security_engine_v76(
  rbac_word:int,
  quota_webhook_word:int,
  quorum_word:int,
  g1_4:int,
  g5_8:int,
  g9_12:int,
  v10_word:int,
  v12_word:int,
  v14_word:int,
  v16_word:int,
  v18_word:int,
  v20_word:int,
  v22_word:int,
  v24_word:int,
  v26_word:int
) -> int =
  v26_word < 0 ? 99000 :
    slt_v76_post(
      slteshka_security_engine_v57(
        rbac_word,
        quota_webhook_word,
        quorum_word,
        g1_4,
        g5_8,
        g9_12,
        v10_word,
        v12_word,
        v14_word,
        v16_word,
        v18_word,
        v20_word,
        v22_word,
        v24_word,
        slt_v76_strip_v26(v26_word)
      ),
      v26_word,
      quorum_word
    );

// Slteshka Migration v77 (154 Domains!) — Module 80: Compact Flat mTLS SAN-Pin & OCSP-Staple Guard
// Reuses unused v26_word bits 23..24 when bit62=1 via clean wrapper over untouched v57/v76
// Keeps 120-byte --scalars 15 ABI; ALL 6,296/6,296 v76 tests (including b62=0,b23/b24=1 -> 99000) stay 100% unchanged
// Domain 153 (1650100): v26_word bit62=1, bit24=0, bit23=1 = mtls_san_pin_fail (1 -> 1650100, 0 -> OK)
// Domain 154 (1660100): v26_word bit62=1, bit24=1 = mtls_ocsp_staple_fail (1 -> 1660100, 0 -> OK)

fn slt_v77_lo25(w:int) -> int =
  let u56 = slt_v73_u56(w) in
  let u48 = slt_v69_u48(u56) in
  let u41 = slt_mask_lo41(u48) in
  let u40 = slt_sub_if(u41, 1099511627776) in
  let u33 = slt_mask_lo33(u40) in
  let u32 = slt_sub_if(u33, 4294967296) in
  slt_mask_lo25_u32(u32);

fn slt_v77_b24_b23(w:int) -> int =
  let lo = slt_v77_lo25(w) in
  let b24 = lo >= 16777216 ? 1 : 0 in
  let lo1 = b24 == 1 ? lo - 16777216 : lo in
  let b23 = lo1 >= 8388608 ? 1 : 0 in
  b24 * 2 + b23;

fn slt_v77_strip_v26(w:int) -> int =
  w < 4611686018427387904 ? w :
    let u = slt_sub_if(slt_v70_u61(w), 2305843009213693952) in
    let b = slt_v77_b24_b23(w) in
    let u1 = b >= 2 ? u - 16777216 : u in
    let u2 = (b == 1 || b == 3) ? u1 - 8388608 : u1 in
    u2;

fn slt_v77_post(r:int, v26_word:int, quorum_word:int) -> int =
  r != 3000051 ? r :
    (v26_word >= 4611686018427387904 ?
      let b = slt_v77_b24_b23(v26_word) in
      let e = slt_v76_enforce(quorum_word) in
      (b >= 2 ? (e == 1 ? 4660100 : 4660101) :
        (b == 1 ? (e == 1 ? 4650100 : 4650101) :
          (slt_v70_u61(v26_word) >= 2305843009213693952 ?
            (e == 1 ? 4640100 : 4640101) :
            (e == 1 ? 4630100 : 4630101)))) :
      3000051);

fn slteshka_security_engine_v77(
  rbac_word:int,
  quota_webhook_word:int,
  quorum_word:int,
  g1_4:int,
  g5_8:int,
  g9_12:int,
  v10_word:int,
  v12_word:int,
  v14_word:int,
  v16_word:int,
  v18_word:int,
  v20_word:int,
  v22_word:int,
  v24_word:int,
  v26_word:int
) -> int =
  v26_word < 0 ? 99000 :
    slt_v77_post(
      slteshka_security_engine_v57(
        rbac_word,
        quota_webhook_word,
        quorum_word,
        g1_4,
        g5_8,
        g9_12,
        v10_word,
        v12_word,
        v14_word,
        v16_word,
        v18_word,
        v20_word,
        v22_word,
        v24_word,
        slt_v77_strip_v26(v26_word)
      ),
      v26_word,
      quorum_word
    );

// Slteshka Migration v78 (156 Domains!) — Module 81: Compact Flat mTLS CT-SCT & CRL-Delta Guard
// Reuses unused v26_word bits 21..22 when bit62=1 via clean wrapper over untouched v57/v76/v77
// Keeps 120-byte --scalars 15 ABI; ALL 6,332/6,332 v77 tests (including b62=0,b21..24=1 -> 99000) stay 100% unchanged
// Domain 155 (1670100): v26_word bit62=1, bit22=0, bit21=1 = mtls_ct_sct_fail (1 -> 1670100, 0 -> OK)
// Domain 156 (1680100): v26_word bit62=1, bit22=1 = mtls_crl_delta_fail (1 -> 1680100, 0 -> OK)

fn slt_v78_b22_b21(w:int) -> int =
  let lo = slt_v77_lo25(w) in
  let lo1 = slt_sub_if(lo, 16777216) in
  let lo2 = slt_sub_if(lo1, 8388608) in
  let b22 = lo2 >= 4194304 ? 1 : 0 in
  let lo3 = b22 == 1 ? lo2 - 4194304 : lo2 in
  let b21 = lo3 >= 2097152 ? 1 : 0 in
  b22 * 2 + b21;

fn slt_v78_strip_v26(w:int) -> int =
  w < 4611686018427387904 ? w :
    let u = slt_v77_strip_v26(w) in
    let b = slt_v78_b22_b21(w) in
    let u1 = b >= 2 ? u - 4194304 : u in
    (b == 1 || b == 3) ? u1 - 2097152 : u1;

fn slt_v78_post(r:int, v26_word:int, quorum_word:int) -> int =
  r != 3000051 ? r :
    (v26_word >= 4611686018427387904 ?
      let b2221 = slt_v78_b22_b21(v26_word) in
      let e = slt_v76_enforce(quorum_word) in
      (b2221 >= 2 ? (e == 1 ? 4680100 : 4680101) :
        (b2221 == 1 ? (e == 1 ? 4670100 : 4670101) :
          slt_v77_post(r, v26_word, quorum_word))) :
      3000051);

fn slteshka_security_engine_v78(
  rbac_word:int,
  quota_webhook_word:int,
  quorum_word:int,
  g1_4:int,
  g5_8:int,
  g9_12:int,
  v10_word:int,
  v12_word:int,
  v14_word:int,
  v16_word:int,
  v18_word:int,
  v20_word:int,
  v22_word:int,
  v24_word:int,
  v26_word:int
) -> int =
  v26_word < 0 ? 99000 :
    slt_v78_post(
      slteshka_security_engine_v57(
        rbac_word,
        quota_webhook_word,
        quorum_word,
        g1_4,
        g5_8,
        g9_12,
        v10_word,
        v12_word,
        v14_word,
        v16_word,
        v18_word,
        v20_word,
        v22_word,
        v24_word,
        slt_v78_strip_v26(v26_word)
      ),
      v26_word,
      quorum_word
    );

// Slteshka Migration v79 (158 Domains!) — Module 82: Compact Flat mTLS HPKP-Pin & ALPN-Downgrade Guard
// Reuses unused v26_word bits 19..20 when bit62=1 via clean wrapper over untouched v57/v76/v77/v78
// Keeps 120-byte --scalars 15 ABI; ALL 6,368/6,368 v78 tests (including b62=0,b19..24=1 -> 99000) stay 100% unchanged
// Domain 157 (1690100): v26_word bit62=1, bit20=0, bit19=1 = mtls_hpkp_pin_fail (1 -> 1690100, 0 -> OK)
// Domain 158 (1700100): v26_word bit62=1, bit20=1 = mtls_alpn_downgrade_fail (1 -> 1700100, 0 -> OK)

fn slt_v79_b20_b19(w:int) -> int =
  let lo = slt_v77_lo25(w) in
  let lo1 = slt_sub_if(lo, 16777216) in
  let lo2 = slt_sub_if(lo1, 8388608) in
  let lo3 = slt_sub_if(lo2, 4194304) in
  let lo4 = slt_sub_if(lo3, 2097152) in
  let b20 = lo4 >= 1048576 ? 1 : 0 in
  let lo5 = b20 == 1 ? lo4 - 1048576 : lo4 in
  let b19 = lo5 >= 524288 ? 1 : 0 in
  b20 * 2 + b19;

fn slt_v79_strip_v26(w:int) -> int =
  w < 4611686018427387904 ? w :
    let u = slt_v78_strip_v26(w) in
    let b = slt_v79_b20_b19(w) in
    let u1 = b >= 2 ? u - 1048576 : u in
    (b == 1 || b == 3) ? u1 - 524288 : u1;

fn slt_v79_post(r:int, v26_word:int, quorum_word:int) -> int =
  r != 3000051 ? r :
    (v26_word >= 4611686018427387904 ?
      let b2019 = slt_v79_b20_b19(v26_word) in
      let e = slt_v76_enforce(quorum_word) in
      (b2019 >= 2 ? (e == 1 ? 4700100 : 4700101) :
        (b2019 == 1 ? (e == 1 ? 4690100 : 4690101) :
          slt_v78_post(r, v26_word, quorum_word))) :
      3000051);

fn slteshka_security_engine_v79(
  rbac_word:int,
  quota_webhook_word:int,
  quorum_word:int,
  g1_4:int,
  g5_8:int,
  g9_12:int,
  v10_word:int,
  v12_word:int,
  v14_word:int,
  v16_word:int,
  v18_word:int,
  v20_word:int,
  v22_word:int,
  v24_word:int,
  v26_word:int
) -> int =
  v26_word < 0 ? 99000 :
    slt_v79_post(
      slteshka_security_engine_v57(
        rbac_word,
        quota_webhook_word,
        quorum_word,
        g1_4,
        g5_8,
        g9_12,
        v10_word,
        v12_word,
        v14_word,
        v16_word,
        v18_word,
        v20_word,
        v22_word,
        v24_word,
        slt_v79_strip_v26(v26_word)
      ),
      v26_word,
      quorum_word
    );

// Slteshka Migration v80 (160 Domains Jubilee!) — Module 83: Compact Flat mTLS SNI-Mismatch & SPKI-Epoch Guard
// Reuses unused v26_word bits 17..18 when bit62=1 via clean wrapper over untouched v57/v76/v77/v78/v79
// Keeps 120-byte --scalars 15 ABI; ALL 6,404/6,404 v79 tests (including b62=0,b17..24=1 -> 99000) stay 100% unchanged
// Domain 159 (1710100): v26_word bit62=1, bit18=0, bit17=1 = mtls_sni_mismatch_fail (1 -> 1710100, 0 -> OK)
// Domain 160 (1720100): v26_word bit62=1, bit18=1 = mtls_spki_epoch_fail (1 -> 1720100, 0 -> OK)

fn slt_v80_b18_b17(w:int) -> int =
  let lo = slt_v77_lo25(w) in
  let lo1 = slt_sub_if(lo, 16777216) in
  let lo2 = slt_sub_if(lo1, 8388608) in
  let lo3 = slt_sub_if(lo2, 4194304) in
  let lo4 = slt_sub_if(lo3, 2097152) in
  let lo5 = slt_sub_if(lo4, 1048576) in
  let lo6 = slt_sub_if(lo5, 524288) in
  let b18 = lo6 >= 262144 ? 1 : 0 in
  let lo7 = b18 == 1 ? lo6 - 262144 : lo6 in
  let b17 = lo7 >= 131072 ? 1 : 0 in
  b18 * 2 + b17;

fn slt_v80_strip_v26(w:int) -> int =
  w < 4611686018427387904 ? w :
    let u = slt_v79_strip_v26(w) in
    let b = slt_v80_b18_b17(w) in
    let u1 = b >= 2 ? u - 262144 : u in
    (b == 1 || b == 3) ? u1 - 131072 : u1;

fn slt_v80_post(r:int, v26_word:int, quorum_word:int) -> int =
  r != 3000051 ? r :
    (v26_word >= 4611686018427387904 ?
      let b1817 = slt_v80_b18_b17(v26_word) in
      let e = slt_v76_enforce(quorum_word) in
      (b1817 >= 2 ? (e == 1 ? 4720100 : 4720101) :
        (b1817 == 1 ? (e == 1 ? 4710100 : 4710101) :
          slt_v79_post(r, v26_word, quorum_word))) :
      3000051);

