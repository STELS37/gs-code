// std/pcap_pkt_hdr.gs — Classic Libpcap Global (24B) & Packet (16B) Header Contract (Pure-GS)
// Validates magic (0xa1b2c3d4 / 0xa1b23c4d), version 2.4, snaplen<=262144, incl_len<=orig_len.

fn pcap_magic_usec() -> int = 2712847316; // 0xa1b2c3d4
fn pcap_magic_nsec() -> int = 2712812621; // 0xa1b23c4d
fn pcap_max_snaplen() -> int = 262144;
fn pcap_ok() -> int = 0;
fn pcap_err_magic() -> int = -1;
fn pcap_err_ver() -> int = -2;
fn pcap_err_snap() -> int = -3;
fn pcap_err_len() -> int = -4;

fn pcap_validate_global(magic: int, v_maj: int, v_min: int, snaplen: int) -> int =
  magic != pcap_magic_usec() && magic != pcap_magic_nsec() ? pcap_err_magic() :
  (v_maj != 2 || v_min != 4 ? pcap_err_ver() :
  (snaplen <= 0 || snaplen > pcap_max_snaplen() ? pcap_err_snap() : pcap_ok()));

fn pcap_validate_pkt(incl_len: int, orig_len: int, snaplen: int, ts_sub: int, is_nsec: bool) -> int =
  incl_len < 0 || orig_len < 0 || incl_len > orig_len || incl_len > snaplen ? pcap_err_len() :
  (ts_sub < 0 || (is_nsec ? ts_sub >= 1000000000 : ts_sub >= 1000000) ? pcap_err_len() : pcap_ok());
