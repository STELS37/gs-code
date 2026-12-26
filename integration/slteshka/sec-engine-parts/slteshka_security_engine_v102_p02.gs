// Reuses free upper bits of 13th scalar v22_word bits 33..39 (bit 33 = 8589934592 enables v34; bit 32 = 4294967296 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo33 from mod_seccomp_cc_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 67 (790100..790300): v22_word bits 34..36 (cosign_ok, rekor_inc_ok, sbom_diff_ok)
// Domain 68 (800100..800300): v22_word bits 37..39 (split_brain, lease_ok, fencing_tok_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d67_d68_cosign_raft(w:int) -> int
  ensures result >= 0 && result <= 800300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c67 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c67 != 0 ? 790000 + c67 * 100 :
    (a3 != a2 ? 800100 :
    (a2 == a1 ? 800200 :
    (a1 == w ? 800300 : 0)));


// Slteshka Migration v35 (70 Domains — Jubilee) — Module 38: Compact Flat eBPF XDP/Ringbuf & TPM 2.0 PCR Quote Fence
// Safe overflow-free expansion: v24_word bit 56, v26_word bit 56 & v22_word bit 32 stay fail-closed -> 99000
// Reuses free upper bits of 13th scalar v22_word bits 41..47 (bit 41 = 2199023255552 enables v35; bit 40 = 1099511627776 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo41 from mod_cxl_ima_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 69 (810100..810300): v22_word bits 42..44 (ebpf_xdp_ok, ringbuf_ok, btf_pin_ok)
// Domain 70 (820100..820300): v22_word bits 45..47 (pcr_mismatch, tpm_quote_ok, boot_cnt_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d69_d70_ebpf_tpm(w:int) -> int
  ensures result >= 0 && result <= 820300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c69 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c69 != 0 ? 810000 + c69 * 100 :
    (a3 != a2 ? 820100 :
    (a2 == a1 ? 820200 :
    (a1 == w ? 820300 : 0)));


// Slteshka Migration v36 (72 Domains) — Module 39: Compact Flat DNSSEC/RPKI & IAM JIT/Break-Glass Fence
// Safe overflow-free expansion: v22_word bits 32/40/48/56 & v24_word/v26_word bit 56 stay fail-closed -> 99000
// Reuses free upper bits of 13th scalar v22_word bits 49..55 (bit 49 = 562949953421312 enables v36; bit 48 = 281474976710656 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo49 from mod_rot_pqc60_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 71 (830100..830300): v22_word bits 50..52 (dnssec_rpki_ok, doh_pin_ok, split_hz_ok)
// Domain 72 (840100..840300): v22_word bits 53..55 (jit_leak, break_glass_ok, audit_lock_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d71_d72_dns_iam(w:int) -> int
  ensures result >= 0 && result <= 840300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c71 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c71 != 0 ? 830000 + c71 * 100 :
    (a3 != a2 ? 840100 :
    (a2 == a1 ? 840200 :
    (a1 == w ? 840300 : 0)));


// Slteshka Migration v37 (74 Domains) — Module 40: Compact Flat OTLP PII-Scrub/Span-Sig & WASM Sandbox Fence
// Safe overflow-free expansion: v20_word bit 32 & v22_word/v24_word/v26_word bits 32/40/48/56 stay fail-closed -> 99000
// Reuses free upper bits of 12th scalar v20_word bits 33..39 (bit 33 = 8589934592 enables v37; bit 32 = 4294967296 stays fail-closed -> 99000)
// Reuses existing slt_mask_lo33 from mod_seccomp_cc_guard.gs; keeps 15-scalar ABI (120 B stdin)
// Domain 73 (850100..850300): v20_word bits 34..36 (otlp_scrub_ok, span_sig_ok, collector_tls_ok)
// Domain 74 (860100..860300): v20_word bits 37..39 (wasm_escape, fuel_cap_ok, import_acl_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d73_d74_otlp_wasm(w:int) -> int
  ensures result >= 0 && result <= 860300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c73 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c73 != 0 ? 850000 + c73 * 100 :
    (a3 != a2 ? 860100 :
    (a2 == a1 ? 860200 :
    (a1 == w ? 860300 : 0)));

// Slteshka Migration v38 (76 Domains) — Module 41: Compact Flat FIPS 140-3 & gRPC/HTTP2 Guard
// Safe overflow-free expansion: v20_word bits 32/40/48/56 & v22/v24/v26 bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 12th scalar v20_word bits 41..47 (bit 41 = 2199023255552 enables v38; bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo41 and slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 75 (870100..870300): v20_word bits 42..44 (fips_selftest_ok, cipher_approved_ok, entropy_src_ok)
// Domain 76 (880100..880300): v20_word bits 45..47 (grpc_smuggle, reflection_off_ok, header_cap_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d75_d76_fips_grpc(w:int) -> int
  ensures result >= 0 && result <= 880300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c75 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c75 != 0 ? 870000 + c75 * 100 :
    (a3 != a2 ? 880100 :
    (a2 == a1 ? 880200 :
    (a1 == w ? 880300 : 0)));
// Slteshka Migration v39 (78 Domains) — Module 42: Compact Flat SRI/CSP-Nonce & QUIC/HTTP3 Guard
// Safe overflow-free expansion: v20_word bits 32/40/48/56 & v22/v24/v26 bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 12th scalar v20_word bits 49..55 (bit 49 = 562949953421312 enables v39; bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, and slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 77 (890100..890300): v20_word bits 50..52 (sri_hash_ok, csp_nonce_ok, script_strict_ok)
// Domain 78 (900100..900300): v20_word bits 53..55 (quic_replay, amp_cap_ok, token_rot_ok)
// Strictly flat single fn helper (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d77_d78_sri_quic(w:int) -> int
  ensures result >= 0 && result <= 900300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c77 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c77 != 0 ? 890000 + c77 * 100 :
    (a3 != a2 ? 900100 :
    (a2 == a1 ? 900200 :
    (a1 == w ? 900300 : 0)));
// Slteshka Migration v40 (Jubilee 80 Domains) — Module 43: Compact Flat BGP RPKI/ASPA & FW Anti-Rollback Guard
// Safe overflow-free expansion: v10_word bit 32 & 40 & v20/v22/v24/v26 boundary bits stay fail-closed -> 99000
// Uses free upper bits of 7th scalar v10_word bits 33..39 (bit 33 = 8589934592 enables v40; bit 32 = 4294967296 fail-closed -> 99000)
// Reuses existing slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 79 (910100..910300): v10_word bits 34..36 (rpki_rov_ok, aspa_path_ok, prefix_len_ok)
// Domain 80 (920100..920300): v10_word bits 37..39 (rollback_hit, ucode_sig_ok, nv_counter_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v40_v10_bad(w:int) -> int =
  w < 0 || w > 1099511627775 || (w >= 4294967296 && w < 8589934592) ? 1 :
  let u = w >= 8589934592 ? slt_mask_lo33(w) : w in
  u > 4294967295 ? 1 : 0;


fn slt_v40_u32(w:int) -> int = w >= 8589934592 ? slt_mask_lo33(w) : w;

fn slt_v40_lo25(w:int) -> int =
  let u = slt_v40_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d79_d80_bgp_fw(w:int) -> int
  ensures result >= 0 && result <= 920300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c79 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c79 != 0 ? 910000 + c79 * 100 :
    (a3 != a2 ? 920100 :
    (a2 == a1 ? 920200 :
    (a1 == w ? 920300 : 0)));
// Slteshka Migration v41 (82 Domains) — Module 44: Compact Flat OAuth2.1 PKCE/DPoP & SAML/OIDC Guard
// Safe overflow-free expansion: v10_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 7th scalar v10_word bits 41..47 (bit 41 = 2199023255552 enables v41; bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo41 and slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 81 (930100..930300): v10_word bits 42..44 (pkce_s256_ok, dpop_proof_ok, jti_fresh_ok)
// Domain 82 (940100..940300): v10_word bits 45..47 (xml_wrap_hit, aud_pin_ok, iss_pin_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v41_v10_bad(w:int) -> int =
  w < 0 || w > 281474976710655 || (w >= 1099511627776 && w < 2199023255552) ? 1 :
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v41_u32(w:int) -> int =
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v41_lo25(w:int) -> int =
  let u = slt_v41_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d81_d82_oauth_saml(w:int) -> int
  ensures result >= 0 && result <= 940300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c81 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c81 != 0 ? 930000 + c81 * 100 :
    (a3 != a2 ? 940100 :
    (a2 == a1 ? 940200 :
    (a1 == w ? 940300 : 0)));
// Slteshka Migration v42 (84 Domains) — Module 45: Compact Flat SCIM2.0 & LDAP/LDAPS Guard
// Safe overflow-free expansion: v10_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 7th scalar v10_word bits 49..55 (bit 49 = 562949953421312 enables v42; bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, and slt_mask_lo33; keeps 15-scalar ABI (120 B stdin)
// Domain 83 (950100..950300): v10_word bits 50..52 (scim_auth_ok, deprov_sla_ok, role_diff_ok)
// Domain 84 (960100..960300): v10_word bits 53..55 (ldap_inject, anon_off_ok, ldaps_pin_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v42_v10_bad(w:int) -> int =
  w < 0 || w > 72057594037927935 || (w >= 281474976710656 && w < 562949953421312) ? 1 :
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  u48 > 281474976710655 || (u48 >= 1099511627776 && u48 < 2199023255552) ? 1 :
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v42_u32(w:int) -> int =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v42_lo25(w:int) -> int =
  let u = slt_v42_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d83_d84_scim_ldap(w:int) -> int
  ensures result >= 0 && result <= 960300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c83 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c83 != 0 ? 950000 + c83 * 100 :
    (a3 != a2 ? 960100 :
    (a2 == a1 ? 960200 :
    (a1 == w ? 960300 : 0)));
// Slteshka Migration v43 (86 Domains) — Module 46: Compact Flat CSP/SRI & CORS/CSRF Guard
// Safe overflow-free expansion: v12_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 8th scalar v12_word bits 33..39 (bit 33 = 8589934592 enables v43; bit 32 = 4294967296 fail-closed -> 99000)
// Reuses existing slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 85 (970100..970300): v12_word bits 34..36 (csp_strict_ok, nonce_rot_ok, frame_anc_ok)
// Domain 86 (980100..980300): v12_word bits 37..39 (cors_wild, csrf_tok_ok, samesite_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v43_v12_bad(w:int) -> int =
  w < 0 || w > 1099511627775 || (w >= 4294967296 && w < 8589934592) ? 1 :
  let u = w >= 8589934592 ? slt_mask_lo33(w) : w in
  u > 4294967295 ? 1 : 0;

fn slt_v43_u32(w:int) -> int =
  w >= 8589934592 ? slt_mask_lo33(w) : w;

fn slt_v43_lo25(w:int) -> int =
  let u = slt_v43_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d85_d86_csp_cors(w:int) -> int
  ensures result >= 0 && result <= 980300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c85 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c85 != 0 ? 970000 + c85 * 100 :
    (a3 != a2 ? 980100 :
    (a2 == a1 ? 980200 :
    (a1 == w ? 980300 : 0)));

// Slteshka Migration v44 (88 Domains) — Module 47: Compact Flat GraphQL & WebSocket Guard
// Safe overflow-free expansion: v12_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 8th scalar v12_word bits 41..47 (bit 41 = 2199023255552 enables v44; bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo41, slt_mask_lo33, and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 87 (990100..990300): v12_word bits 42..44 (gql_depth_ok, gql_cost_ok, gql_intro_off)
// Domain 88 (1000100..1000300): v12_word bits 45..47 (ws_cswsh_hit, ws_rate_ok, ws_frag_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v44_v12_bad(w:int) -> int =
  w < 0 || w > 281474976710655 || (w >= 1099511627776 && w < 2199023255552) ? 1 :
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v44_u32(w:int) -> int =
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v44_lo25(w:int) -> int =
  let u = slt_v44_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d87_d88_gql_ws(w:int) -> int
  ensures result >= 0 && result <= 1000300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c87 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c87 != 0 ? 990000 + c87 * 100 :
    (a3 != a2 ? 1000100 :
    (a2 == a1 ? 1000200 :
    (a1 == w ? 1000300 : 0)));

// Slteshka Migration v45 (90 Domains) — Module 48: Compact Flat JWT & Webhook Replay Guard
// Safe overflow-free expansion: v12_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 8th scalar v12_word bits 49..55 (bit 49 = 562949953421312 enables v45; bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, slt_mask_lo33, and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 89 (1010100..1010300): v12_word bits 50..52 (jwt_alg_ok, jwt_kid_ok, jwt_exp_ok)
// Domain 90 (1020100..1020300): v12_word bits 53..55 (wh_replay, wh_hmac_ok, wh_skew_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v45_v12_bad(w:int) -> int =
  w < 0 || w > 72057594037927935 || (w >= 281474976710656 && w < 562949953421312) ? 1 :
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  u48 > 281474976710655 || (u48 >= 1099511627776 && u48 < 2199023255552) ? 1 :
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v45_u32(w:int) -> int =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v45_lo25(w:int) -> int =
  let u = slt_v45_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d89_d90_jwt_wh(w:int) -> int
  ensures result >= 0 && result <= 1020300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c89 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c89 != 0 ? 1010000 + c89 * 100 :
    (a3 != a2 ? 1020100 :
    (a2 == a1 ? 1020200 :
    (a1 == w ? 1020300 : 0)));

// Slteshka Migration v46 (92 Domains) — Module 49: Compact Flat SSH Cert & Bastion Guard
// Safe overflow-free expansion: v14_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 9th scalar v14_word bits 33..39 (bit 33 = 8589934592 enables v46; bit 32 = 4294967296 fail-closed -> 99000)
// Reuses existing slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 91 (1030100..1030300): v14_word bits 34..36 (ssh_cert_ok, ssh_ttl_ok, ssh_fwd_off)
// Domain 92 (1040100..1040300): v14_word bits 37..39 (ssh_bypass, ssh_rec_ok, ssh_mfa_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v46_v14_bad(w:int) -> int =
  w < 0 || w > 1099511627775 || (w >= 4294967296 && w < 8589934592) ? 1 :
  let u = w >= 8589934592 ? slt_mask_lo33(w) : w in
  u > 4294967295 ? 1 : 0;

fn slt_v46_u32(w:int) -> int =
  w >= 8589934592 ? slt_mask_lo33(w) : w;

fn slt_v46_lo25(w:int) -> int =
  let u = slt_v46_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d91_d92_ssh_bastion(w:int) -> int
  ensures result >= 0 && result <= 1040300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c91 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c91 != 0 ? 1030000 + c91 * 100 :
    (a3 != a2 ? 1040100 :
    (a2 == a1 ? 1040200 :
    (a1 == w ? 1040300 : 0)));

// Slteshka Migration v47 (94 Domains) — Module 50: Compact Flat K8s RBAC & Container Escape Guard
// Safe overflow-free expansion: v14_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 9th scalar v14_word bits 41..47 (bit 41 = 2199023255552 enables v47; bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo41, slt_mask_lo33, and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 93 (1050100..1050300): v14_word bits 42..44 (k8s_rbac_ok, k8s_sa_ok, k8s_pss_ok)
// Domain 94 (1060100..1060300): v14_word bits 45..47 (k8s_priv_hit, k8s_np_ok, k8s_rofs_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v47_v14_bad(w:int) -> int =
  w < 0 || w > 281474976710655 || (w >= 1099511627776 && w < 2199023255552) ? 1 :
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v47_u32(w:int) -> int =
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v47_lo25(w:int) -> int =
  let u = slt_v47_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d93_d94_k8s_rbac(w:int) -> int
  ensures result >= 0 && result <= 1060300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c93 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c93 != 0 ? 1050000 + c93 * 100 :
    (a3 != a2 ? 1060100 :
    (a2 == a1 ? 1060200 :
    (a1 == w ? 1060300 : 0)));

// Slteshka Migration v48 (96 Domains) — Module 51: Compact Flat Envoy/Istio Service-Mesh Guard
// Safe overflow-free expansion: v14_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 9th scalar v14_word bits 49..55 (bit 49 = 562949953421312 enables v48; bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, slt_mask_lo33, and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 95 (1070100..1070300): v14_word bits 50..52 (mesh_mtls_ok, mesh_authz_ok, mesh_egress_ok)
// Domain 96 (1080100..1080300): v14_word bits 53..55 (mesh_bypass, mesh_hdr_ok, mesh_cb_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v48_v14_bad(w:int) -> int =
  w < 0 || w > 72057594037927935 || (w >= 281474976710656 && w < 562949953421312) ? 1 :
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  u48 > 281474976710655 || (u48 >= 1099511627776 && u48 < 2199023255552) ? 1 :
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v48_u32(w:int) -> int =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v48_lo25(w:int) -> int =
  let u = slt_v48_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d95_d96_mesh(w:int) -> int
  ensures result >= 0 && result <= 1080300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c95 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c95 != 0 ? 1070000 + c95 * 100 :
    (a3 != a2 ? 1080100 :
    (a2 == a1 ? 1080200 :
    (a1 == w ? 1080300 : 0)));

// Slteshka Migration v49 (98 Domains) — Module 52: Compact Flat Vault/KMS & HSM Guard
// Safe overflow-free expansion: v16_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 10th scalar v16_word bits 33..39 (bit 33 = 8589934592 enables v49; bit 32 = 4294967296 fail-closed -> 99000)
// Reuses existing slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 97 (1090100..1090300): v16_word bits 34..36 (kms_env_ok, kms_hsm_ok, kms_ttl_ok)
// Domain 98 (1100100..1100300): v16_word bits 37..39 (kms_export_leak, kms_unseal_ok, kms_rot_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v49_v16_bad(w:int) -> int =
  w < 0 || w > 1099511627775 || (w >= 4294967296 && w < 8589934592) ? 1 :
  let u = w >= 8589934592 ? slt_mask_lo33(w) : w in
  u > 4294967295 ? 1 : 0;

fn slt_v49_u32(w:int) -> int =
  w >= 8589934592 ? slt_mask_lo33(w) : w;

fn slt_v49_lo25(w:int) -> int =
  let u = slt_v49_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d97_d98_kms(w:int) -> int
  ensures result >= 0 && result <= 1100300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c97 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c97 != 0 ? 1090000 + c97 * 100 :
    (a3 != a2 ? 1100100 :
    (a2 == a1 ? 1100200 :
    (a1 == w ? 1100300 : 0)));

// Slteshka Migration v50 (100 Domains — Jubilee) — Module 53: Compact Flat SBOM & SLSA-L3 Guard
// Safe overflow-free expansion: v16_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 10th scalar v16_word bits 41..47 (bit 41 = 2199023255552 enables v50; bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo41, slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 99  (1110100..1110300): v16_word bits 42..44 (slsa_sbom_ok, slsa_prov_ok, slsa_repro_ok)
// Domain 100 (1120100..1120300): v16_word bits 45..47 (slsa_tamper, slsa_dep_ok, slsa_sig_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v50_v16_bad(w:int) -> int =
  w < 0 || w > 281474976710655 || (w >= 1099511627776 && w < 2199023255552) ? 1 :
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v50_u32(w:int) -> int =
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v50_lo25(w:int) -> int =
  let u = slt_v50_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d99_d100_slsa(w:int) -> int
  ensures result >= 0 && result <= 1120300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c99 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c99 != 0 ? 1110000 + c99 * 100 :
    (a3 != a2 ? 1120100 :
    (a2 == a1 ? 1120200 :
    (a1 == w ? 1120300 : 0)));

// Slteshka Migration v51 (102 Domains) — Module 54: Compact Flat WAF/OWASP & L7-DDoS Guard
// Safe overflow-free expansion: v16_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 10th scalar v16_word bits 49..55 (bit 49 = 562949953421312 enables v51; bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 101 (1130100..1130300): v16_word bits 50..52 (waf_crs_ok, waf_bot_ok, waf_geo_ok)
// Domain 102 (1140100..1140300): v16_word bits 53..55 (waf_l7_flood, waf_rl_ok, waf_tarpit_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v51_v16_bad(w:int) -> int =
  w < 0 || w > 72057594037927935 || (w >= 281474976710656 && w < 562949953421312) ? 1 :
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  u48 > 281474976710655 || (u48 >= 1099511627776 && u48 < 2199023255552) ? 1 :
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v51_u32(w:int) -> int =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v51_lo25(w:int) -> int =
  let u = slt_v51_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d101_d102_waf(w:int) -> int
  ensures result >= 0 && result <= 1140300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c101 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c101 != 0 ? 1130000 + c101 * 100 :
    (a3 != a2 ? 1140100 :
    (a2 == a1 ? 1140200 :
    (a1 == w ? 1140300 : 0)));

// Slteshka Migration v52 (104 Domains) — Module 55: Compact Flat TLS 1.3, CT-SCT & OCSP Guard
// Safe overflow-free expansion: v18_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 11th scalar v18_word bits 33..39 (bit 33 = 8589934592 enables v52; bit 32 = 4294967296 fail-closed -> 99000)
// Reuses existing slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 103 (1150100..1150300): v18_word bits 34..36 (tls_c13_ok, tls_sct_ok, tls_ocsp_ok)
// Domain 104 (1160100..1160300): v18_word bits 37..39 (tls_downgrade, tls_key_ok, tls_exp_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v52_v18_bad(w:int) -> int =
  w < 0 || w > 1099511627775 || (w >= 4294967296 && w < 8589934592) ? 1 :
  let u = w >= 8589934592 ? slt_mask_lo33(w) : w in
  u > 4294967295 ? 1 : 0;

fn slt_v52_u32(w:int) -> int =
  w >= 8589934592 ? slt_mask_lo33(w) : w;

fn slt_v52_lo25(w:int) -> int =
  let u = slt_v52_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d103_d104_tls(w:int) -> int
  ensures result >= 0 && result <= 1160300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c103 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c103 != 0 ? 1150000 + c103 * 100 :
    (a3 != a2 ? 1160100 :
    (a2 == a1 ? 1160200 :
    (a1 == w ? 1160300 : 0)));

// Slteshka Migration v53 (106 Domains) — Module 56: Compact Flat DNSSEC, DANE & DoT/DoH Guard
// Safe overflow-free expansion: v18_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses free upper bits of 11th scalar v18_word bits 41..47 (bit 41 = 2199023255552 enables v53; bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo41, slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 105 (1170100..1170300): v18_word bits 42..44 (dns_sec_ok, dns_dane_ok, dns_dot_ok)
// Domain 106 (1180100..1180300): v18_word bits 45..47 (dns_rebind, dns_axfr_ok, dns_sink_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v53_v18_bad(w:int) -> int =
  w < 0 || w > 281474976710655 || (w >= 1099511627776 && w < 2199023255552) ? 1 :
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v53_u32(w:int) -> int =
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v53_lo25(w:int) -> int =
  let u = slt_v53_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d105_d106_dns(w:int) -> int
  ensures result >= 0 && result <= 1180300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c105 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c105 != 0 ? 1170000 + c105 * 100 :
    (a3 != a2 ? 1180100 :
    (a2 == a1 ? 1180200 :
    (a1 == w ? 1180300 : 0)));

// Slteshka Migration v54 (108 Domains) — Module 57: Compact Flat BGP, RPKI & Anycast Routing Guard
// Safe overflow-free expansion: v18_word bits 32/40/48/56 stay fail-closed -> 99000
// Uses final free upper bits of 11th scalar v18_word bits 49..55 (bit 49 = 562949953421312 enables v54; bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 107 (1190100..1190300): v18_word bits 50..52 (bgp_rpki_ok, bgp_aspa_ok, bgp_maxpfx_ok)
// Domain 108 (1200100..1200300): v18_word bits 53..55 (bgp_hijack, bgp_irr_ok, bgp_anycast_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v54_v18_bad(w:int) -> int =
  w < 0 || w > 72057594037927935 || (w >= 281474976710656 && w < 562949953421312) ? 1 :
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  u48 > 281474976710655 || (u48 >= 1099511627776 && u48 < 2199023255552) ? 1 :
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 ? 1 : 0;

fn slt_v54_u32(w:int) -> int =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v54_lo25(w:int) -> int =
  let u = slt_v54_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d107_d108_bgp(w:int) -> int
  ensures result >= 0 && result <= 1200300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c107 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c107 != 0 ? 1190000 + c107 * 100 :
    (a3 != a2 ? 1200100 :
    (a2 == a1 ? 1200200 :
    (a1 == w ? 1200300 : 0)));

// Slteshka Migration v55 (110 Domains — Jubilee) — Module 58: Compact Flat WIF, SPIFFE SVID & Passkey Guard
// Safe overflow-free expansion on 4th scalar g1_4 bits 33..39 (bit 33 = 8589934592 enables v55; bit 32 = 4294967296 & bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 109 (1210100..1210300): g1_4 bits 34..36 (sa_wif_ok, sa_spiffe_ok, sa_ttl_ok)
// Domain 110 (1220100..1220300): g1_4 bits 37..39 (pk_uv_ok, pk_stepup_ok, pk_bind_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d109_d110_wif(w:int) -> int
  ensures result >= 0 && result <= 1220300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c109 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c109 != 0 ? 1210000 + c109 * 100 :
    (a3 == a2 ? 1220100 :
    (a2 == a1 ? 1220200 :
    (a1 == w ? 1220300 : 0)));

// Slteshka Migration v56 (112 Domains) — Module 59: Compact Flat K8s PSA, Kyverno/OPA & NetworkPolicy Guard
// Safe overflow-free expansion on 4th scalar g1_4 bits 41..47 (bit 41 = 2199023255552 enables v56; bit 40 = 1099511627776 & bit 48 = 281474976710656 fail-closed -> 99000)
// Reuses existing slt_mask_lo41, slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 111 (1230100..1230300): g1_4 bits 42..44 (k8s_psa_ok, k8s_opa_ok, k8s_np_ok)
// Domain 112 (1240100..1240300): g1_4 bits 45..47 (k8s_hostns_hit, k8s_sa_auto_off, k8s_rofs_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_eval_d111_d112_k8s(w:int) -> int
  ensures result >= 0 && result <= 1240300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c111 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c111 != 0 ? 1230000 + c111 * 100 :
    (a3 != a2 ? 1240100 :
    (a2 == a1 ? 1240200 :
    (a1 == w ? 1240300 : 0)));

// Slteshka Migration v57 (114 Domains) — Module 60: Compact Flat eBPF, Cilium & Tetragon LSM Guard
// Safe overflow-free expansion on 4th scalar g1_4 bits 49..55 (bit 49 = 562949953421312 enables v57; bit 48 = 281474976710656 & bit 56 = 72057594037927936 fail-closed -> 99000)
// Reuses existing slt_mask_lo49, slt_mask_lo41, slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 113 (1250100..1250300): g1_4 bits 50..52 (ebpf_cilium_ok, ebpf_lsm_ok, ebpf_btf_ok)
// Domain 114 (1260100..1260300): g1_4 bits 53..55 (ebpf_escape_hit, ebpf_ptrace_ok, ebpf_ima_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v57_g1_bad(w:int) -> int =
  w < 0 || w > 72057594037927935 || (w >= 281474976710656 && w < 562949953421312) ? 1 :
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  u48 > 281474976710655 || (u48 >= 1099511627776 && u48 < 2199023255552) ? 1 :
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 || (u >= 16777216 && u < 33554432) ? 1 : 0;

fn slt_v57_u32(w:int) -> int =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_eval_d113_d114_ebpf(w:int) -> int
  ensures result >= 0 && result <= 1260300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c113 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c113 != 0 ? 1250000 + c113 * 100 :
    (a3 != a2 ? 1260100 :
    (a2 == a1 ? 1260200 :
    (a1 == w ? 1260300 : 0)));

fn slt_eval_d109_d114_g1(w:int) -> int
  ensures result >= 0 && result <= 1260300
  =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  let p55 = u40 >= 8589934592 ? slt_eval_d109_d110_wif(u40) : 0 in
  let p56 = p55 != 0 ? p55 : (u48 >= 2199023255552 ? slt_eval_d111_d112_k8s(u48) : 0) in
  p56 != 0 ? p56 : (w >= 562949953421312 ? slt_eval_d113_d114_ebpf(w) : 0);

// Slteshka Migration v58 (116 Domains) — Module 61: Compact Flat Seccomp, AppArmor & cgroup v2 Guard
// Safe overflow-free expansion on 5th scalar g5_8 bits 33..39 (bit 33 = 8589934592 enables v58; bit 32 = 4294967296 & bit 40 = 1099511627776 fail-closed -> 99000)
// Reuses existing slt_mask_lo33 and slt_mask_lo25_u32; keeps 15-scalar ABI (120 B stdin)
// Domain 115 (1270100..1270300): g5_8 bits 34..36 (seccomp_bpf_ok, apparmor_enf_ok, cgroupv2_lim_ok)
// Domain 116 (1280100..1280300): g5_8 bits 37..39 (cap_drop_hit, no_new_privs_ok, pid_ns_iso_ok)
// Strictly flat single fn helpers (no /, no %, no libc; strictly inside positive signed int64)

fn slt_v58_g5_bad(w:int) -> int =
  w < 0 || w > 1099511627775 || (w >= 4294967296 && w < 8589934592) ? 1 :
  let u = w >= 8589934592 ? slt_mask_lo33(w) : w in
  u > 4294967295 || (u >= 16777216 && u < 33554432) ? 1 : 0;

fn slt_v58_u32(w:int) -> int =
  w >= 8589934592 ? slt_mask_lo33(w) : w;

fn slt_v58_lo25(w:int) -> int =
  let u = w >= 8589934592 ? slt_mask_lo33(w) : w in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d115_d116_seccomp(w:int) -> int
  ensures result >= 0 && result <= 1280300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c115 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c115 != 0 ? 1270000 + c115 * 100 :
    (a3 != a2 ? 1280100 :
    (a2 == a1 ? 1280200 :
    (a1 == w ? 1280300 : 0)));

fn slt_eval_d109_d116_g15(g1:int, g5:int) -> int
  ensures result >= 0 && result <= 1280300
  =
  let p1 = g1 >= 8589934592 ? slt_eval_d109_d114_g1(g1) : 0 in
  p1 != 0 ? p1 : (g5 >= 8589934592 ? slt_eval_d115_d116_seccomp(g5) : 0);

// Slteshka Migration v59 (118 Domains) — Module 62: Compact Flat Landlock, Pledge & Unveil Guard
// Safe overflow-free expansion on 5th scalar g5_8 bits 41..47 (bit 41 = 2199023255552 enables v59; bit 40 = 1099511627776 & bit 48 = 281474976710656 fail-closed -> 99000)
// Domain 117 (1290100..1290300): g5_8 bits 42..44 (landlock_abi_ok, pledge_scope_ok, unveil_path_ok)
// Domain 118 (1300100..1300300): g5_8 bits 45..47 (syscall_deny_hit, rlimit_nproc_ok, tmpfs_noexec_ok)

fn slt_v59_g5_bad(w:int) -> int =
  w < 0 || w > 281474976710655 || (w >= 1099511627776 && w < 2199023255552) ? 1 :
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 || (u >= 16777216 && u < 33554432) ? 1 : 0;

fn slt_v59_u32(w:int) -> int =
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v59_lo25(w:int) -> int =
  let u = slt_v59_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d117_d118_landlock(w:int) -> int
  ensures result >= 0 && result <= 1300300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c117 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c117 != 0 ? 1290000 + c117 * 100 :
    (a3 != a2 ? 1300100 :
    (a2 == a1 ? 1300200 :
    (a1 == w ? 1300300 : 0)));

fn slt_eval_d109_d118_g15(g1:int, g5:int) -> int
  ensures result >= 0 && result <= 1300300
  =
  let p1 = g1 >= 8589934592 ? slt_eval_d109_d114_g1(g1) : 0 in
  let u40 = g5 >= 2199023255552 ? slt_mask_lo41(g5) : g5 in
  let p5 = u40 >= 8589934592 ? slt_eval_d115_d116_seccomp(u40) : 0 in
  p1 != 0 ? p1 : (p5 != 0 ? p5 : (g5 >= 2199023255552 ? slt_eval_d117_d118_landlock(g5) : 0));

// Slteshka Migration v60 (120 Domains, Jubilee) — Module 63: Compact Flat TPM2, HSM & Measured Boot Guard
// Safe overflow-free expansion on 5th scalar g5_8 bits 49..55 (bit 49 = 562949953421312 enables v60; bit 48 = 281474976710656 & bit 56 = 72057594037927936 fail-closed -> 99000)
// Domain 119 (1310100..1310300): g5_8 bits 50..52 (tpm_pcr_ok, hsm_attest_ok, uefi_sb_ok)
// Domain 120 (1320100..1320300): g5_8 bits 53..55 (dbx_revoke_hit, ima_meas_ok, tee_quote_ok)

fn slt_v60_g5_bad(w:int) -> int =
  w < 0 || w > 72057594037927935 || (w >= 281474976710656 && w < 562949953421312) ? 1 :
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  u48 > 281474976710655 || (u48 >= 1099511627776 && u48 < 2199023255552) ? 1 :
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u > 4294967295 || (u >= 16777216 && u < 33554432) ? 1 : 0;

fn slt_v60_u32(w:int) -> int =
  let u48 = w >= 562949953421312 ? slt_mask_lo49(w) : w in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v60_lo25(w:int) -> int =
  let u = slt_v60_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d119_d120_tpm(w:int) -> int
  ensures result >= 0 && result <= 1320300
  =
  let a1 = slt_sub_if(w, 36028797018963968) in
  let a2 = slt_sub_if(a1, 18014398509481984) in
  let a3 = slt_sub_if(a2, 9007199254740992) in
  let a4 = slt_sub_if(a3, 4503599627370496) in
  let a5 = slt_sub_if(a4, 2251799813685248) in
  let c119 = a5 < 1125899906842624 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c119 != 0 ? 1310000 + c119 * 100 :
    (a3 != a2 ? 1320100 :
    (a2 == a1 ? 1320200 :
    (a1 == w ? 1320300 : 0)));

fn slt_eval_d109_d120_g15(g1:int, g5:int) -> int
  ensures result >= 0 && result <= 1320300
  =
  let p1 = g1 >= 8589934592 ? slt_eval_d109_d114_g1(g1) : 0 in
  let u48 = g5 >= 562949953421312 ? slt_mask_lo49(g5) : g5 in
  let u40 = u48 >= 2199023255552 ? slt_mask_lo41(u48) : u48 in
  let p5a = u40 >= 8589934592 ? slt_eval_d115_d116_seccomp(u40) : 0 in
  let p5b = p5a != 0 ? p5a : (u48 >= 2199023255552 ? slt_eval_d117_d118_landlock(u48) : 0) in
  let p5 = p5b != 0 ? p5b : (g5 >= 562949953421312 ? slt_eval_d119_d120_tpm(g5) : 0) in
  p1 != 0 ? p1 : p5;

// Slteshka Migration v61 (122 Domains) — Module 64: Compact Flat SPIFFE/SPIRE, mTLS Pinning & DPoP/PKCE Guard
// Safe overflow-free expansion on 6th scalar g9_12 bits 33..39 (bit 33 = 8589934592 enables v61; bit 32 = 4294967296 & bit 40 = 1099511627776 fail-closed -> 99000)
// Domain 121 (1330100..1330300): g9_12 bits 34..36 (spiffe_svid_ok, mtls_pin_ok, jwks_rot_ok)
// Domain 122 (1340100..1340300): g9_12 bits 37..39 (dpop_replay_hit, oauth_aud_ok, pkce_s256_ok)

fn slt_v61_g9_bad(w:int) -> int =
  w < 0 || w > 1099511627775 || (w >= 4294967296 && w < 8589934592) ? 1 :
  let u = w >= 8589934592 ? slt_mask_lo33(w) : w in
  u > 4294967295 || (u >= 16777216 && u < 33554432) ? 1 : 0;

fn slt_v61_u32(w:int) -> int =
  w >= 8589934592 ? slt_mask_lo33(w) : w;

fn slt_v61_lo25(w:int) -> int =
  let u = w >= 8589934592 ? slt_mask_lo33(w) : w in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d121_d122_spiffe(w:int) -> int
  ensures result >= 0 && result <= 1340300
  =
  let a1 = slt_sub_if(w, 549755813888) in
  let a2 = slt_sub_if(a1, 274877906944) in
  let a3 = slt_sub_if(a2, 137438953472) in
  let a4 = slt_sub_if(a3, 68719476736) in
  let a5 = slt_sub_if(a4, 34359738368) in
  let c121 = a5 < 17179869184 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c121 != 0 ? 1330000 + c121 * 100 :
    (a3 != a2 ? 1340100 :
    (a2 == a1 ? 1340200 :
    (a1 == w ? 1340300 : 0)));

fn slt_eval_d109_d122_g159(g1:int, g5:int, g9:int) -> int
  ensures result >= 0 && result <= 1340300
  =
  let p15 = g1 >= 8589934592 || g5 >= 8589934592 ? slt_eval_d109_d120_g15(g1, g5) : 0 in
  p15 != 0 ? p15 : (g9 >= 8589934592 ? slt_eval_d121_d122_spiffe(g9) : 0);

// Slteshka Migration v62 (124 Domains) — Module 65: Compact Flat eBPF/XDP, kprobe & LSM RingBuf Guard
// Safe overflow-free expansion on 6th scalar g9_12 bits 41..47 (bit 41 = 2199023255552 enables v62; bit 40 = 1099511627776 & bit 48 = 281474976710656 fail-closed -> 99000)
// Domain 123 (1350100..1350300): g9_12 bits 42..44 (ebpf_prog_ok, xdp_drop_ok, kprobe_allow_ok)
// Domain 124 (1360100..1360300): g9_12 bits 45..47 (cgroup_sock_bad, lsm_bprm_ok, ringbuf_sync_ok)

fn slt_v62_g9_bad(w:int) -> int =
  w < 0 || w > 281474976710655 || (w >= 1099511627776 && w < 2199023255552) ? 1 :
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 > 1099511627775 || (u40 >= 4294967296 && u40 < 8589934592) ? 1 :
  let u32 = u40 >= 8589934592 ? slt_mask_lo33(u40) : u40 in
  u32 > 4294967295 || (u32 >= 16777216 && u32 < 33554432) ? 1 : 0;

fn slt_v62_u32(w:int) -> int =
  let u40 = w >= 2199023255552 ? slt_mask_lo41(w) : w in
  u40 >= 8589934592 ? slt_mask_lo33(u40) : u40;

fn slt_v62_lo25(w:int) -> int =
  let u = slt_v62_u32(w) in
  u >= 33554432 ? slt_mask_lo25_u32(u) : u;

fn slt_eval_d123_d124_ebpf(w:int) -> int
  ensures result >= 0 && result <= 1360300
  =
  let a1 = slt_sub_if(w, 140737488355328) in
  let a2 = slt_sub_if(a1, 70368744177664) in
  let a3 = slt_sub_if(a2, 35184372088832) in
  let a4 = slt_sub_if(a3, 17592186044416) in
  let a5 = slt_sub_if(a4, 8796093022208) in
  let c123 = a5 < 4398046511104 ? 1 :
    (a5 == a4 ? 2 :
    (a4 == a3 ? 3 : 0)) in
  c123 != 0 ? 1350000 + c123 * 100 :
    (a3 != a2 ? 1360100 :
    (a2 == a1 ? 1360200 :
    (a1 == w ? 1360300 : 0)));

fn slt_eval_d109_d124_g159(g1:int, g5:int, g9:int) -> int
  ensures result >= 0 && result <= 1360300
  =
  let p15 = g1 >= 8589934592 || g5 >= 8589934592 ? slt_eval_d109_d120_g15(g1, g5) : 0 in
  let g9_u40 = g9 >= 2199023255552 ? slt_mask_lo41(g9) : g9 in
  let p61 = p15 != 0 ? p15 : (g9_u40 >= 8589934592 ? slt_eval_d121_d122_spiffe(g9_u40) : 0) in
  p61 != 0 ? p61 : (g9 >= 2199023255552 ? slt_eval_d123_d124_ebpf(g9) : 0);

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
