  let c0 = wr(s, 8752, (p25aq_ocsp_alert(1, 512, 0, 1, 0)==0) ? 1 : 0) in
  // 810: status_request in ServerHello (forbidden in TLS 1.3) -> unsupported_extension (110)
  let c1 = wr(c0, 8753, (p25aq_ocsp_alert(1, 512, 1, 1, 0)==110) ? 1 : 0) in
  // 811: unoffered status_request -> unsupported_extension (110)
  let c2 = wr(c1, 8754, (p25aq_ocsp_alert(1, 512, 0, 0, 0)==110) ? 1 : 0) in
  // 812: unknown status_type (2) -> illegal_parameter (47)
  let c3 = wr(c2, 8755, (p25aq_ocsp_alert(2, 512, 0, 1, 0)==47) ? 1 : 0) in
  // 813: empty or oversized OCSP resp_len (0, 65536) -> decode_error (50)
  let c4 = wr(c3, 8756, (p25aq_ocsp_alert(1, 0, 0, 1, 0)==50 && p25aq_ocsp_alert(1, 65536, 0, 1, 0)==50) ? 1 : 0) in
  // 814: non-zero OCSP response status (malformed/revoked/tryLater) -> bad_certificate_status_response (115)
  let c5 = wr(c4, 8757, (p25aq_ocsp_alert(1, 256, 0, 1, 2)==115) ? 1 : 0) in
  // 815: valid boundary resp_len=1 and resp_len=65535
  wr(c5, 8758, (p25aq_ocsp_alert(1, 1, 0, 1, 0)==0 && p25aq_ocsp_alert(1, 65535, 0, 1, 0)==0) ? 1 : 0);

// g42b: checks 816..822 -> s[8759..8765] (signed_certificate_timestamp RFC 6962)
fn run_g42b(s:ints) -> ints =
  // 816: valid SCT v1 list (list_len=120, entry_len=118, sct_ver=0)
  let c0 = wr(s, 8759, (p25aq_sct_alert(120, 118, 0, 1, 0)==0) ? 1 : 0) in
  // 817: non-empty SCT extension in ClientHello -> illegal_parameter (47)
  let c1 = wr(c0, 8760, (p25aq_sct_alert(120, 118, 0, 1, 1)==47) ? 1 : 0) in
  // 818: unoffered SCT extension -> unsupported_extension (110)
  let c2 = wr(c1, 8761, (p25aq_sct_alert(120, 118, 0, 0, 0)==110) ? 1 : 0) in
  // 819: invalid list_len (1, 65536) -> decode_error (50)
  let c3 = wr(c2, 8762, (p25aq_sct_alert(1, 1, 0, 1, 0)==50 && p25aq_sct_alert(65536, 128, 0, 1, 0)==50) ? 1 : 0) in
  // 820: invalid entry_len (0, >list_len) -> decode_error (50)
  let c4 = wr(c3, 8763, (p25aq_sct_alert(64, 0, 0, 1, 0)==50 && p25aq_sct_alert(64, 65, 0, 1, 0)==50) ? 1 : 0) in
  // 821: unsupported SCT version (1) -> illegal_parameter (47)
  let c5 = wr(c4, 8764, (p25aq_sct_alert(120, 118, 1, 1, 0)==47) ? 1 : 0) in
  // 822: valid max list_len=65535
  wr(c5, 8765, (p25aq_sct_alert(65535, 120, 0, 1, 0)==0) ? 1 : 0);

// g42c: checks 823..828 -> s[8766..8771] (compress_certificate RFC 8879)
fn run_g42c(s:ints) -> ints =
  // 823: valid zlib(1), brotli(2), zstd(3) compressed Certificate
  let c0 = wr(s, 8766, (p25aq_cc_alert(1, 1, 1024, 2048, 65536)==0 && p25aq_cc_alert(2, 1, 900, 2048, 65536)==0 && p25aq_cc_alert(3, 1, 800, 2048, 65536)==0) ? 1 : 0) in
  // 824: unknown compression algorithm (0, 4) -> illegal_parameter (47)
  let c1 = wr(c0, 8767, (p25aq_cc_alert(0, 1, 1024, 2048, 65536)==47 && p25aq_cc_alert(4, 1, 1024, 2048, 65536)==47) ? 1 : 0) in
  // 825: unoffered compression algorithm -> unsupported_extension (110)
  let c2 = wr(c1, 8768, (p25aq_cc_alert(2, 0, 1024, 2048, 65536)==110) ? 1 : 0) in
  // 826: invalid comp_len (0, 65536) -> decode_error (50)
  let c3 = wr(c2, 8769, (p25aq_cc_alert(2, 1, 0, 1024, 65536)==50 && p25aq_cc_alert(2, 1, 65536, 1024, 65536)==50) ? 1 : 0) in
  // 827: uncompressed length exceeds max_uncomp or is 0 -> illegal_parameter (47)
  let c4 = wr(c3, 8770, (p25aq_cc_alert(2, 1, 512, 0, 65536)==47 && p25aq_cc_alert(2, 1, 512, 65537, 65536)==47) ? 1 : 0) in
  // 828: extreme small-payload expansion ratio (>16x with comp_len<256) -> illegal_parameter (47)
  wr(c4, 8771, (p25aq_cc_alert(2, 1, 100, 2000, 65536)==47) ? 1 : 0);

// p25ar_ee_alert: RFC 8446 s4.3.1 EncryptedExtensions placement, duplicates & bounds
fn p25ar_ee_alert(ee_len:int, has_sh_only_ext:int, has_dup_ext:int, unoffered_ext:int, after_sh:int) -> int =
  (after_sh == 0) ? 10 :
  (ee_len < 0 || ee_len > 65535) ? 50 :
  (has_sh_only_ext != 0) ? 47 :
  (has_dup_ext != 0) ? 47 :
  (unoffered_ext != 0) ? 110 : 0;

// p25ar_pha_alert: RFC 8446 s4.2.6/s4.3.2/s4.6.2 CertificateRequest & post_handshake_auth
fn p25ar_pha_alert(is_pha:int, client_offered_pha:int, ctx_len:int, cert_list_len:int, is_in_flight_hs:int) -> int =
  (is_pha != 0 && client_offered_pha == 0) ? 47 :
  (is_pha != 0 && (ctx_len < 1 || ctx_len > 255)) ? 50 :
  (is_pha == 0 && ctx_len != 0) ? 47 :
  (is_pha != 0 && is_in_flight_hs != 0) ? 10 :
  (cert_list_len < 0 || cert_list_len > 65535) ? 50 : 0;

// p25ar_exp_alert: RFC 8446 s7.5 Exporter & RFC 9001 s8.2 QUIC transport_params bounds
fn p25ar_exp_alert(hs_done:int, label_len:int, out_len:int, hash_len:int, quic_tp_len:int) -> int =
  (hs_done == 0) ? 10 :
  (label_len < 1 || label_len > 255) ? 47 :
  (hash_len != 32 && hash_len != 48) ? 80 :
  (out_len < 1 || out_len > 255 * hash_len) ? 47 :
  (quic_tp_len < 0 || quic_tp_len > 65535) ? 50 : 0;

// g43a: checks 829..835 -> s[8772..8778] (EncryptedExtensions RFC 8446 s4.3.1)
fn run_g43a(s:ints) -> ints =
  // 829: valid empty EE and populated EE after SH
  let c0 = wr(s, 8772, (p25ar_ee_alert(0, 0, 0, 0, 1)==0 && p25ar_ee_alert(256, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 830: EE received before ServerHello -> unexpected_message (10)
  let c1 = wr(c0, 8773, (p25ar_ee_alert(0, 0, 0, 0, 0)==10) ? 1 : 0) in
  // 831: EE length out of range (<0 or >65535) -> decode_error (50)
  let c2 = wr(c1, 8774, (p25ar_ee_alert(0 - 1, 0, 0, 0, 1)==50 && p25ar_ee_alert(65536, 0, 0, 0, 1)==50) ? 1 : 0) in
  // 832: SH-only extension (e.g. key_share/supported_versions) in EE -> illegal_parameter (47)
  let c3 = wr(c2, 8775, (p25ar_ee_alert(32, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 833: duplicate extension in EE -> illegal_parameter (47)
  let c4 = wr(c3, 8776, (p25ar_ee_alert(32, 0, 1, 0, 1)==47) ? 1 : 0) in
  // 834: unoffered extension echoed in EE -> unsupported_extension (110)
  let c5 = wr(c4, 8777, (p25ar_ee_alert(32, 0, 0, 1, 1)==110) ? 1 : 0) in
  // 835: valid max EE len=65535
  wr(c5, 8778, (p25ar_ee_alert(65535, 0, 0, 0, 1)==0) ? 1 : 0);

// g43b: checks 836..842 -> s[8779..8785] (CertificateRequest & post_handshake_auth)
fn run_g43b(s:ints) -> ints =
  // 836: valid in-handshake CertReq (ctx_len=0) and valid PHA CertReq (ctx_len=16)
  let c0 = wr(s, 8779, (p25ar_pha_alert(0, 0, 0, 512, 1)==0 && p25ar_pha_alert(1, 1, 16, 512, 0)==0) ? 1 : 0) in
  // 837: PHA sent when client did not offer post_handshake_auth -> illegal_parameter (47)
  let c1 = wr(c0, 8780, (p25ar_pha_alert(1, 0, 16, 0, 0)==47) ? 1 : 0) in
  // 838: PHA with empty or >255 context -> decode_error (50)
  let c2 = wr(c1, 8781, (p25ar_pha_alert(1, 1, 0, 0, 0)==50 && p25ar_pha_alert(1, 1, 256, 0, 0)==50) ? 1 : 0) in
  // 839: in-handshake CertReq with non-zero context -> illegal_parameter (47)
  let c3 = wr(c2, 8782, (p25ar_pha_alert(0, 1, 4, 0, 1)==47) ? 1 : 0) in
  // 840: PHA received during initial handshake -> unexpected_message (10)
  let c4 = wr(c3, 8783, (p25ar_pha_alert(1, 1, 16, 0, 1)==10) ? 1 : 0) in
  // 841: cert_list_len out of range (<0 or >65535) -> decode_error (50)
  let c5 = wr(c4, 8784, (p25ar_pha_alert(1, 1, 16, 0 - 1, 0)==50 && p25ar_pha_alert(1, 1, 16, 65536, 0)==50) ? 1 : 0) in
  // 842: valid empty client Certificate list (cert_list_len=0) in PHA
  wr(c5, 8785, (p25ar_pha_alert(1, 1, 1, 0, 0)==0) ? 1 : 0);

// g43c: checks 843..848 -> s[8786..8791] (TLS 1.3 Exporter & QUIC transport_params)
fn run_g43c(s:ints) -> ints =
  // 843: valid SHA-256 exporter (out_len=32, max 255*32=8160) & QUIC tp
  let c0 = wr(s, 8786, (p25ar_exp_alert(1, 12, 32, 32, 64)==0 && p25ar_exp_alert(1, 255, 8160, 32, 0)==0) ? 1 : 0) in
  // 844: valid SHA-384 exporter (max 255*48=12240)
  let c1 = wr(c0, 8787, (p25ar_exp_alert(1, 16, 12240, 48, 128)==0) ? 1 : 0) in
  // 845: exporter called before handshake complete -> unexpected_message (10)
  let c2 = wr(c1, 8788, (p25ar_exp_alert(0, 12, 32, 32, 0)==10) ? 1 : 0) in
  // 846: label_len out of range (0, 256) -> illegal_parameter (47)
  let c3 = wr(c2, 8789, (p25ar_exp_alert(1, 0, 32, 32, 0)==47 && p25ar_exp_alert(1, 256, 32, 32, 0)==47) ? 1 : 0) in
  // 847: invalid out_len (0, 8161 for SHA-256) or bad hash_len (20) -> alerts 47 / 80
  let c4 = wr(c3, 8790, (p25ar_exp_alert(1, 12, 0, 32, 0)==47 && p25ar_exp_alert(1, 12, 8161, 32, 0)==47 && p25ar_exp_alert(1, 12, 32, 20, 0)==80) ? 1 : 0) in
  // 848: QUIC transport_params length out of bounds (<0 or >65535) -> decode_error (50)
  wr(c4, 8791, (p25ar_exp_alert(1, 12, 32, 32, 0 - 1)==50 && p25ar_exp_alert(1, 12, 32, 32, 65536)==50) ? 1 : 0);

// p25as_ccs_alert: RFC 8446 s5 / App D.4 ChangeCipherSpec middlebox compat guard
fn p25as_ccs_alert(ccs_len:int, ccs_byte:int, ccs_count:int, hs_done:int, in_early:int) -> int =
  (hs_done != 0) ? 10 :
  (in_early != 0) ? 10 :
  (ccs_len != 1) ? 50 :
  (ccs_byte != 1) ? 47 :
  (ccs_count > 1) ? 10 : 0;

// p25as_cs_alert: RFC 8446 App B.4 cipher suite & AEAD key/iv/tag length invariants
fn p25as_cs_alert(cs:int, key_len:int, iv_len:int, tag_len:int, offered:int) -> int =
  (cs != 4865 && cs != 4866 && cs != 4867 && cs != 4868 && cs != 4869) ? 47 :
  (offered == 0) ? 47 :
  ((cs == 4865 || cs == 4868 || cs == 4869) && key_len != 16) ? 80 :
  ((cs == 4866 || cs == 4867) && key_len != 32) ? 80 :
  (iv_len != 12) ? 80 :
  (cs == 4869 && tag_len != 8) ? 80 :
  (cs != 4869 && tag_len != 16) ? 80 : 0;

// p25as_ch2_alert: RFC 8446 s4.1.2/s4.1.3/s4.1.4 HRR sentinel & ClientHello2 stability
fn p25as_ch2_alert(hrr_magic_ok:int, legacy_sid_match:int, cs_match:int, random_match:int, ch2_len_ok:int) -> int =
  (hrr_magic_ok == 0) ? 47 :
  (legacy_sid_match == 0) ? 47 :
  (cs_match == 0) ? 47 :
  (random_match == 0) ? 47 :
  (ch2_len_ok == 0) ? 50 : 0;

// g44a: checks 849..855 -> s[8792..8798] (ChangeCipherSpec App D.4)
fn run_g44a(s:ints) -> ints =
  // 849: valid single compat CCS (len=1, byte=0x01, count=1) during handshake
  let c0 = wr(s, 8792, (p25as_ccs_alert(1, 1, 1, 0, 0)==0) ? 1 : 0) in
  // 850: CCS after handshake finished -> unexpected_message (10)
  let c1 = wr(c0, 8793, (p25as_ccs_alert(1, 1, 1, 1, 0)==10) ? 1 : 0) in
  // 851: CCS inside early_data flight -> unexpected_message (10)
  let c2 = wr(c1, 8794, (p25as_ccs_alert(1, 1, 1, 0, 1)==10) ? 1 : 0) in
  // 852: malformed CCS length (0, 2) -> decode_error (50)
  let c3 = wr(c2, 8795, (p25as_ccs_alert(0, 1, 1, 0, 0)==50 && p25as_ccs_alert(2, 1, 1, 0, 0)==50) ? 1 : 0) in
  // 853: invalid CCS payload byte (0, 2) -> illegal_parameter (47)
  let c4 = wr(c3, 8796, (p25as_ccs_alert(1, 0, 1, 0, 0)==47 && p25as_ccs_alert(1, 2, 1, 0, 0)==47) ? 1 : 0) in
  // 854: duplicate CCS in handshake (count=2) -> unexpected_message (10)
  let c5 = wr(c4, 8797, (p25as_ccs_alert(1, 1, 2, 0, 0)==10) ? 1 : 0) in
  // 855: zero CCS (count=0) is valid
  wr(c5, 8798, (p25as_ccs_alert(1, 1, 0, 0, 0)==0) ? 1 : 0);

// g44b: checks 856..862 -> s[8799..8805] (TLS 1.3 cipher suites & AEAD params)
fn run_g44b(s:ints) -> ints =
  // 856: valid AES-128-GCM (0x1301=4865) & AES-256-GCM (0x1302=4866)
  let c0 = wr(s, 8799, (p25as_cs_alert(4865, 16, 12, 16, 1)==0 && p25as_cs_alert(4866, 32, 12, 16, 1)==0) ? 1 : 0) in
  // 857: valid ChaCha20-Poly1305 (0x1303=4867) & AES-128-CCM-8 (0x1305=4869)
  let c1 = wr(c0, 8800, (p25as_cs_alert(4867, 32, 12, 16, 1)==0 && p25as_cs_alert(4869, 16, 12, 8, 1)==0) ? 1 : 0) in
  // 858: legacy TLS 1.2 cipher suite (0xC02F=49199) rejected -> illegal_parameter (47)
  let c2 = wr(c1, 8801, (p25as_cs_alert(49199, 16, 12, 16, 1)==47) ? 1 : 0) in
  // 859: unoffered TLS 1.3 cipher suite -> illegal_parameter (47)
  let c3 = wr(c2, 8802, (p25as_cs_alert(4866, 32, 12, 16, 0)==47) ? 1 : 0) in
  // 860: wrong key length for AES-128-GCM (32) or AES-256-GCM (16) -> internal_error (80)
  let c4 = wr(c3, 8803, (p25as_cs_alert(4865, 32, 12, 16, 1)==80 && p25as_cs_alert(4866, 16, 12, 16, 1)==80) ? 1 : 0) in
  // 861: wrong nonce/IV length (8, 16) -> internal_error (80)
  let c5 = wr(c4, 8804, (p25as_cs_alert(4865, 16, 8, 16, 1)==80 && p25as_cs_alert(4867, 32, 16, 16, 1)==80) ? 1 : 0) in
  // 862: wrong AEAD tag length for CCM-8 (16) or GCM (8) -> internal_error (80)
  wr(c5, 8805, (p25as_cs_alert(4869, 16, 12, 16, 1)==80 && p25as_cs_alert(4865, 16, 12, 8, 1)==80) ? 1 : 0);

// g44c: checks 863..868 -> s[8806..8811] (HRR sentinel & ClientHello2 stability)
fn run_g44c(s:ints) -> ints =
  // 863: valid HRR sentinel and stable ClientHello2
  let c0 = wr(s, 8806, (p25as_ch2_alert(1, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 864: missing/bad HRR SHA-256 sentinel -> illegal_parameter (47)
  let c1 = wr(c0, 8807, (p25as_ch2_alert(0, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 865: legacy_session_id_echo mutated in CH2 -> illegal_parameter (47)
  let c2 = wr(c1, 8808, (p25as_ch2_alert(1, 0, 1, 1, 1)==47) ? 1 : 0) in
  // 866: cipher_suites mutated in CH2 -> illegal_parameter (47)
  let c3 = wr(c2, 8809, (p25as_ch2_alert(1, 1, 0, 1, 1)==47) ? 1 : 0) in
  // 867: client random mutated in CH2 -> illegal_parameter (47)
  let c4 = wr(c3, 8810, (p25as_ch2_alert(1, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 868: malformed CH2 length -> decode_error (50)
  wr(c4, 8811, (p25as_ch2_alert(1, 1, 1, 1, 0)==50) ? 1 : 0);

// p25at_ku_ratchet_alert: RFC 8446 s4.6.3/s7.2 KeyUpdate generation & post-close write guard
fn p25at_ku_ratchet_alert(ku_gen:int, max_ku_gen:int, req_val:int, closed:int, peer_reply_pending:int) -> int =
  (closed != 0) ? 10 :
  (req_val != 0 && req_val != 1) ? 47 :
  (ku_gen < 0 || ku_gen > max_ku_gen) ? 80 :
  (peer_reply_pending != 0 && req_val == 1) ? 10 : 0;

// p25at_nst_alert: RFC 8446 s4.6.1/s4.2.10 NewSessionTicket nonce & ticket bounds
fn p25at_nst_alert(nonce_len:int, dup_nonce:int, ticket_len:int, lifetime:int, max_ed:int) -> int =
  (nonce_len < 0 || nonce_len > 255) ? 50 :
  (dup_nonce != 0) ? 47 :
  (ticket_len < 1 || ticket_len > 65535) ? 50 :
  (lifetime < 0 || lifetime > 604800) ? 47 :
  (max_ed < 0 || max_ed > 65536) ? 47 : 0;

// p25at_inner_alert: RFC 8446 s5.2/s5.4 TLSInnerPlaintext unpadding & content_type scan
fn p25at_inner_alert(pt_len:int, all_zero:int, inner_ctype:int, pad_len:int, max_pt:int) -> int =
  (pt_len < 1 || pt_len > max_pt) ? 22 :
  (all_zero != 0) ? 10 :
  (inner_ctype != 21 && inner_ctype != 22 && inner_ctype != 23) ? 10 :
  (pad_len < 0 || pad_len >= pt_len) ? 50 : 0;

// g45a: checks 869..875 -> s[8812..8818] (KeyUpdate ratchet & post-close guard)
fn run_g45a(s:ints) -> ints =
  // 869: valid KeyUpdate gen=0..64, request_update=0/1
  let c0 = wr(s, 8812, (p25at_ku_ratchet_alert(0, 64, 0, 0, 0)==0 && p25at_ku_ratchet_alert(64, 64, 1, 0, 0)==0) ? 1 : 0) in
  // 870: KeyUpdate after close_notify -> unexpected_message (10)
  let c1 = wr(c0, 8813, (p25at_ku_ratchet_alert(1, 64, 0, 1, 0)==10) ? 1 : 0) in
  // 871: invalid request_update (2, -1) -> illegal_parameter (47)
  let c2 = wr(c1, 8814, (p25at_ku_ratchet_alert(1, 64, 2, 0, 0)==47 && p25at_ku_ratchet_alert(1, 64, 0 - 1, 0, 0)==47) ? 1 : 0) in
  // 872: KeyUpdate generation exceeded (>64 or <0) -> internal_error (80)
  let c3 = wr(c2, 8815, (p25at_ku_ratchet_alert(65, 64, 0, 0, 0)==80 && p25at_ku_ratchet_alert(0 - 1, 64, 0, 0, 0)==80) ? 1 : 0) in
  // 873: nested update_requested while reply pending -> unexpected_message (10)
  let c4 = wr(c3, 8816, (p25at_ku_ratchet_alert(2, 64, 1, 0, 1)==10) ? 1 : 0) in
  // 874: non-requesting KeyUpdate allowed while reply pending
  let c5 = wr(c4, 8817, (p25at_ku_ratchet_alert(2, 64, 0, 0, 1)==0) ? 1 : 0) in
  // 875: boundary gen=1 with max_ku_gen=1
  wr(c5, 8818, (p25at_ku_ratchet_alert(1, 1, 0, 0, 0)==0) ? 1 : 0);

// g45b: checks 876..882 -> s[8819..8825] (NewSessionTicket nonce & bounds)
fn run_g45b(s:ints) -> ints =
  // 876: valid NST (nonce_len=8, ticket_len=256, lifetime=86400, max_ed=16384)
  let c0 = wr(s, 8819, (p25at_nst_alert(8, 0, 256, 86400, 16384)==0) ? 1 : 0) in
  // 877: invalid nonce_len (<0 or >255) -> decode_error (50)
  let c1 = wr(c0, 8820, (p25at_nst_alert(0 - 1, 0, 256, 3600, 0)==50 && p25at_nst_alert(256, 0, 256, 3600, 0)==50) ? 1 : 0) in
  // 878: duplicate ticket_nonce on same connection -> illegal_parameter (47)
  let c2 = wr(c1, 8821, (p25at_nst_alert(8, 1, 256, 3600, 0)==47) ? 1 : 0) in
  // 879: ticket_len out of range (0, 65536) -> decode_error (50)
  let c3 = wr(c2, 8822, (p25at_nst_alert(8, 0, 0, 3600, 0)==50 && p25at_nst_alert(8, 0, 65536, 3600, 0)==50) ? 1 : 0) in
  // 880: lifetime out of range (<0 or >604800) -> illegal_parameter (47)
  let c4 = wr(c3, 8823, (p25at_nst_alert(8, 0, 256, 0 - 1, 0)==47 && p25at_nst_alert(8, 0, 256, 604801, 0)==47) ? 1 : 0) in
  // 881: max_early_data_size out of range (<0 or >65536) -> illegal_parameter (47)
  let c5 = wr(c4, 8824, (p25at_nst_alert(8, 0, 256, 3600, 0 - 1)==47 && p25at_nst_alert(8, 0, 256, 3600, 65537)==47) ? 1 : 0) in
  // 882: valid zero-length nonce and lifetime=0 ticket purge
  wr(c5, 8825, (p25at_nst_alert(0, 0, 1, 0, 0)==0) ? 1 : 0);

// g45c: checks 883..888 -> s[8826..8831] (TLSInnerPlaintext unpadding)
fn run_g45c(s:ints) -> ints =
  // 883: valid appdata inner record (pt_len=128, pad_len=16, inner=23)
  let c0 = wr(s, 8826, (p25at_inner_alert(128, 0, 23, 16, 16385)==0 && p25at_inner_alert(16385, 0, 23, 0, 16385)==0) ? 1 : 0) in
  // 884: pt_len out of range (0 or >max_pt) -> record_overflow (22)
  let c1 = wr(c0, 8827, (p25at_inner_alert(0, 0, 23, 0, 16385)==22 && p25at_inner_alert(16386, 0, 23, 0, 16385)==22) ? 1 : 0) in
  // 885: all-zero TLSInnerPlaintext (no content type byte) -> unexpected_message (10)
  let c2 = wr(c1, 8828, (p25at_inner_alert(16, 1, 0, 16, 16385)==10) ? 1 : 0) in
  // 886: invalid inner content_type (20 CCS, 24 unknown) -> unexpected_message (10)
  let c3 = wr(c2, 8829, (p25at_inner_alert(16, 0, 20, 0, 16385)==10 && p25at_inner_alert(16, 0, 24, 0, 16385)==10) ? 1 : 0) in
  // 887: invalid pad_len (<0 or >=pt_len) -> decode_error (50)
  let c4 = wr(c3, 8830, (p25at_inner_alert(16, 0, 23, 0 - 1, 16385)==50 && p25at_inner_alert(16, 0, 23, 16, 16385)==50) ? 1 : 0) in
  // 888: valid zero-length alert/handshake inner record (pt_len=1, pad_len=0, inner=21/22)
  wr(c4, 8831, (p25at_inner_alert(1, 0, 21, 0, 16385)==0 && p25at_inner_alert(1, 0, 22, 0, 16385)==0) ? 1 : 0);

// p25au_eoed_alert: RFC 8446 s4.5/s7.1 EndOfEarlyData ordering & post-EOED guard
fn p25au_eoed_alert(early_accepted:int, eoed_len:int, eoed_count:int, after_server_fin:int, data_after_eoed:int) -> int =
  (early_accepted == 0) ? 10 :
  (eoed_len != 0) ? 50 :
  (eoed_count > 1) ? 10 :
  (after_server_fin == 0) ? 10 :
  (data_after_eoed != 0) ? 10 : 0;

// p25au_cert_alert: RFC 8446 s4.4.2 Certificate chain depth, ctx & entry bounds
fn p25au_cert_alert(chain_depth:int, cert_type:int, entry_len:int, bad_ext:int, time_ok:int) -> int =
  (cert_type != 0 && cert_type != 2) ? 43 :
  (chain_depth < 1 || chain_depth > 16) ? 48 :
  (entry_len < 1 || entry_len > 65535) ? 50 :
  (bad_ext != 0) ? 110 :
  (time_ok == 0) ? 45 : 0;

// p25au_legacy_ext_alert: RFC 8446 s4.1.2/s4.2 legacy extension rejection in TLS 1.3
fn p25au_legacy_ext_alert(has_reneg:int, has_heartbeat:int, has_legacy_ticket:int, has_npn:int, has_comp_meth:int) -> int =
  (has_reneg != 0) ? 47 :
  (has_heartbeat != 0) ? 47 :
  (has_legacy_ticket != 0) ? 47 :
  (has_npn != 0) ? 110 :
  (has_comp_meth != 0) ? 47 : 0;

// g46a: checks 889..895 -> s[8832..8838] (EndOfEarlyData RFC 8446 s4.5)
fn run_g46a(s:ints) -> ints =
  // 889: valid EOED after server Finished when early_data accepted
  let c0 = wr(s, 8832, (p25au_eoed_alert(1, 0, 1, 1, 0)==0) ? 1 : 0) in
  // 890: EOED sent when early_data was not accepted -> unexpected_message (10)
  let c1 = wr(c0, 8833, (p25au_eoed_alert(0, 0, 1, 1, 0)==10) ? 1 : 0) in
  // 891: non-empty EOED payload -> decode_error (50)
  let c2 = wr(c1, 8834, (p25au_eoed_alert(1, 1, 1, 1, 0)==50 && p25au_eoed_alert(1, 0 - 1, 1, 1, 0)==50) ? 1 : 0) in
  // 892: duplicate EOED -> unexpected_message (10)
  let c3 = wr(c2, 8835, (p25au_eoed_alert(1, 0, 2, 1, 0)==10) ? 1 : 0) in
  // 893: EOED before server Finished -> unexpected_message (10)
  let c4 = wr(c3, 8836, (p25au_eoed_alert(1, 0, 1, 0, 0)==10) ? 1 : 0) in
  // 894: 0-RTT early_data record arriving after EOED -> unexpected_message (10)
  let c5 = wr(c4, 8837, (p25au_eoed_alert(1, 0, 1, 1, 1)==10) ? 1 : 0) in
  // 895: valid EOED count=0 before client finishes early flight
  wr(c5, 8838, (p25au_eoed_alert(1, 0, 0, 1, 0)==0) ? 1 : 0);

// g46b: checks 896..902 -> s[8839..8845] (Certificate chain bounds RFC 8446 s4.4.2)
fn run_g46b(s:ints) -> ints =
  // 896: valid X.509 (0) and RPK (2) single-cert chain
  let c0 = wr(s, 8839, (p25au_cert_alert(1, 0, 1024, 0, 1)==0 && p25au_cert_alert(1, 2, 256, 0, 1)==0) ? 1 : 0) in
  // 897: unsupported cert_type (1 OpenPGP) -> unsupported_certificate (43)
  let c1 = wr(c0, 8840, (p25au_cert_alert(1, 1, 512, 0, 1)==43) ? 1 : 0) in
  // 898: chain_depth out of bounds (0, 17) -> unknown_ca (48)
  let c2 = wr(c1, 8841, (p25au_cert_alert(0, 0, 512, 0, 1)==48 && p25au_cert_alert(17, 0, 512, 0, 1)==48) ? 1 : 0) in
  // 899: cert entry_len out of bounds (0, 65536) -> decode_error (50)
  let c3 = wr(c2, 8842, (p25au_cert_alert(1, 0, 0, 0, 1)==50 && p25au_cert_alert(1, 0, 65536, 0, 1)==50) ? 1 : 0) in
  // 900: forbidden extension in CertificateEntry -> unsupported_extension (110)
  let c4 = wr(c3, 8843, (p25au_cert_alert(2, 0, 1024, 1, 1)==110) ? 1 : 0) in
  // 901: expired or not-yet-valid certificate -> certificate_expired (45)
  let c5 = wr(c4, 8844, (p25au_cert_alert(2, 0, 1024, 0, 0)==45) ? 1 : 0) in
  // 902: valid max chain_depth=16
  wr(c5, 8845, (p25au_cert_alert(16, 0, 65535, 0, 1)==0) ? 1 : 0);

// g46c: checks 903..908 -> s[8846..8851] (Legacy extension prohibitions in TLS 1.3)
fn run_g46c(s:ints) -> ints =
  // 903: clean TLS 1.3 CH with no legacy extensions
  let c0 = wr(s, 8846, (p25au_legacy_ext_alert(0, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 904: renegotiation_info negotiated in TLS 1.3 -> illegal_parameter (47)
  let c1 = wr(c0, 8847, (p25au_legacy_ext_alert(1, 0, 0, 0, 0)==47) ? 1 : 0) in
  // 905: RFC 6520 heartbeat forbidden in TLS 1.3 -> illegal_parameter (47)
  let c2 = wr(c1, 8848, (p25au_legacy_ext_alert(0, 1, 0, 0, 0)==47) ? 1 : 0) in
  // 906: legacy RFC 5077 session_ticket extension -> illegal_parameter (47)
  let c3 = wr(c2, 8849, (p25au_legacy_ext_alert(0, 0, 1, 0, 0)==47) ? 1 : 0) in
  // 907: deprecated NPN extension -> unsupported_extension (110)
  let c4 = wr(c3, 8850, (p25au_legacy_ext_alert(0, 0, 0, 1, 0)==110) ? 1 : 0) in
  // 908: non-null legacy compression_methods -> illegal_parameter (47)
  wr(c4, 8851, (p25au_legacy_ext_alert(0, 0, 0, 0, 1)==47) ? 1 : 0);

// p25av_replay_alert: RFC 8446 s4.2.11/s8.2 0-RTT anti-replay cache & skew guard
fn p25av_replay_alert(is_0rtt:int, ticket_seen:int, cache_full:int, age_diff_ms:int, binder_valid:int) -> int =
  (is_0rtt == 0) ? 0 :
  (binder_valid == 0) ? 51 :
  (ticket_seen != 0) ? 47 :
  (cache_full != 0) ? 80 :
  (age_diff_ms < 0 - 10000 || age_diff_ms > 10000) ? 47 : 0;

// p25av_mfl_alert: RFC 6066 s4 max_fragment_length negotiated bounds
fn p25av_mfl_alert(mfl_code:int, pt_len:int, in_sh_and_ee:int, mfl_mismatch:int, has_rsl:int) -> int =
  (has_rsl != 0) ? 47 :
  (in_sh_and_ee != 0) ? 47 :
  (mfl_mismatch != 0) ? 47 :
  (mfl_code < 1 || mfl_code > 4) ? 47 :
  (mfl_code == 1 && pt_len > 512) ? 22 :
  (mfl_code == 2 && pt_len > 1024) ? 22 :
  (mfl_code == 3 && pt_len > 2048) ? 22 :
  (mfl_code == 4 && pt_len > 4096) ? 22 : 0;

// p25av_dc_alert: RFC 9345 delegated_credentials TTL, usage & algorithm invariants
fn p25av_dc_alert(ttl_sec:int, key_usage_ok:int, expected_alg_ok:int, offered:int, sig_ok:int) -> int =
  (offered == 0) ? 110 :
  (ttl_sec < 1 || ttl_sec > 604800) ? 47 :
  (key_usage_ok == 0) ? 42 :
  (expected_alg_ok == 0) ? 47 :
  (sig_ok == 0) ? 51 : 0;

// g47a: checks 909..915 -> s[8852..8858] (0-RTT anti-replay cache)
fn run_g47a(s:ints) -> ints =
  // 909: valid non-0-RTT bypass and valid 0-RTT fresh ticket
  let c0 = wr(s, 8852, (p25av_replay_alert(0, 1, 1, 99999, 0)==0 && p25av_replay_alert(1, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 910: invalid 0-RTT binder -> decrypt_error (51)
  let c1 = wr(c0, 8853, (p25av_replay_alert(1, 0, 0, 0, 0)==51) ? 1 : 0) in
  // 911: replayed ticket detected in anti-replay cache -> illegal_parameter (47)
  let c2 = wr(c1, 8854, (p25av_replay_alert(1, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 912: anti-replay cache saturated (fail-closed) -> internal_error (80)
  let c3 = wr(c2, 8855, (p25av_replay_alert(1, 0, 1, 0, 1)==80) ? 1 : 0) in
  // 913: positive ticket age skew >10s -> illegal_parameter (47)
  let c4 = wr(c3, 8856, (p25av_replay_alert(1, 0, 0, 10001, 1)==47) ? 1 : 0) in
  // 914: negative ticket age skew <-10s -> illegal_parameter (47)
  let c5 = wr(c4, 8857, (p25av_replay_alert(1, 0, 0, 0 - 10001, 1)==47) ? 1 : 0) in
  // 915: exact boundary skews +10000ms and -10000ms allowed
  wr(c5, 8858, (p25av_replay_alert(1, 0, 0, 10000, 1)==0 && p25av_replay_alert(1, 0, 0, 0 - 10000, 1)==0) ? 1 : 0);

// g47b: checks 916..922 -> s[8859..8865] (max_fragment_length RFC 6066 s4)
fn run_g47b(s:ints) -> ints =
  // 916: valid MFL codes 1..4 at exact byte limits
  let c0 = wr(s, 8859, (p25av_mfl_alert(1, 512, 0, 0, 0)==0 && p25av_mfl_alert(2, 1024, 0, 0, 0)==0 && p25av_mfl_alert(3, 2048, 0, 0, 0)==0 && p25av_mfl_alert(4, 4096, 0, 0, 0)==0) ? 1 : 0) in
  // 917: MFL + RSL coexistence forbidden -> illegal_parameter (47)
  let c1 = wr(c0, 8860, (p25av_mfl_alert(2, 512, 0, 0, 1)==47) ? 1 : 0) in
  // 918: MFL duplicated in SH and EE -> illegal_parameter (47)
  let c2 = wr(c1, 8861, (p25av_mfl_alert(2, 512, 1, 0, 0)==47) ? 1 : 0) in
  // 919: server MFL code mismatches client request -> illegal_parameter (47)
  let c3 = wr(c2, 8862, (p25av_mfl_alert(2, 512, 0, 1, 0)==47) ? 1 : 0) in
  // 920: out-of-range MFL code (0, 5) -> illegal_parameter (47)
  let c4 = wr(c3, 8863, (p25av_mfl_alert(0, 512, 0, 0, 0)==47 && p25av_mfl_alert(5, 512, 0, 0, 0)==47) ? 1 : 0) in
  // 921: plaintext exceeds MFL=1 (513) or MFL=2 (1025) -> record_overflow (22)
  let c5 = wr(c4, 8864, (p25av_mfl_alert(1, 513, 0, 0, 0)==22 && p25av_mfl_alert(2, 1025, 0, 0, 0)==22) ? 1 : 0) in
  // 922: plaintext exceeds MFL=3 (2049) or MFL=4 (4097) -> record_overflow (22)
  wr(c5, 8865, (p25av_mfl_alert(3, 2049, 0, 0, 0)==22 && p25av_mfl_alert(4, 4097, 0, 0, 0)==22) ? 1 : 0);

// g47c: checks 923..928 -> s[8866..8871] (delegated_credentials RFC 9345)
fn run_g47c(s:ints) -> ints =
  // 923: valid DC (TTL=1 and max 604800s=7d)
  let c0 = wr(s, 8866, (p25av_dc_alert(1, 1, 1, 1, 1)==0 && p25av_dc_alert(604800, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 924: unoffered delegated_credentials -> unsupported_extension (110)
  let c1 = wr(c0, 8867, (p25av_dc_alert(3600, 1, 1, 0, 1)==110) ? 1 : 0) in
  // 925: invalid DC TTL (0, 604801) -> illegal_parameter (47)
  let c2 = wr(c1, 8868, (p25av_dc_alert(0, 1, 1, 1, 1)==47 && p25av_dc_alert(604801, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 926: missing delegationUsage extension / keyUsage -> bad_certificate (42)
  let c3 = wr(c2, 8869, (p25av_dc_alert(3600, 0, 1, 1, 1)==42) ? 1 : 0) in
  // 927: expected_cert_verify_algorithm mismatch -> illegal_parameter (47)
  let c4 = wr(c3, 8870, (p25av_dc_alert(3600, 1, 0, 1, 1)==47) ? 1 : 0) in
  // 928: invalid DC signature -> decrypt_error (51)
  wr(c4, 8871, (p25av_dc_alert(3600, 1, 1, 1, 0)==51) ? 1 : 0);

fn finalize_summary(s:ints) -> ints =
  let s1 = wr(wr(wr(s, 7937, 0), 7938, 928), 7939, 0) in
  let s2 = iterate(sum_step, 928, s1) in
  let passed = rd(s2, 7937) in
  let lf = rd(s2, 7939) in
  let s3 = wr(s2, 7936, (passed == 928 && lf == 0) ? 1 : 0) in
  let s4 = group_all_ok_run(s3, 1, 16, 7940) in
  let s5 = group_all_ok_run(s4, 17, 16, 7941) in
  let s6 = group_all_ok_run(s5, 33, 16, 7942) in
  let s7 = group_all_ok_run(s6, 49, 16, 9216) in
  let s8 = group_all_ok_run(s7, 65, 24, 9217) in
  let s9 = group_all_ok_run(s8, 89, 20, 9218) in
  let s10 = group_all_ok_run(s9, 109, 20, 9219) in
  let s11 = group_all_ok_run(s10, 129, 20, 9220) in
  let s12 = group_all_ok_run(s11, 149, 20, 9221) in
  let s13 = group_all_ok_run(s12, 169, 20, 9222) in
  let s14 = group_all_ok_run(s13, 189, 20, 9223) in
  let s15 = group_all_ok_run(s14, 209, 20, 9224) in
  let s16 = group_all_ok_run(s15, 229, 20, 9225) in
  let s17 = group_all_ok_run(s16, 249, 20, 9226) in
  let s18 = group_all_ok_run(s17, 269, 20, 9227) in
  let s19 = group_all_ok_run(s18, 289, 20, 9228) in
  let s20 = group_all_ok_run(s19, 309, 20, 9229) in
  let s21 = group_all_ok_run(s20, 329, 20, 9230) in
  let s22 = group_all_ok_run(s21, 349, 20, 9231) in
  let s23 = group_all_ok_run(s22, 369, 20, 9232) in
  let s24 = group_all_ok_run(s23, 389, 20, 9233) in
  let s25 = group_all_ok_run(s24, 409, 20, 9234) in
  let s26 = group_all_ok_run(s25, 429, 20, 9235) in
  let s27 = group_all_ok_run(s26, 449, 20, 9236) in
  let s28 = group_all_ok_run(s27, 469, 20, 9237) in
  let s29 = group_all_ok_run(s28, 489, 20, 9238) in
  let s30 = group_all_ok_run(s29, 509, 20, 9239) in
  let s31 = group_all_ok_run(s30, 529, 20, 9240) in
  let s32 = group_all_ok_run(s31, 549, 20, 9241) in
  let s33 = group_all_ok_run(s32, 569, 20, 9242) in
  let s34 = group_all_ok_run(s33, 589, 20, 9243) in
  let s35 = group_all_ok_run(s34, 609, 20, 9244) in
  let s36 = group_all_ok_run(s35, 629, 20, 9245) in
  let s37 = group_all_ok_run(s36, 649, 20, 9246) in
  let s38 = group_all_ok_run(s37, 669, 20, 9247) in
  let s39 = group_all_ok_run(s38, 689, 20, 9248) in
  let s40 = group_all_ok_run(s39, 709, 20, 9249) in
  let s41 = group_all_ok_run(s40, 729, 20, 9250) in
  let s42 = group_all_ok_run(s41, 749, 20, 9251) in
  let s43 = group_all_ok_run(s42, 769, 20, 9252) in
  let s44 = group_all_ok_run(s43, 789, 20, 9253) in
  let s45 = group_all_ok_run(s44, 809, 20, 9254) in
  let s46 = group_all_ok_run(s45, 829, 20, 9255) in
  let s47 = group_all_ok_run(s46, 849, 20, 9256) in
  let s48 = group_all_ok_run(s47, 869, 20, 9257) in
  let s49 = group_all_ok_run(s48, 889, 20, 9258) in
  let s50 = group_all_ok_run(s49, 909, 20, 9259) in
  wr(s50, 7943, 1412510567); // 0x54313367 "T13g"

fn main(s:ints) -> ints =
  let z = zero_range(s, 7936, 1344) in
  let a = run_g1(z) in
  let b = run_g2b(run_g2a(a)) in
  let c = run_g3b(run_g3a(b)) in
  let d = run_g4b(run_g4a(c)) in
  let e = run_g5b(run_g5a(d)) in
  let f = run_g6c(run_g6b(run_g6a(e))) in
  let g = run_g7c(run_g7b(run_g7a(f))) in
  let h = run_g8c(run_g8b(run_g8a(g))) in
  let k = run_g9c(run_g9b(run_g9a(h))) in
  let m = run_g10c(run_g10b(run_g10a(k))) in
  let n = run_g11c(run_g11b(run_g11a(m))) in
  let p = run_g12c(run_g12b(run_g12a(n))) in
  let q = run_g13c(run_g13b(run_g13a(p))) in
  let r = run_g14c(run_g14b(run_g14a(q))) in
  let t = run_g15c(run_g15b(run_g15a(r))) in
  let u = run_g16c(run_g16b(run_g16a(t))) in
  let v = run_g17c(run_g17b(run_g17a(u))) in
  let w = run_g18c(run_g18b(run_g18a(v))) in
  let x = run_g19c(run_g19b(run_g19a(w))) in
  let y = run_g20c(run_g20b(run_g20a(x))) in
  let z1 = run_g21c(run_g21b(run_g21a(y))) in
  let z2 = run_g22c(run_g22b(run_g22a(z1))) in
  let z3 = run_g23c(run_g23b(run_g23a(z2))) in
  let z4 = run_g24c(run_g24b(run_g24a(z3))) in
  let z5 = run_g25c(run_g25b(run_g25a(z4))) in
  let z6 = run_g26c(run_g26b(run_g26a(z5))) in
  let z7 = run_g27c(run_g27b(run_g27a(z6))) in
  let z8 = run_g28c(run_g28b(run_g28a(z7))) in
  let z9 = run_g29c(run_g29b(run_g29a(z8))) in
  let z10 = run_g30c(run_g30b(run_g30a(z9))) in
  let z11 = run_g31c(run_g31b(run_g31a(z10))) in
  let z12 = run_g32c(run_g32b(run_g32a(z11))) in
  let z13 = run_g33c(run_g33b(run_g33a(z12))) in
  let z14 = run_g34c(run_g34b(run_g34a(z13))) in
  let z15 = run_g35c(run_g35b(run_g35a(z14))) in
  let z16 = run_g36c(run_g36b(run_g36a(z15))) in
  let z17 = run_g37c(run_g37b(run_g37a(z16))) in
  let z18 = run_g38c(run_g38b(run_g38a(z17))) in
  let z19 = run_g39c(run_g39b(run_g39a(z18))) in
  let z20 = run_g40c(run_g40b(run_g40a(z19))) in
  let z21 = run_g41c(run_g41b(run_g41a(z20))) in
  let z22 = run_g42c(run_g42b(run_g42a(z21))) in
  let z23 = run_g43c(run_g43b(run_g43a(z22))) in
  let z24 = run_g44c(run_g44b(run_g44a(z23))) in
  let z25 = run_g45c(run_g45b(run_g45a(z24))) in
  let z26 = run_g46c(run_g46b(run_g46a(z25))) in
  let z27 = run_g47c(run_g47b(run_g47a(z26))) in
  finalize_summary(z27);
