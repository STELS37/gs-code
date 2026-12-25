import std/math
import std/asn1_der
// std/tlv_ber.gs — ITU-T X.690 BER/TLV length & tag validator contract
// Pure GS module contract: reuses std/asn1_der, zero heap, rejects indefinite (0x80) & overlong length.
// Status: BER_OK=0, BER_ERR_BOUNDS=-1, BER_ERR_INDEFINITE=-2, BER_ERR_OVERLONG=-3, BER_ERR_TAG=-4, BER_MAX_LEN_BYTES=4

fn ber_tag_class(tag:int) -> int =
  (tag >> 6) & 3;

fn ber_tag_constructed(tag:int) -> int =
  (tag & 32) != 0 ? 1 : 0;

fn ber_len_bytes_ok(n:int) -> int =
  (n >= 1 && n <= 4) ? 1 : 0;
