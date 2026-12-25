import std/asn1_der
import std/asn1_tlv_scan
import std/bencode_scan
import std/cidr_v6_match
import std/cli
import std/csv_field_scan
import std/dns_hdr_flags
import std/ed25519_sig_layout
import std/elf64_shdr
import std/frame-envelope

// Arena v2 expansion (880_p1_ten_mod_quad_v2_combo): deterministic zero-libc cross-module check.
fn solve(a:int, b:int) -> int =
  let ok = std_asn1_der_len_is_short(a) == 1 && asn1_tlv_validate(48, a, a, 64) == 0 && bcs_validate_depth(a) == 0 && cidr6_validate_prefix(b) == 0 && std_cli_argc_ok(b) == 1 && csvs_validate_record(b, 64, 2, 2, false) == 0 && dns_flags_validate(0, 12) == 0 && ed25519_validate_layout(32, 64, 1, false) == 0 && shdr_is_pow2_or_zero(a) && fenv_version() == 1 in
  ok ? (a + b + ed25519_max_top_byte() + fenv_version()) : -1;
