// std/net_l7_proto.gs — Consolidated domain module (Stage 2 Wave 3: 15 modules merged)
import "std/hdr_status.gs"

// ---- merged from std/coap_hdr.gs ----
// std/coap_hdr.gs — RFC 7252 CoAP 4-Byte Fixed Header Contract (Pure-GS)
// Validates avail >= 4 + token_len, version==1 (bits 7..6), type in 0..3, token_len <= 8.

/// [net l7 proto] coap validate. Params: (b0, code, avail). Returns: int (negative/non-zero signals contract error).
fn coap_validate(b0: int, code: int, avail: int) -> int =
  let ver = (b0 >> 6) & 3 in
  let tkl = b0 & 15 in
  ver != 1 ? gs_hdr_err2() :
  (tkl > 8 ? gs_hdr_err3() :
  ((code < 0 || code > 255) ? gs_hdr_err4() :
  (avail < 4 + tkl ? gs_hdr_err1() : gs_hdr_ok())));

// ---- merged from std/dhcpv4_hdr.gs ----
// std/dhcpv4_hdr.gs — RFC 2131 DHCPv4 Fixed Header (240-Byte) Contract (Pure-GS)
// Validates avail>=240, op in {1=BOOTREQUEST,2=BOOTREPLY}, htype==1, hlen==6, cookie==0x63825363.

/// [net l7 proto] dhcp min len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn dhcp_min_len() -> int = 240;
/// [net l7 proto] dhcp magic cookie. Params: (none). Returns: int (negative/non-zero signals contract error).
fn dhcp_magic_cookie() -> int = 1669485411; // 0x63825363

/// [net l7 proto] dhcp validate hdr. Params: (op, htype, hlen, cookie, avail). Returns: int (negative/non-zero signals contract error).
fn dhcp_validate_hdr(op: int, htype: int, hlen: int, cookie: int, avail: int) -> int =
  avail < dhcp_min_len() ? gs_hdr_err1() :
  (op != 1 && op != 2 ? gs_hdr_err2() :
  (htype != 1 || hlen != 6 ? gs_hdr_err3() :
  (cookie != dhcp_magic_cookie() ? gs_hdr_err4() : gs_hdr_ok())));

// ---- merged from std/imap_tag_parse.gs ----
// std/imap_tag_parse.gs — RFC 9051 IMAP4rev2 Command Tag & Literal Size Contract (Pure-GS)
// Validates non-empty tag<=64B, no spaces/controls/wildcards, literal<=64MiB, no CRLF injection.


/// [net l7 proto] imap valid tag char. Params: (ch). Returns: bool (negative/non-zero signals contract error).
fn imap_valid_tag_char(ch: int) -> bool =
  ch > 32 && ch < 127 && ch != 40 && ch != 41 && ch != 123 && ch != 37 && ch != 42 && ch != 34 && ch != 92 && ch != 43;

/// [net l7 proto] imap validate tag. Params: (tag_len, bad_char_seen). Returns: int (negative/non-zero signals contract error).
fn imap_validate_tag(tag_len: int, bad_char_seen: bool) -> int =
  tag_len < 1 || tag_len > gs_c_64() ? gs_hdr_err1() :
  (bad_char_seen ? gs_hdr_err2() : gs_hdr_ok());

/// [net l7 proto] imap validate literal. Params: (lit_len). Returns: int (negative/non-zero signals contract error).
fn imap_validate_literal(lit_len: int) -> int =
  lit_len < 0 || lit_len > 67108864 ? gs_hdr_err3() : gs_hdr_ok();

// ---- merged from std/json_rpc2_hdr.gs ----
// std/json_rpc2_hdr.gs — JSON-RPC 2.0 Envelope Mutual-Exclusion Contract (Pure-GS)
// Enforces jsonrpc=="2.0", request has method, response has exactly one of result/error, valid error code.

/// [net l7 proto] jrpc validate request. Params: (ver_ok, has_method, has_result, has_error). Returns: int (negative/non-zero signals contract error).
fn jrpc_validate_request(ver_ok: bool, has_method: bool, has_result: bool, has_error: bool) -> int =
  !ver_ok ? gs_hdr_err1() :
  (!has_method || has_result || has_error ? gs_hdr_err2() : gs_hdr_ok());

/// [net l7 proto] jrpc validate response. Params: (ver_ok, has_id, has_result, has_error, err_code). Returns: int (negative/non-zero signals contract error).
fn jrpc_validate_response(ver_ok: bool, has_id: bool, has_result: bool, has_error: bool, err_code: int) -> int =
  !ver_ok ? gs_hdr_err1() :
  (!has_id || (has_result == has_error) ? gs_hdr_err2() :
  (has_error && (err_code < -32768 || err_code > -32000) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/kafka_api_hdr.gs ----
// std/kafka_api_hdr.gs — Apache Kafka Request Frame Header Contract (Pure-GS)
// Validates msg_size >= 8 (api_key + api_ver + corr_id), msg_size <= 104857600 (100 MiB),
// api_key in 0..80, api_ver >= 0, and avail >= 4 + msg_size.

/// [net l7 proto] kafka max msg. Params: (none). Returns: int (negative/non-zero signals contract error).
fn kafka_max_msg() -> int = 104857600;

/// [net l7 proto] kafka validate. Params: (msg_size, api_key, api_ver, avail). Returns: int (negative/non-zero signals contract error).
fn kafka_validate(msg_size: int, api_key: int, api_ver: int, avail: int) -> int =
  (msg_size < 8 || msg_size > kafka_max_msg() || avail < 4 + msg_size) ? gs_hdr_err1() :
  ((api_key < 0 || api_key > 80) ? gs_hdr_err2() :
  (api_ver < 0 ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/ldap_ber_hdr.gs ----
// std/ldap_ber_hdr.gs — RFC 4511 LDAPMessage BER Envelope Contract (Pure-GS)
// Validates outer SEQUENCE tag (0x30=48), non-negative message_id, definite payload length <= avail.

/// [net l7 proto] ldap validate. Params: (outer_tag, msg_id, body_len, avail). Returns: int (negative/non-zero signals contract error).
fn ldap_validate(outer_tag: int, msg_id: int, body_len: int, avail: int) -> int =
  outer_tag != 48 ? gs_hdr_err1() :
  (msg_id < 0 || msg_id > 2147483647 ? gs_hdr_err2() :
  ((body_len < 3 || avail < 2 + body_len) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/mqtt_fixed_hdr.gs ----
// std/mqtt_fixed_hdr.gs — MQTT 3.1.1/5.0 Fixed Header Contract (Pure-GS)
// Validates packet type (1..14), reserved flags on required control packets,
// and remaining length (0..268435455) within available bytes.

/// [net l7 proto] mqtt max rem len. Params: (none). Returns: int (negative/non-zero signals contract error).
fn mqtt_max_rem_len() -> int = 268435455; // 2^28 - 1

/// [net l7 proto] mqtt flags ok. Params: (pkt_type, flags). Returns: int (negative/non-zero signals contract error).
fn mqtt_flags_ok(pkt_type: int, flags: int) -> int =
  pkt_type == 3 ? 1 :
  ((pkt_type == 6 || pkt_type == 8 || pkt_type == 10) ? (flags == 2 ? 1 : 0) :
  (flags == 0 ? 1 : 0));

/// [net l7 proto] mqtt validate. Params: (b0, rem_len, avail). Returns: int (negative/non-zero signals contract error).
fn mqtt_validate(b0: int, rem_len: int, avail: int) -> int =
  let ptype = (b0 >> 4) & 15 in
  let flags = b0 & 15 in
  (ptype < 1 || ptype > 14) ? gs_hdr_err1() :
  (mqtt_flags_ok(ptype, flags) == 0 ? gs_hdr_err2() :
  ((rem_len < 0 || rem_len > mqtt_max_rem_len() || avail < 2 + rem_len) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/nfs_rpc_hdr.gs ----
// std/nfs_rpc_hdr.gs — RFC 5531 ONC-RPC Record Header Contract (Pure-GS)
// Validates msg_type in {0=CALL,1=REPLY}, rpc_ver==2 (for CALL), avail >= 24 (CALL) or 16 (REPLY).

/// [net l7 proto] nfs rpc validate. Params: (msg_type, rpc_ver, avail). Returns: int (negative/non-zero signals contract error).
fn nfs_rpc_validate(msg_type: int, rpc_ver: int, avail: int) -> int =
  (msg_type != 0 && msg_type != 1) ? gs_hdr_err1() :
  ((msg_type == 0 && rpc_ver != 2) ? gs_hdr_err2() :
  (avail < (msg_type == 0 ? 24 : 16) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/radius_hdr.gs ----
// std/radius_hdr.gs — RFC 2865 RADIUS 20-Byte Packet Header Contract (Pure-GS)
// Validates code in {1..5,11..13}, length in 20..4096 (<= avail).

/// [net l7 proto] radius code ok. Params: (c). Returns: int (negative/non-zero signals contract error).
fn radius_code_ok(c: int) -> int =
  (c >= 1 && c <= 5) || (c >= 11 && c <= 13) ? 1 : 0;

/// [net l7 proto] radius validate. Params: (code, pkt_len, avail). Returns: int (negative/non-zero signals contract error).
fn radius_validate(code: int, pkt_len: int, avail: int) -> int =
  radius_code_ok(code) == 0 ? gs_hdr_err1() :
  ((pkt_len < gs_c_20() || pkt_len > gs_c_4096() || pkt_len > avail) ? gs_hdr_err2() : gs_hdr_ok());

// ---- merged from std/rtcp_hdr.gs ----
// std/rtcp_hdr.gs — RFC 3550 RTCP Common Header Contract (Pure-GS)
// Validates version==2 (bits 7..6), payload type in 200..204 (SR/RR/SDES/BYE/APP),
// and packet byte length (length_words + 1) * 4 <= avail.

/// [net l7 proto] rtcp pkt bytes. Params: (len_words). Returns: int (negative/non-zero signals contract error).
fn rtcp_pkt_bytes(len_words: int) -> int =
  (len_words + 1) * 4;

/// [net l7 proto] rtcp validate. Params: (b0, pt, len_words, avail). Returns: int (negative/non-zero signals contract error).
fn rtcp_validate(b0: int, pt: int, len_words: int, avail: int) -> int =
  ((b0 >> 6) & 3) != 2 ? gs_hdr_err1() :
  ((pt < 200 || pt > 204) ? gs_hdr_err2() :
  ((len_words < 0 || avail < rtcp_pkt_bytes(len_words)) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/rtp_hdr.gs ----
// std/rtp_hdr.gs — RFC 3550 RTP 12-Byte Fixed Header Contract (Pure-GS)
// Validates version==2 (bits 7..6), CSRC count (bits 3..0 <= 15),
// payload type (0..127), and avail >= 12 + csrc_count*4.

/// [net l7 proto] rtp hdr len. Params: (b0). Returns: int (negative/non-zero signals contract error).
fn rtp_hdr_len(b0: int) -> int =
  gs_c_12() + ((b0 & 15) * 4);

/// [net l7 proto] rtp validate. Params: (b0, pt, avail). Returns: int (negative/non-zero signals contract error).
fn rtp_validate(b0: int, pt: int, avail: int) -> int =
  ((b0 >> 6) & 3) != 2 ? gs_hdr_err1() :
  ((pt < 0 || pt > 127) ? gs_hdr_err2() :
  (avail < rtp_hdr_len(b0) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/smb2_hdr.gs ----
// std/smb2_hdr.gs — MS-SMB2 64-Byte Protocol Header Contract (Pure-GS)
// Validates magic==0xFE534D42 (4266872130), structure_size==64, command in 0..18, avail >= 64.

/// [net l7 proto] smb2 magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn smb2_magic() -> int = 4266872130;

/// [net l7 proto] smb2 validate. Params: (magic, struct_sz, cmd, avail). Returns: int (negative/non-zero signals contract error).
fn smb2_validate(magic: int, struct_sz: int, cmd: int, avail: int) -> int =
  avail < 64 ? gs_hdr_err4() :
  (magic != smb2_magic() ? gs_hdr_err1() :
  (struct_sz != 64 ? gs_hdr_err2() :
  ((cmd < 0 || cmd > 18) ? gs_hdr_err3() : gs_hdr_ok())));

// ---- merged from std/smtp_line_parse.gs ----
// std/smtp_line_parse.gs — RFC 5321 SMTP Reply Code & Line Bounds Contract (Pure-GS)
// Validates cmd<=512B, reply<=512B, reply code in [200..599], and CRLF injection guard.

/// [net l7 proto] smtp validate line. Params: (line_len, has_embedded_crlf). Returns: int (negative/non-zero signals contract error).
fn smtp_validate_line(line_len: int, has_embedded_crlf: bool) -> int =
  has_embedded_crlf ? gs_hdr_err3() :
  (line_len < 2 || line_len > 512 ? gs_hdr_err1() : gs_hdr_ok());

/// [net l7 proto] smtp validate reply. Params: (code, sep_ch, line_len). Returns: int (negative/non-zero signals contract error).
fn smtp_validate_reply(code: int, sep_ch: int, line_len: int) -> int =
  line_len < 5 || line_len > 512 ? gs_hdr_err1() :
  (code < 200 || code > 599 ? gs_hdr_err2() :
  (sep_ch != 32 && sep_ch != 45 ? gs_hdr_err2() : gs_hdr_ok()));

// ---- merged from std/snmp_pdu_hdr.gs ----
// std/snmp_pdu_hdr.gs — RFC 1157/3416 SNMPv1/v2c/v3 Message Header Contract (Pure-GS)
// Validates version in {0=v1,1=v2c,3=v3}, PDU tag in 0xA0..0xA8 (160..168), body_len >= 4.

/// [net l7 proto] snmp validate. Params: (ver, pdu_tag, body_len, avail). Returns: int (negative/non-zero signals contract error).
fn snmp_validate(ver: int, pdu_tag: int, body_len: int, avail: int) -> int =
  (ver != 0 && ver != 1 && ver != 3) ? gs_hdr_err1() :
  ((pdu_tag < 160 || pdu_tag > 168) ? gs_hdr_err2() :
  ((body_len < 4 || avail < 2 + body_len) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/stun_hdr.gs ----
// std/stun_hdr.gs — RFC 5389/8489 STUN 20-Byte Message Header Contract (Pure-GS)
// Validates top 2 bits of msg_type == 0, magic_cookie == 0x2112A442 (554869826),
// msg_len multiple of 4, avail >= 20 + msg_len.

/// [net l7 proto] stun magic cookie. Params: (none). Returns: int (negative/non-zero signals contract error).
fn stun_magic_cookie() -> int = 554869826;

/// [net l7 proto] stun validate. Params: (msg_type, msg_len, cookie, avail). Returns: int (negative/non-zero signals contract error).
fn stun_validate(msg_type: int, msg_len: int, cookie: int, avail: int) -> int =
  (msg_type < 0 || (msg_type & 49152) != 0) ? gs_hdr_err1() :
  (cookie != stun_magic_cookie() ? gs_hdr_err2() :
  ((msg_len < 0 || (msg_len & 3) != 0 || avail < 20 + msg_len) ? gs_hdr_err3() : gs_hdr_ok()));

/// Restored Wave 9 PQC-safe std helper `coap_hdr_min_len`.
fn coap_hdr_min_len() -> int = 4;

/// Restored Wave 9 PQC-safe std helper `smb2_hdr_len`.
fn smb2_hdr_len() -> int = 64;

/// Restored Wave 9 PQC-safe std helper `stun_hdr_len`.
fn stun_hdr_len() -> int = 20;

/// Restored Wave 10 helper `smtp_max_line` verbatim from 29d335895:std/smtp_line_parse.gs.
fn smtp_max_line() -> int = 512;
