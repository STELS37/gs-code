// std/vlan_8021q_hdr.gs — IEEE 802.1Q / 802.1ad VLAN Tag Contract (Pure-GS)
// Validates TPID (0x8100 or 0x88A8), PCP in [0..7], DEI in [0..1], VID in [1..4094] (0=priority, 4095=reserved).

fn vlan_tpid_dot1q() -> int = 33024; // 0x8100
fn vlan_tpid_qinq() -> int = 34984;  // 0x88A8
fn vlan_ok() -> int = 0;
fn vlan_err_tpid() -> int = -1;
fn vlan_err_vid() -> int = -2;
fn vlan_err_tci() -> int = -3;

fn vlan_validate_tag(tpid: int, tci: int) -> int =
  tpid != vlan_tpid_dot1q() && tpid != vlan_tpid_qinq() ? vlan_err_tpid() :
  (tci < 0 || tci > 65535 ? vlan_err_tci() :
  ((tci & 4095) < 1 || (tci & 4095) > 4094 ? vlan_err_vid() : vlan_ok()));

fn vlan_vid(tci: int) -> int = tci & 4095;
fn vlan_pcp(tci: int) -> int = (tci >> 13) & 7;
