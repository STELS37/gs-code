fn p25bk_ocsp_sct_alert(sr_offered:int, sr_type:int, ocsp_len:int, sct_offered:int, sct_len:int, sct_count:int, sct_dup:int) -> int =
  (sr_offered == 0 && ocsp_len > 0) ? 110 :
  (sr_offered == 1 && sr_type != 1) ? 47 :
  (ocsp_len < 0 || ocsp_len > 16384) ? 50 :
  (sct_offered == 0 && sct_len > 0) ? 110 :
  (sct_len < 0 || sct_len > 8192 || sct_count < 0 || (sct_len > 0 && sct_count < 1)) ? 50 :
  (sct_dup != 0) ? 47 : 0;

fn run_g61a(s:ints) -> ints =
  // 1189: valid ca_len=128, oid_len=32 (in CertReq), sac_len=8, no dup, no weak
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(128, 32, 8, 0, 0, 1)==0) ? 1 : 0) in
  // 1190: valid max bounds (ca_len=65535, oid_len=65535, sac_len=64)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(65535, 65535, 64, 0, 0, 1)==0) ? 1 : 0) in
  // 1191: ca_len out of bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(-1, 0, 4, 0, 0, 1)==50 && p25bk_ca_oid_sac_alert(65536, 0, 4, 0, 0, 1)==50) ? 1 : 0) in
  // 1192: oid_len out of bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, -1, 4, 0, 0, 1)==50 && p25bk_ca_oid_sac_alert(0, 65536, 4, 0, 0, 1)==50) ? 1 : 0) in
  // 1193: oid_filters outside CertificateRequest -> unsupported_extension (110)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(64, 16, 4, 0, 0, 0)==110) ? 1 : 0) in
  // 1194: sac_len below 2 or above 64 -> decode_error (50)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 0, 0, 0, 1)==50 && p25bk_ca_oid_sac_alert(0, 0, 66, 0, 0, 1)==50) ? 1 : 0) in
  // 1195: odd sac_len (3, 7) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 3, 0, 0, 1)==50 && p25bk_ca_oid_sac_alert(0, 0, 7, 0, 0, 1)==50) ? 1 : 0) in
  // 1196: duplicate signature_algorithms_cert entry -> illegal_parameter (47)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 4, 1, 0, 1)==47) ? 1 : 0) in
  // 1197: weak hash scheme (SHA-1/MD5) in signature_algorithms_cert -> insufficient_security (71)
  let s = acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 4, 0, 1, 1)==71) ? 1 : 0) in
  // 1198: valid min sac_len=2 outside CertReq with no oid_filters -> 0
  acc(s, 118, (p25bk_ca_oid_sac_alert(0, 0, 2, 0, 0, 0)==0) ? 1 : 0);

fn run_g61b(s:ints) -> ints =
  // 1199: valid OCSP status_request (type=1, 512B) + 2 SCTs (256B)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 512, 1, 256, 2, 0)==0) ? 1 : 0) in
  // 1200: valid no-OCSP, no-SCT
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(0, 0, 0, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 1201: unsolicited OCSP response -> unsupported_extension (110)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(0, 1, 256, 0, 0, 0, 0)==110) ? 1 : 0) in
  // 1202: non-OCSP status_request type (0 or 2) -> illegal_parameter (47)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 0, 0, 0, 0, 0, 0)==47 && p25bk_ocsp_sct_alert(1, 2, 0, 0, 0, 0, 0)==47) ? 1 : 0) in
  // 1203: OCSP response bounds (-1, 16385) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, -1, 0, 0, 0, 0)==50 && p25bk_ocsp_sct_alert(1, 1, 16385, 0, 0, 0, 0)==50) ? 1 : 0) in
  // 1204: unsolicited SCT list -> unsupported_extension (110)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 0, 0, 128, 1, 0)==110) ? 1 : 0) in
  // 1205: SCT list length bounds (-1, 8193) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 0, 1, -1, 0, 0)==50 && p25bk_ocsp_sct_alert(1, 1, 0, 1, 8193, 1, 0)==50) ? 1 : 0) in
  // 1206: non-empty SCT list with 0 entries (truncation) -> decode_error (50)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 0, 1, 128, 0, 0)==50) ? 1 : 0) in
  // 1207: duplicate SCT log_id replay -> illegal_parameter (47)
  let s = acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 0, 1, 256, 2, 1)==47) ? 1 : 0) in
  // 1208: max valid OCSP (16384B) & SCT (8192B) -> 0
  acc(s, 118, (p25bk_ocsp_sct_alert(1, 1, 16384, 1, 8192, 4, 0)==0) ? 1 : 0);


// NewSessionTicket lifetime/age_add/nonce bounds & replay guards (RFC 8446 §4.6.1)
fn p25bl_nst_alert(lifetime:int, age_add:int, nonce_len:int, ticket_len:int, is_replay:int, is_post_hs:int) -> int =
  (is_post_hs == 0) ? 10 :
  (lifetime < 0 || lifetime > 604800) ? 47 :
  (age_add < 0 || age_add > 4294967295) ? 50 :
  (nonce_len < 0 || nonce_len > 255) ? 50 :
  (ticket_len < 1 || ticket_len > 65535) ? 50 :
  (is_replay != 0) ? 47 : 0;

// CertificateVerify signature scheme/transcript hash mismatch & ECDSA/Ed25519 bounds (RFC 8446 §4.4.3)
fn p25bl_cv_alert(scheme_ok:int, scheme_id:int, hash_match:int, sig_len:int, is_canon:int, ctx_match:int) -> int =
  (scheme_ok == 0) ? 47 :
  (hash_match == 0 || ctx_match == 0) ? 51 :
  (scheme_id == 2055 && sig_len != 64) ? 51 :
  (scheme_id == 1027 && (sig_len < 68 || sig_len > 72)) ? 50 :
  (is_canon == 0) ? 51 : 0;

fn run_g62a(s:ints) -> ints =
  // 1209: valid post-HS NewSessionTicket (lifetime=3600, age_add=123456, nonce=16B, ticket=256B)
  let s = acc(s, 119, (p25bl_nst_alert(3600, 123456, 16, 256, 0, 1)==0) ? 1 : 0) in
  // 1210: valid max bounds (lifetime=604800, age_add=4294967295, nonce=255B, ticket=65535B)
  let s = acc(s, 119, (p25bl_nst_alert(604800, 4294967295, 255, 65535, 0, 1)==0) ? 1 : 0) in
  // 1211: valid zero-lifetime immediate-purge ticket with empty nonce & min ticket_len=1
  let s = acc(s, 119, (p25bl_nst_alert(0, 0, 0, 1, 0, 1)==0) ? 1 : 0) in
  // 1212: NewSessionTicket before handshake completion -> unexpected_message (10)
  let s = acc(s, 119, (p25bl_nst_alert(3600, 123, 8, 128, 0, 0)==10) ? 1 : 0) in
  // 1213: lifetime negative or exceeds 7-day RFC cap (604801) -> illegal_parameter (47)
  let s = acc(s, 119, (p25bl_nst_alert(-1, 0, 8, 128, 0, 1)==47 && p25bl_nst_alert(604801, 0, 8, 128, 0, 1)==47) ? 1 : 0) in
  // 1214: ticket_age_add out of u32 bounds (-1, 4294967296) -> decode_error (50)
  let s = acc(s, 119, (p25bl_nst_alert(600, -1, 8, 128, 0, 1)==50 && p25bl_nst_alert(600, 4294967296, 8, 128, 0, 1)==50) ? 1 : 0) in
  // 1215: ticket_nonce length out of u8 bounds (-1, 256) -> decode_error (50)
  let s = acc(s, 119, (p25bl_nst_alert(600, 10, -1, 128, 0, 1)==50 && p25bl_nst_alert(600, 10, 256, 128, 0, 1)==50) ? 1 : 0) in
  // 1216: empty or oversized ticket (0, 65536) -> decode_error (50)
  let s = acc(s, 119, (p25bl_nst_alert(600, 10, 8, 0, 0, 1)==50 && p25bl_nst_alert(600, 10, 8, 65536, 0, 1)==50) ? 1 : 0) in
  // 1217: replayed ticket detected -> illegal_parameter (47)
  let s = acc(s, 119, (p25bl_nst_alert(600, 10, 8, 128, 1, 1)==47) ? 1 : 0) in
  // 1218: replay check precedes nothing when post-HS violated -> unexpected_message (10)
  acc(s, 119, (p25bl_nst_alert(600, 10, 8, 128, 1, 0)==10) ? 1 : 0);

fn run_g62b(s:ints) -> ints =
  // 1219: valid Ed25519 (0x0807=2055) CertificateVerify (64B canonical)
  let s = acc(s, 119, (p25bl_cv_alert(1, 2055, 1, 64, 1, 1)==0) ? 1 : 0) in
  // 1220: valid ECDSA P-256 (0x0403=1027) CertificateVerify (68..72B canonical)
  let s = acc(s, 119, (p25bl_cv_alert(1, 1027, 1, 68, 1, 1)==0 && p25bl_cv_alert(1, 1027, 1, 72, 1, 1)==0) ? 1 : 0) in
  // 1221: unoffered/forbidden signature scheme -> illegal_parameter (47)
  let s = acc(s, 119, (p25bl_cv_alert(0, 2055, 1, 64, 1, 1)==47) ? 1 : 0) in
  // 1222: transcript hash mismatch -> decrypt_error (51)
  let s = acc(s, 119, (p25bl_cv_alert(1, 2055, 0, 64, 1, 1)==51) ? 1 : 0) in
  // 1223: context string mismatch (client vs server label) -> decrypt_error (51)
  let s = acc(s, 119, (p25bl_cv_alert(1, 2055, 1, 64, 1, 0)==51) ? 1 : 0) in
  // 1224: Ed25519 non-64B signature (63B, 65B) -> decrypt_error (51)
  let s = acc(s, 119, (p25bl_cv_alert(1, 2055, 1, 63, 1, 1)==51 && p25bl_cv_alert(1, 2055, 1, 65, 1, 1)==51) ? 1 : 0) in
  // 1225: ECDSA P-256 DER length out of bounds (67B, 73B) -> decode_error (50)
  let s = acc(s, 119, (p25bl_cv_alert(1, 1027, 1, 67, 1, 1)==50 && p25bl_cv_alert(1, 1027, 1, 73, 1, 1)==50) ? 1 : 0) in
  // 1226: non-canonical signature (high-S malleability / non-DER) -> decrypt_error (51)
  let s = acc(s, 119, (p25bl_cv_alert(1, 1027, 1, 70, 0, 1)==51 && p25bl_cv_alert(1, 2055, 1, 64, 0, 1)==51) ? 1 : 0) in
  // 1227: valid ECDSA P-256 mid-length (70B) -> 0
  let s = acc(s, 119, (p25bl_cv_alert(1, 1027, 1, 70, 1, 1)==0) ? 1 : 0) in
  // 1228: scheme_ok=0 takes precedence over hash/canon errors -> illegal_parameter (47)
  acc(s, 119, (p25bl_cv_alert(0, 1027, 0, 67, 0, 0)==47) ? 1 : 0);


// KeyUpdate framing, flood & epoch/sequence guards (RFC 8446 §4.6.3)
fn p25bm_ku_alert(is_post_hs:int, msg_len:int, req_val:int, flood_cnt:int, seq_near_max:int, epoch_ok:int) -> int =
  (is_post_hs == 0) ? 10 :
  (msg_len != 1) ? 50 :
  (req_val != 0 && req_val != 1) ? 47 :
  (flood_cnt > 16) ? 10 :
  (epoch_ok == 0) ? 80 :
  (seq_near_max != 0 && req_val != 1) ? 47 : 0;

// Alert / close_notify & record-layer nonce/sequence overflow guards (RFC 8446 §5.3, §6)
fn p25bm_alert_seq_alert(alert_len:int, level:int, desc:int, seq_hi:int, is_trunc:int, after_close:int) -> int =
  (after_close != 0) ? 10 :
  (alert_len != 2) ? 50 :
  (level != 1 && level != 2) ? 47 :
  (level == 1 && desc != 0 && desc != 90) ? 47 :
  (is_trunc != 0) ? 50 :
  (seq_hi != 0) ? 80 : 0;

fn run_g63a(s:ints) -> ints =
  // 1229: valid post-HS KeyUpdate (update_not_requested=0, len=1, flood=1)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 0, 1, 0, 1)==0) ? 1 : 0) in
  // 1230: valid post-HS KeyUpdate (update_requested=1, len=1, flood=16, seq_near_max=1)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 1, 16, 1, 1)==0) ? 1 : 0) in
  // 1231: KeyUpdate before handshake completion -> unexpected_message (10)
  let s = acc(s, 120, (p25bm_ku_alert(0, 1, 0, 1, 0, 1)==10) ? 1 : 0) in
  // 1232: KeyUpdate length != 1 (0, 2) -> decode_error (50)
  let s = acc(s, 120, (p25bm_ku_alert(1, 0, 0, 1, 0, 1)==50 && p25bm_ku_alert(1, 2, 0, 1, 0, 1)==50) ? 1 : 0) in
  // 1233: unknown KeyUpdateRequest value (2, -1) -> illegal_parameter (47)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 2, 1, 0, 1)==47 && p25bm_ku_alert(1, 1, -1, 1, 0, 1)==47) ? 1 : 0) in
  // 1234: KeyUpdate flood (17 consecutive) -> unexpected_message (10)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 0, 17, 0, 1)==10) ? 1 : 0) in
  // 1235: epoch wraparound/desync -> internal_error (80)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 0, 1, 0, 0)==80) ? 1 : 0) in
  // 1236: sequence near max without update_requested -> illegal_parameter (47)
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 0, 1, 1, 1)==47) ? 1 : 0) in
  // 1237: valid KeyUpdate at flood=0 -> 0
  let s = acc(s, 120, (p25bm_ku_alert(1, 1, 1, 0, 0, 1)==0) ? 1 : 0) in
  // 1238: pre-HS check precedes length/flood/epoch errors -> unexpected_message (10)
  acc(s, 120, (p25bm_ku_alert(0, 2, 9, 99, 1, 0)==10) ? 1 : 0);

fn run_g63b(s:ints) -> ints =
  // 1239: valid close_notify (warning=1, desc=0) and user_canceled (warning=1, desc=90)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 1, 0, 0, 0, 0)==0 && p25bm_alert_seq_alert(2, 1, 90, 0, 0, 0)==0) ? 1 : 0) in
  // 1240: valid fatal alert (level=2, desc=47 illegal_parameter)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 2, 47, 0, 0, 0)==0) ? 1 : 0) in
  // 1241: record/data received after close_notify -> unexpected_message (10)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 1, 0, 0, 0, 1)==10) ? 1 : 0) in
  // 1242: malformed alert length (1, 3) -> decode_error (50)
  let s = acc(s, 120, (p25bm_alert_seq_alert(1, 2, 47, 0, 0, 0)==50 && p25bm_alert_seq_alert(3, 2, 47, 0, 0, 0)==50) ? 1 : 0) in
  // 1243: invalid alert level (0, 3) -> illegal_parameter (47)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 0, 0, 0, 0, 0)==47 && p25bm_alert_seq_alert(2, 3, 0, 0, 0, 0)==47) ? 1 : 0) in
  // 1244: non-closure warning alert (e.g. bad_record_mac=20 with level=1) -> illegal_parameter (47)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 1, 20, 0, 0, 0)==47) ? 1 : 0) in
  // 1245: truncation attack without close_notify -> decode_error (50)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 2, 47, 0, 1, 0)==50) ? 1 : 0) in
  // 1246: 64-bit record sequence/nonce overflow -> internal_error (80)
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 2, 47, 1, 0, 0)==80) ? 1 : 0) in
  // 1247: valid fatal close_notify (level=2, desc=0) -> 0
  let s = acc(s, 120, (p25bm_alert_seq_alert(2, 2, 0, 0, 0, 0)==0) ? 1 : 0) in
  // 1248: after_close takes precedence over length/seq/trunc errors -> unexpected_message (10)
  acc(s, 120, (p25bm_alert_seq_alert(1, 9, 99, 1, 1, 1)==10) ? 1 : 0);


// pre_shared_key last-ext, binder count/verification & cipher match (RFC 8446 §4.2.11)
fn p25bn_psk_binder_alert(is_last_ext:int, id_cnt:int, binder_cnt:int, binder_ok:int, sel_idx:int, cipher_match:int) -> int =
  (is_last_ext == 0) ? 47 :
  (id_cnt < 1 || id_cnt > 16 || binder_cnt != id_cnt) ? 50 :
  (sel_idx < 0 || sel_idx >= id_cnt) ? 47 :
  (cipher_match == 0) ? 47 :
  (binder_ok == 0) ? 51 : 0;

// early_data (0-RTT) anti-replay, max_early_data_size & EndOfEarlyData (RFC 8446 §4.2.10, §8)
fn p25bn_ed_replay_alert(offered:int, max_ed:int, sent_ed:int, age_skew_ms:int, in_window:int, eoed_ok:int) -> int =
  (offered == 0 && sent_ed > 0) ? 10 :
  (max_ed < 0 || max_ed > 16384 || sent_ed < 0) ? 50 :
  (sent_ed > max_ed) ? 10 :
  (age_skew_ms < -10000 || age_skew_ms > 10000) ? 47 :
  (in_window != 0) ? 47 :
  (eoed_ok == 0) ? 10 : 0;

fn run_g64a(s:ints) -> ints =
  // 1249: valid pre_shared_key as last ext (2 ids, 2 binders, idx=0, cipher/binder ok)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 2, 2, 1, 0, 1)==0) ? 1 : 0) in
  // 1250: valid max id_cnt=16 with sel_idx=15
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 16, 16, 1, 15, 1)==0) ? 1 : 0) in
  // 1251: pre_shared_key NOT last extension in ClientHello -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_psk_binder_alert(0, 1, 1, 1, 0, 1)==47) ? 1 : 0) in
  // 1252: empty or oversized identities list (0, 17) -> decode_error (50)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 0, 0, 1, 0, 1)==50 && p25bn_psk_binder_alert(1, 17, 17, 1, 0, 1)==50) ? 1 : 0) in
  // 1253: identities/binders count mismatch (2 vs 1) -> decode_error (50)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 2, 1, 1, 0, 1)==50) ? 1 : 0) in
  // 1254: selected_identity out of range (-1, 2 when id_cnt=2) -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 2, 2, 1, -1, 1)==47 && p25bn_psk_binder_alert(1, 2, 2, 1, 2, 1)==47) ? 1 : 0) in
  // 1255: PSK cipher suite / hash mismatch -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 1, 1, 1, 0, 0)==47) ? 1 : 0) in
  // 1256: invalid PSK binder HMAC -> decrypt_error (51)
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 1, 1, 0, 0, 1)==51) ? 1 : 0) in
  // 1257: valid single PSK (id_cnt=1, idx=0) -> 0
  let s = acc(s, 121, (p25bn_psk_binder_alert(1, 1, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1258: last-ext check takes precedence over count/binder errors -> illegal_parameter (47)
  acc(s, 121, (p25bn_psk_binder_alert(0, 0, 5, 0, -1, 0)==47) ? 1 : 0);

fn run_g64b(s:ints) -> ints =
  // 1259: valid 0-RTT early_data (max=16384, sent=4096, skew=0ms, not replayed, eoed ok)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 16384, 4096, 0, 0, 1)==0) ? 1 : 0) in
  // 1260: valid boundary skew (-10000ms, +10000ms) and exact max_ed=16384
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 16384, 16384, -10000, 0, 1)==0 && p25bn_ed_replay_alert(1, 16384, 16384, 10000, 0, 1)==0) ? 1 : 0) in
  // 1261: unoffered early_data received -> unexpected_message (10)
  let s = acc(s, 121, (p25bn_ed_replay_alert(0, 16384, 64, 0, 0, 1)==10) ? 1 : 0) in
  // 1262: max_early_data_size out of bounds (-1, 16385) -> decode_error (50)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, -1, 0, 0, 0, 1)==50 && p25bn_ed_replay_alert(1, 16385, 0, 0, 0, 1)==50) ? 1 : 0) in
  // 1263: negative sent_ed -> decode_error (50)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, -1, 0, 0, 1)==50) ? 1 : 0) in
  // 1264: sent_ed exceeds max_early_data_size (1025 > 1024) -> unexpected_message (10)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, 1025, 0, 0, 1)==10) ? 1 : 0) in
  // 1265: ticket age skew out of freshness window (-10001ms, +10001ms) -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, 512, -10001, 0, 1)==47 && p25bn_ed_replay_alert(1, 1024, 512, 10001, 0, 1)==47) ? 1 : 0) in
  // 1266: 0-RTT replay hit in strike window -> illegal_parameter (47)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, 512, 100, 1, 1)==47) ? 1 : 0) in
  // 1267: missing/misordered EndOfEarlyData -> unexpected_message (10)
  let s = acc(s, 121, (p25bn_ed_replay_alert(1, 1024, 512, 100, 0, 0)==10) ? 1 : 0) in
  // 1268: valid no early_data offered with sent=0 -> 0
  acc(s, 121, (p25bn_ed_replay_alert(0, 0, 0, 0, 0, 1)==0) ? 1 : 0);


// NewSessionTicket role, flood cap, nonce uniqueness & extension allowlist (RFC 8446 §4.6.1)
fn p25bo_nst_ext_alert(is_client:int, lifetime:int, nonce_dup:int, ext_id:int, ticket_ext_len:int, max_tickets_ok:int) -> int =
  (is_client == 0 || max_tickets_ok == 0) ? 10 :
  (lifetime < 0 || lifetime > 604800 || nonce_dup != 0) ? 47 :
  (ext_id != 0 && ext_id != 42) ? 110 :
  (ticket_ext_len < 0 || ticket_ext_len > 65535) ? 50 : 0;

// Session resumption psk_key_exchange_modes, SNI/ALPN binding & expiry (RFC 8446 §4.2.9, §4.6.1)
fn p25bo_resume_mode_alert(mode_offered:int, use_dhe:int, sni_match:int, alpn_match:int, ticket_age_s:int, lifetime_s:int) -> int =
  (mode_offered == 0 || use_dhe == 0 || sni_match == 0 || alpn_match == 0) ? 47 :
  (lifetime_s < 0 || lifetime_s > 604800 || ticket_age_s < 0) ? 50 :
  (ticket_age_s > lifetime_s) ? 47 : 0;

fn run_g65a(s:ints) -> ints =
  // 1269: valid client NST without extensions (lifetime=3600, unique nonce, within cap)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 1270: valid client NST with early_data(42) extension & max lifetime=604800
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 604800, 0, 42, 4, 1)==0) ? 1 : 0) in
  // 1271: server receiving NST from client -> unexpected_message (10)
  let s = acc(s, 122, (p25bo_nst_ext_alert(0, 3600, 0, 0, 0, 1)==10) ? 1 : 0) in
  // 1272: NST flood cap exceeded -> unexpected_message (10)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 0, 0, 0, 0)==10) ? 1 : 0) in
  // 1273: lifetime out of 7-day cap (-1, 604801) -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, -1, 0, 0, 0, 1)==47 && p25bo_nst_ext_alert(1, 604801, 0, 0, 0, 1)==47) ? 1 : 0) in
  // 1274: duplicate ticket_nonce within connection -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 1275: disallowed extension in NST (e.g. server_name=0 handled as none, ALPN=16, key_share=51) -> unsupported_extension (110)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 0, 16, 8, 1)==110 && p25bo_nst_ext_alert(1, 3600, 0, 51, 32, 1)==110) ? 1 : 0) in
  // 1276: ticket extensions length out of u16 bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 3600, 0, 42, -1, 1)==50 && p25bo_nst_ext_alert(1, 3600, 0, 42, 65536, 1)==50) ? 1 : 0) in
  // 1277: valid zero-lifetime purge NST with max ext_len=65535 -> 0
  let s = acc(s, 122, (p25bo_nst_ext_alert(1, 0, 0, 42, 65535, 1)==0) ? 1 : 0) in
  // 1278: role check takes precedence over lifetime/ext errors -> unexpected_message (10)
  acc(s, 122, (p25bo_nst_ext_alert(0, 999999, 1, 51, -1, 0)==10) ? 1 : 0);

fn run_g65b(s:ints) -> ints =
  // 1279: valid psk_dhe_ke resumption with matching SNI/ALPN and fresh ticket (120 <= 3600)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 120, 3600)==0) ? 1 : 0) in
  // 1280: valid boundary age == lifetime (604800 == 604800)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 604800, 604800)==0) ? 1 : 0) in
  // 1281: missing psk_key_exchange_modes -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(0, 1, 1, 1, 10, 3600)==47) ? 1 : 0) in
  // 1282: psk_ke without DHE (no forward secrecy) -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 0, 1, 1, 10, 3600)==47) ? 1 : 0) in
  // 1283: SNI mismatch on session resumption -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 0, 1, 10, 3600)==47) ? 1 : 0) in
  // 1284: ALPN mismatch on session resumption -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 0, 10, 3600)==47) ? 1 : 0) in
  // 1285: lifetime out of bounds (-1, 604801) -> decode_error (50)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 0, -1)==50 && p25bo_resume_mode_alert(1, 1, 1, 1, 0, 604801)==50) ? 1 : 0) in
  // 1286: negative ticket age -> decode_error (50)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, -1, 3600)==50) ? 1 : 0) in
  // 1287: expired ticket (age 3601 > lifetime 3600) -> illegal_parameter (47)
  let s = acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 3601, 3600)==47) ? 1 : 0) in
  // 1288: valid zero-age ticket with zero lifetime (0 <= 0) -> 0
  acc(s, 122, (p25bo_resume_mode_alert(1, 1, 1, 1, 0, 0)==0) ? 1 : 0);


// certificate_status / OCSP stapling validity & ordering (RFC 6961, RFC 8446 §4.4.2.1)
fn p25bp_ocsp_staple_alert(cert_idx_ok:int, status:int, this_upd:int, next_upd:int, now_ts:int, sig_ok:int) -> int =
  (cert_idx_ok == 0) ? 47 :
  (status == 1) ? 44 :
  (status != 0) ? 113 :
  (this_upd > next_upd || now_ts < this_upd || now_ts > next_upd || sig_ok == 0) ? 113 : 0;

// signed_certificate_timestamp (CT) validity & ordering (RFC 6962)
fn p25bp_ct_sct_alert(sct_ver:int, sct_ts:int, now_ts:int, cert_not_before:int, sig_ok:int, log_trusted:int) -> int =
  (sct_ver != 0) ? 110 :
  (log_trusted == 0) ? 48 :
  (sct_ts > now_ts || sct_ts < cert_not_before) ? 47 :
  (sig_ok == 0) ? 51 : 0;

fn run_g66a(s:ints) -> ints =
  // 1289: valid OCSP good(0) within [1000, 2000] at now=1500
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 1500, 1)==0) ? 1 : 0) in
  // 1290: valid boundary now == this_upd and now == next_upd
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 1000, 1)==0 && p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 2000, 1)==0) ? 1 : 0) in
  // 1291: OCSP response for wrong cert in chain -> illegal_parameter (47)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(0, 0, 1000, 2000, 1500, 1)==47) ? 1 : 0) in
  // 1292: OCSP status=revoked(1) -> certificate_revoked (44)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 1, 1000, 2000, 1500, 1)==44) ? 1 : 0) in
  // 1293: OCSP status=unknown(2) or malformed(9) -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 2, 1000, 2000, 1500, 1)==113 && p25bp_ocsp_staple_alert(1, 9, 1000, 2000, 1500, 1)==113) ? 1 : 0) in
  // 1294: inverted validity interval (this_upd > next_upd) -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 2001, 2000, 2000, 1)==113) ? 1 : 0) in
  // 1295: not yet valid OCSP (now < this_upd) -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 999, 1)==113) ? 1 : 0) in
  // 1296: expired/stale OCSP (now > next_upd) -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 2001, 1)==113) ? 1 : 0) in
  // 1297: invalid OCSP responder signature -> bad_certificate_status_response (113)
  let s = acc(s, 123, (p25bp_ocsp_staple_alert(1, 0, 1000, 2000, 1500, 0)==113) ? 1 : 0) in
  // 1298: cert_idx_ok=0 takes precedence over revoked/expired -> illegal_parameter (47)
  acc(s, 123, (p25bp_ocsp_staple_alert(0, 1, 2000, 1000, 3000, 0)==47) ? 1 : 0);

fn run_g66b(s:ints) -> ints =
  // 1299: valid CT v1(0) SCT with not_before=500 <= sct_ts=1000 <= now=1500
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 1000, 1500, 500, 1, 1)==0) ? 1 : 0) in
  // 1300: valid boundary sct_ts == cert_not_before and sct_ts == now
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 500, 1500, 500, 1, 1)==0 && p25bp_ct_sct_alert(0, 1500, 1500, 500, 1, 1)==0) ? 1 : 0) in
  // 1301: unsupported SCT version (1, 2) -> unsupported_extension (110)
  let s = acc(s, 123, (p25bp_ct_sct_alert(1, 1000, 1500, 500, 1, 1)==110 && p25bp_ct_sct_alert(2, 1000, 1500, 500, 1, 1)==110) ? 1 : 0) in
  // 1302: untrusted CT log -> unknown_ca (48)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 1000, 1500, 500, 1, 0)==48) ? 1 : 0) in
  // 1303: future SCT timestamp (1501 > 1500) -> illegal_parameter (47)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 1501, 1500, 500, 1, 1)==47) ? 1 : 0) in
  // 1304: SCT predates certificate notBefore (499 < 500) -> illegal_parameter (47)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 499, 1500, 500, 1, 1)==47) ? 1 : 0) in
  // 1305: invalid SCT log signature -> decrypt_error (51)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 1000, 1500, 500, 0, 1)==51) ? 1 : 0) in
  // 1306: version check precedes untrusted/future/sig errors -> unsupported_extension (110)
  let s = acc(s, 123, (p25bp_ct_sct_alert(1, 9999, 1500, 500, 0, 0)==110) ? 1 : 0) in
  // 1307: untrusted log precedes timestamp/sig errors -> unknown_ca (48)
  let s = acc(s, 123, (p25bp_ct_sct_alert(0, 9999, 1500, 500, 0, 0)==48) ? 1 : 0) in
  // 1308: timestamp ordering precedes sig error -> illegal_parameter (47)
  acc(s, 123, (p25bp_ct_sct_alert(0, 499, 1500, 500, 0, 1)==47) ? 1 : 0);


// HelloRetryRequest count, cookie MAC/bounds & CH2 consistency (RFC 8446 §4.1.4)
fn p25bq_hrr_cookie_alert(hrr_count:int, cookie_len:int, cookie_mac_ok:int, grp_changed:int, cs_changed:int, ch2_ok:int) -> int =
  (hrr_count > 1) ? 10 :
  (cookie_len < 0 || cookie_len > 65535) ? 50 :
  (cookie_len > 0 && cookie_mac_ok == 0) ? 51 :
  (grp_changed == 0 || cs_changed != 0 || ch2_ok == 0) ? 47 : 0;

// supported_groups, key_share & downgrade sentinel guards (RFC 8446 §4.1.3, §4.2.7, §4.2.8)
fn p25bq_grp_ks_dwn_alert(sg_len:int, sg_dup:int, ks_in_sg:int, ks_len_ok:int, dwn_sentinel:int, neg_ver:int) -> int =
  (dwn_sentinel != 0 && neg_ver < 772) ? 47 :
  (sg_len < 2 || sg_len > 64 || (sg_len % 2) != 0) ? 50 :
  (sg_dup != 0 || ks_in_sg == 0) ? 47 :
  (ks_len_ok == 0) ? 50 :
  (neg_ver != 772) ? 70 : 0;

fn run_g67a(s:ints) -> ints =
  // 1309: valid single HRR with 64B authenticated cookie, changed group, stable CS, valid CH2
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 64, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1310: valid HRR with empty cookie (len=0) and hrr_count=0 (no HRR)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 0, 0, 1, 0, 1)==0 && p25bq_hrr_cookie_alert(0, 0, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1311: second HRR received -> unexpected_message (10)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(2, 64, 1, 1, 0, 1)==10) ? 1 : 0) in
  // 1312: HRR cookie length out of u16 bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, -1, 1, 1, 0, 1)==50 && p25bq_hrr_cookie_alert(1, 65536, 1, 1, 0, 1)==50) ? 1 : 0) in
  // 1313: tampered HRR cookie (bad MAC) -> decrypt_error (51)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 32, 0, 1, 0, 1)==51) ? 1 : 0) in
  // 1314: HRR did not change group -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 32, 1, 0, 0, 1)==47) ? 1 : 0) in
  // 1315: cipher suite changed between HRR and ServerHello -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 32, 1, 1, 1, 1)==47) ? 1 : 0) in
  // 1316: ClientHello2 violated consistency rules -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 32, 1, 1, 0, 0)==47) ? 1 : 0) in
  // 1317: valid max cookie length (65535B) -> 0
  let s = acc(s, 124, (p25bq_hrr_cookie_alert(1, 65535, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1318: double HRR check takes precedence over cookie/CH2 errors -> unexpected_message (10)
  acc(s, 124, (p25bq_hrr_cookie_alert(2, -1, 0, 0, 1, 0)==10) ? 1 : 0);

fn run_g67b(s:ints) -> ints =
  // 1319: valid supported_groups (6B), no dup, ks in sg, valid len, TLS 1.3 (772)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 0, 772)==0) ? 1 : 0) in
  // 1320: valid min (2B) and max (64B) supported_groups with TLS 1.3
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(2, 0, 1, 1, 0, 772)==0 && p25bq_grp_ks_dwn_alert(64, 0, 1, 1, 0, 772)==0) ? 1 : 0) in
  // 1321: DOWNGRD sentinel detected with TLS 1.2 (771) -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 1, 771)==47) ? 1 : 0) in
  // 1322: supported_groups length out of bounds (0, 66) -> decode_error (50)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(0, 0, 1, 1, 0, 772)==50 && p25bq_grp_ks_dwn_alert(66, 0, 1, 1, 0, 772)==50) ? 1 : 0) in
  // 1323: odd supported_groups length (3, 7) -> decode_error (50)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(3, 0, 1, 1, 0, 772)==50 && p25bq_grp_ks_dwn_alert(7, 0, 1, 1, 0, 772)==50) ? 1 : 0) in
  // 1324: duplicate named group in supported_groups -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 1, 1, 1, 0, 772)==47) ? 1 : 0) in
  // 1325: key_share group absent from supported_groups -> illegal_parameter (47)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 0, 1, 0, 772)==47) ? 1 : 0) in
  // 1326: malformed key_share exchange byte length -> decode_error (50)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 0, 0, 772)==50) ? 1 : 0) in
  // 1327: non-TLS-1.3 version (771, 770) without sentinel -> protocol_version (70)
  let s = acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 0, 771)==70 && p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 0, 770)==70) ? 1 : 0) in
  // 1328: sentinel flag ignored when negotiated version is TLS 1.3 (772) -> 0
  acc(s, 124, (p25bq_grp_ks_dwn_alert(6, 0, 1, 1, 1, 772)==0) ? 1 : 0);


// signature_algorithms / signature_algorithms_cert legacy ban & bounds (RFC 8446 §4.2.3)
fn p25br_sigalg_list_alert(sa_len:int, sa_dup:int, has_sha1:int, has_pkcs1:int, sac_present:int, sac_weak:int) -> int =
  (sa_len < 2 || sa_len > 64 || (sa_len % 2) != 0) ? 50 :
  (sa_dup != 0 || has_sha1 != 0 || has_pkcs1 != 0) ? 47 :
  (sac_present != 0 && sac_weak != 0) ? 71 : 0;

// CertificateVerify signature bounds & ordering (RFC 8446 §4.4.3)
fn p25br_cv_sig_bounds_alert(alg:int, sig_len:int, key_match:int, offered:int, is_server:int, after_cert:int) -> int =
  (after_cert == 0) ? 10 :
  (is_server != 0 && is_server != 1) ? 80 :
  (offered == 0 || key_match == 0) ? 47 :
  (alg == 2055 && sig_len != 64) ? 51 :
  (alg == 1027 && (sig_len < 68 || sig_len > 72)) ? 50 :
  (alg == 2052 && sig_len != 256 && sig_len != 384 && sig_len != 512) ? 51 :
  (alg != 2055 && alg != 1027 && alg != 2052) ? 47 : 0;

fn run_g68a(s:ints) -> ints =
  // 1329: valid signature_algorithms (8B, no dup, no SHA-1/PKCS1, clean sac)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 0, 0, 0, 1, 0)==0) ? 1 : 0) in
  // 1330: valid min (2B) and max (64B) without signature_algorithms_cert
  let s = acc(s, 125, (p25br_sigalg_list_alert(2, 0, 0, 0, 0, 0)==0 && p25br_sigalg_list_alert(64, 0, 0, 0, 0, 1)==0) ? 1 : 0) in
  // 1331: sa_len out of bounds (0, 66) -> decode_error (50)
  let s = acc(s, 125, (p25br_sigalg_list_alert(0, 0, 0, 0, 0, 0)==50 && p25br_sigalg_list_alert(66, 0, 0, 0, 0, 0)==50) ? 1 : 0) in
  // 1332: odd sa_len (3, 9) -> decode_error (50)
  let s = acc(s, 125, (p25br_sigalg_list_alert(3, 0, 0, 0, 0, 0)==50 && p25br_sigalg_list_alert(9, 0, 0, 0, 0, 0)==50) ? 1 : 0) in
  // 1333: duplicate entry in signature_algorithms -> illegal_parameter (47)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 1, 0, 0, 0, 0)==47) ? 1 : 0) in
  // 1334: legacy SHA-1 in signature_algorithms -> illegal_parameter (47)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 0, 1, 0, 0, 0)==47) ? 1 : 0) in
  // 1335: legacy RSA-PKCS1v15 in signature_algorithms -> illegal_parameter (47)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 0, 0, 1, 0, 0)==47) ? 1 : 0) in
  // 1336: weak hash present in signature_algorithms_cert -> insufficient_security (71)
  let s = acc(s, 125, (p25br_sigalg_list_alert(8, 0, 0, 0, 1, 1)==71) ? 1 : 0) in
  // 1337: length error takes precedence over dup/SHA-1/PKCS1/weak -> decode_error (50)
  let s = acc(s, 125, (p25br_sigalg_list_alert(1, 1, 1, 1, 1, 1)==50) ? 1 : 0) in
  // 1338: legacy ban takes precedence over sac_weak -> illegal_parameter (47)
  acc(s, 125, (p25br_sigalg_list_alert(4, 0, 1, 0, 1, 1)==47) ? 1 : 0);

fn run_g68b(s:ints) -> ints =
  // 1339: valid Ed25519 (2055) 64B server CertificateVerify after Certificate
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 64, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 1340: valid ECDSA P-256 (1027) 68B..72B client CertificateVerify
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(1027, 68, 1, 1, 0, 1)==0 && p25br_cv_sig_bounds_alert(1027, 72, 1, 1, 0, 1)==0) ? 1 : 0) in
  // 1341: valid RSA-PSS-RSAE-SHA256 (2052) 256/384/512B
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2052, 256, 1, 1, 1, 1)==0 && p25br_cv_sig_bounds_alert(2052, 384, 1, 1, 1, 1)==0 && p25br_cv_sig_bounds_alert(2052, 512, 1, 1, 1, 1)==0) ? 1 : 0) in
  // 1342: CertificateVerify not immediately after Certificate -> unexpected_message (10)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 64, 1, 1, 1, 0)==10) ? 1 : 0) in
  // 1343: invalid role flag -> internal_error (80)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 64, 1, 1, 2, 1)==80) ? 1 : 0) in
  // 1344: unoffered algorithm or key type mismatch -> illegal_parameter (47)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 64, 1, 0, 1, 1)==47 && p25br_cv_sig_bounds_alert(2055, 64, 0, 1, 1, 1)==47) ? 1 : 0) in
  // 1345: Ed25519 bad sig length (63, 65) -> decrypt_error (51)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2055, 63, 1, 1, 1, 1)==51 && p25br_cv_sig_bounds_alert(2055, 65, 1, 1, 1, 1)==51) ? 1 : 0) in
  // 1346: ECDSA P-256 DER sig length out of bounds (67, 73) -> decode_error (50)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(1027, 67, 1, 1, 1, 1)==50 && p25br_cv_sig_bounds_alert(1027, 73, 1, 1, 1, 1)==50) ? 1 : 0) in
  // 1347: RSA-PSS non-canonical length (128, 255) -> decrypt_error (51)
  let s = acc(s, 125, (p25br_cv_sig_bounds_alert(2052, 128, 1, 1, 1, 1)==51 && p25br_cv_sig_bounds_alert(2052, 255, 1, 1, 1, 1)==51) ? 1 : 0) in
  // 1348: legacy RSA-PKCS1-SHA256 (0x0401=1025) rejected -> illegal_parameter (47)
  acc(s, 125, (p25br_cv_sig_bounds_alert(1025, 256, 1, 1, 1, 1)==47) ? 1 : 0);


// record_size_limit (RFC 8449) & TLSInnerPlaintext padding bounds (RFC 8446 §5.4)
fn p25bs_rsl_pad_alert(rsl_val:int, mfl_present:int, pt_len:int, pad_len:int, rec_ct_ok:int, is_tls13:int) -> int =
  (mfl_present != 0 && rsl_val > 0) ? 47 :
  (rsl_val < 64 || rsl_val > ((is_tls13 != 0) ? 16385 : 16384)) ? 47 :
  (pt_len < 0 || pad_len < 0) ? 50 :
  (rec_ct_ok == 0) ? 10 :
  ((pt_len + pad_len) > rsl_val) ? 22 : 0;

// compress_certificate (RFC 8879) & post_handshake_auth bounds (RFC 8446 §4.6.2)
fn p25bs_cc_pha_alert(cc_alg:int, comp_len:int, uncomp_len:int, pha_offered:int, pha_ctx_len:int, is_server:int) -> int =
  (cc_alg != 0 && cc_alg != 1 && cc_alg != 2 && cc_alg != 3) ? 47 :
  (uncomp_len < 0 || comp_len < 0 || uncomp_len > 65536) ? 42 :
  (cc_alg != 0 && comp_len > 0 && uncomp_len > (comp_len * 16)) ? 42 :
  (pha_offered == 0 && pha_ctx_len > 0) ? 10 :
  (is_server != 0 && pha_ctx_len > 0) ? 10 :
  (pha_ctx_len < 0 || pha_ctx_len > 255) ? 50 : 0;

fn run_g69a(s:ints) -> ints =
  // 1349: valid TLS 1.3 RSL=16385 with pt=16300, pad=85
  let s = acc(s, 126, (p25bs_rsl_pad_alert(16385, 0, 16300, 85, 1, 1)==0) ? 1 : 0) in
  // 1350: valid min RSL=64 (pt=64, pad=0) and TLS 1.2 max RSL=16384
  let s = acc(s, 126, (p25bs_rsl_pad_alert(64, 0, 64, 0, 1, 1)==0 && p25bs_rsl_pad_alert(16384, 0, 16384, 0, 1, 0)==0) ? 1 : 0) in
  // 1351: RSL mutually exclusive with max_fragment_length -> illegal_parameter (47)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(4096, 1, 100, 0, 1, 1)==47) ? 1 : 0) in
  // 1352: RSL below 64 or above TLS 1.3 cap 16385 -> illegal_parameter (47)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(63, 0, 32, 0, 1, 1)==47 && p25bs_rsl_pad_alert(16386, 0, 32, 0, 1, 1)==47) ? 1 : 0) in
  // 1353: RSL=16385 rejected in TLS 1.2 (cap 16384) -> illegal_parameter (47)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(16385, 0, 32, 0, 1, 0)==47) ? 1 : 0) in
  // 1354: negative pt_len or pad_len -> decode_error (50)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(1024, 0, -1, 0, 1, 1)==50 && p25bs_rsl_pad_alert(1024, 0, 10, -1, 1, 1)==50) ? 1 : 0) in
  // 1355: invalid inner content type / smuggled padding -> unexpected_message (10)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(1024, 0, 100, 10, 0, 1)==10) ? 1 : 0) in
  // 1356: pt_len + pad_len exceeds RSL -> record_overflow (22)
  let s = acc(s, 126, (p25bs_rsl_pad_alert(1024, 0, 1000, 25, 1, 1)==22) ? 1 : 0) in
  // 1357: valid zero-length record with padding == RSL -> 0
  let s = acc(s, 126, (p25bs_rsl_pad_alert(128, 0, 0, 128, 1, 1)==0) ? 1 : 0) in
  // 1358: MFL conflict precedes overflow/content-type -> illegal_parameter (47)
  acc(s, 126, (p25bs_rsl_pad_alert(64, 1, 9999, 9999, 0, 1)==47) ? 1 : 0);

fn run_g69b(s:ints) -> ints =
  // 1359: valid brotli(2) compress_certificate (512B -> 2048B) + offered PHA (ctx=16B) on client
  let s = acc(s, 126, (p25bs_cc_pha_alert(2, 512, 2048, 1, 16, 0)==0) ? 1 : 0) in
  // 1360: valid uncompressed(0), zlib(1), zstd(3) with ratio <= 16x
  let s = acc(s, 126, (p25bs_cc_pha_alert(0, 0, 4096, 0, 0, 1)==0 && p25bs_cc_pha_alert(1, 256, 4096, 0, 0, 1)==0 && p25bs_cc_pha_alert(3, 100, 1600, 0, 0, 1)==0) ? 1 : 0) in
  // 1361: unknown compression algorithm (4, 99) -> illegal_parameter (47)
  let s = acc(s, 126, (p25bs_cc_pha_alert(4, 100, 200, 0, 0, 1)==47 && p25bs_cc_pha_alert(99, 100, 200, 0, 0, 1)==47) ? 1 : 0) in
  // 1362: uncompressed cert exceeds 65536B bomb cap -> bad_certificate (42)
  let s = acc(s, 126, (p25bs_cc_pha_alert(2, 8192, 65537, 0, 0, 1)==42) ? 1 : 0) in
  // 1363: negative compressed/uncompressed lengths -> bad_certificate (42)
  let s = acc(s, 126, (p25bs_cc_pha_alert(2, -1, 100, 0, 0, 1)==42 && p25bs_cc_pha_alert(2, 100, -1, 0, 0, 1)==42) ? 1 : 0) in
  // 1364: decompression ratio bomb (>16x) -> bad_certificate (42)
  let s = acc(s, 126, (p25bs_cc_pha_alert(2, 100, 1601, 0, 0, 1)==42) ? 1 : 0) in
  // 1365: unsolicited PHA CertReq when not offered -> unexpected_message (10)
  let s = acc(s, 126, (p25bs_cc_pha_alert(0, 0, 1000, 0, 8, 0)==10) ? 1 : 0) in
  // 1366: server receiving PHA CertReq -> unexpected_message (10)
  let s = acc(s, 126, (p25bs_cc_pha_alert(0, 0, 1000, 1, 8, 1)==10) ? 1 : 0) in
  // 1367: PHA context length out of u8 bounds (-1, 256) -> decode_error (50)
  let s = acc(s, 126, (p25bs_cc_pha_alert(0, 0, 1000, 1, -1, 0)==50 && p25bs_cc_pha_alert(0, 0, 1000, 1, 256, 0)==50) ? 1 : 0) in
  // 1368: valid max PHA context (255B) & max uncompressed cert (65536B) -> 0
  acc(s, 126, (p25bs_cc_pha_alert(2, 4096, 65536, 1, 255, 0)==0) ? 1 : 0);


// Keying Material Exporter (RFC 8446 §7.5) & Exported Authenticators (RFC 9261)
fn p25bt_exporter_ea_alert(exp_len:int, label_len:int, ctx_len:int, has_hs_secret:int, ea_role_ok:int, ea_ctx_dup:int) -> int =
  (has_hs_secret == 0) ? 10 :
  (label_len < 1 || label_len > 246 || ctx_len < 0 || ctx_len > 65535) ? 50 :
  (exp_len < 1 || exp_len > 8160 || ea_role_ok == 0 || ea_ctx_dup != 0) ? 47 : 0;

// Final Finished transition, middlebox CCS flood & key-epoch limit (RFC 8446 §4.4.4, App D.4)
fn p25bt_end_state_alert(fin_ok:int, transcript_ok:int, ccs_cnt:int, eof_after_fin:int, key_epoch:int, max_epoch:int) -> int =
  (transcript_ok == 0 || fin_ok == 0) ? 51 :
  (ccs_cnt > 1 || eof_after_fin != 0) ? 10 :
  (key_epoch < 0 || key_epoch > max_epoch) ? 80 : 0;

fn run_g70a(s:ints) -> ints =
  // 1369: valid exporter (32B, label=16B, ctx=32B, secret ready, valid EA role, unique ctx)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, 32, 1, 1, 0)==0) ? 1 : 0) in
  // 1370: valid boundary exp_len=1/8160, label=1/246, ctx=0/65535
  let s = acc(s, 127, (p25bt_exporter_ea_alert(1, 1, 0, 1, 1, 0)==0 && p25bt_exporter_ea_alert(8160, 246, 65535, 1, 1, 0)==0) ? 1 : 0) in
  // 1371: export before handshake secret established -> unexpected_message (10)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, 32, 0, 1, 0)==10) ? 1 : 0) in
  // 1372: label_len out of TLS 1.3 HKDF label bounds (0, 247) -> decode_error (50)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 0, 0, 1, 1, 0)==50 && p25bt_exporter_ea_alert(32, 247, 0, 1, 1, 0)==50) ? 1 : 0) in
  // 1373: context length out of u16 bounds (-1, 65536) -> decode_error (50)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, -1, 1, 1, 0)==50 && p25bt_exporter_ea_alert(32, 16, 65536, 1, 1, 0)==50) ? 1 : 0) in
  // 1374: exp_len out of HKDF-Expand-SHA256 bounds (0, 8161) -> illegal_parameter (47)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(0, 16, 0, 1, 1, 0)==47 && p25bt_exporter_ea_alert(8161, 16, 0, 1, 1, 0)==47) ? 1 : 0) in
  // 1375: Exported Authenticator wrong role -> illegal_parameter (47)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, 16, 1, 0, 0)==47) ? 1 : 0) in
  // 1376: Exported Authenticator duplicate/replayed context -> illegal_parameter (47)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(32, 16, 16, 1, 1, 1)==47) ? 1 : 0) in
  // 1377: missing secret takes precedence over label/exp/EA errors -> unexpected_message (10)
  let s = acc(s, 127, (p25bt_exporter_ea_alert(0, 0, -1, 0, 0, 1)==10) ? 1 : 0) in
  // 1378: label bounds precede exp_len/EA errors -> decode_error (50)
  acc(s, 127, (p25bt_exporter_ea_alert(9999, 300, 0, 1, 0, 1)==50) ? 1 : 0);

fn run_g70b(s:ints) -> ints =
  // 1379: valid Finished transition (mac ok, transcript ok, ccs=0, clean, epoch=0/64)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 0, 0, 0, 64)==0) ? 1 : 0) in
  // 1380: valid single compatibility CCS (ccs=1) and boundary epoch == max_epoch
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 1, 0, 64, 64)==0) ? 1 : 0) in
  // 1381: Finished MAC verification failed -> decrypt_error (51)
  let s = acc(s, 127, (p25bt_end_state_alert(0, 1, 0, 0, 0, 64)==51) ? 1 : 0) in
  // 1382: transcript binding mismatch at Finished -> decrypt_error (51)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 0, 0, 0, 0, 64)==51) ? 1 : 0) in
  // 1383: repeated middlebox CCS flood (ccs_cnt=2) -> unexpected_message (10)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 2, 0, 0, 64)==10) ? 1 : 0) in
  // 1384: unclean EOF/truncation immediately after Finished -> unexpected_message (10)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 0, 1, 0, 64)==10) ? 1 : 0) in
  // 1385: negative key epoch -> internal_error (80)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 0, 0, -1, 64)==80) ? 1 : 0) in
  // 1386: key epoch overflow past max_epoch (65 > 64) -> internal_error (80)
  let s = acc(s, 127, (p25bt_end_state_alert(1, 1, 0, 0, 65, 64)==80) ? 1 : 0) in
  // 1387: Finished/transcript failure takes precedence over CCS flood & epoch -> decrypt_error (51)
  let s = acc(s, 127, (p25bt_end_state_alert(0, 0, 5, 1, 99, 64)==51) ? 1 : 0) in
  // 1388: CCS flood takes precedence over epoch error -> unexpected_message (10)
  acc(s, 127, (p25bt_end_state_alert(1, 1, 3, 0, 99, 64)==10) ? 1 : 0);

fn main(s:ints) -> ints =
  let s = wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(wr(s, 0, 0), 1, 0), 2, 460), 3, 0), 4, 1), 6, 1), 7, 1), 8, 1), 9, 1), 10, 1), 11, 1), 12, 1), 13, 1), 14, 1), 15, 1), 116, 1), 117, 1), 118, 1), 119, 1), 120, 1), 121, 1), 122, 1), 123, 1), 124, 1), 125, 1), 126, 1), 127, 1) in
  let s = run_g48c(run_g48b(run_g48a(s))) in
  let s = run_g49c(run_g49b(run_g49a(s))) in
  let s = run_g50c(run_g50b(run_g50a(s))) in
  let s = run_g51b(run_g51a(s)) in
  let s = run_g52b(run_g52a(s)) in
  let s = iterate(sum_step, 100, s) in
  let s = run_g53b(run_g53a(s)) in
  let s = run_g54b(run_g54a(s)) in
  let s = run_g55b(run_g55a(s)) in
  let s = run_g56b(run_g56a(s)) in
  let s = run_g57b(run_g57a(s)) in
  let s = run_g58b(run_g58a(s)) in
  let s = run_g59b(run_g59a(s)) in
  let s = run_g60b(run_g60a(s)) in
  let s = run_g61b(run_g61a(s)) in
  let s = run_g62b(run_g62a(s)) in
  let s = run_g63b(run_g63a(s)) in
  let s = run_g64b(run_g64a(s)) in
  let s = run_g65b(run_g65a(s)) in
  let s = run_g66b(run_g66a(s)) in
  let s = run_g67b(run_g67a(s)) in
  let s = run_g68b(run_g68a(s)) in
  let s = run_g69b(run_g69a(s)) in
  let s = run_g70b(run_g70a(s)) in
  let all_ok = (rd(s, 1) == 460 && rd(s, 3) == 0 && rd(s, 4) == 1 && rd(s, 6) == 1 && rd(s, 7) == 1 && rd(s, 8) == 1 && rd(s, 9) == 1 && rd(s, 10) == 1 && rd(s, 11) == 1 && rd(s, 12) == 1 && rd(s, 13) == 1 && rd(s, 14) == 1 && rd(s, 15) == 1 && rd(s, 116) == 1 && rd(s, 117) == 1 && rd(s, 118) == 1 && rd(s, 119) == 1 && rd(s, 120) == 1 && rd(s, 121) == 1 && rd(s, 122) == 1 && rd(s, 123) == 1 && rd(s, 124) == 1 && rd(s, 125) == 1 && rd(s, 126) == 1 && rd(s, 127) == 1) ? 1 : 0 in
  wr(wr(s, 0, all_ok), 5, 1412510568); // 0x54313368 "T13h"
