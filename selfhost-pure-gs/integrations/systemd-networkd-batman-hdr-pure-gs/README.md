# systemd-networkd-batman-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[BatmanAdvanced]` `Kind=batadv` INI configuration.

- **Required section**: `[NetDev]` (`Name` `1..15`, `Kind=batadv`, `MTUBytes` `68..65535`, `Description`)
- **Optional section**: `[BatmanAdvanced]` (`GatewayMode`, `Aggregation`, `BridgeLoopAvoidance`, `DistributedArpTable`, `Fragmentation`, `HopPenalty` `0..255`, `OriginatorIntervalSec`, `RoutingAlgorithm`, `GatewayBandwidthDown`, `GatewayBandwidthUp`)
- **Rules**: `#`/`;` comments, `LF`/`CRLF`, duplicate section/key rejection, control-byte rejection
- **Magic**: `0x42415456`
- **Tests**: `46/46 PASS` (22 valid, 24 invalid)
- **ABI**: `INTERP=0 DYNAMIC=0 NEEDED=0`, `det=1`, `zero_libc=1`
- **Binary size**: `128650` B
- **Binary SHA-256**: `4c8289f7a9edd2516e857287e31b974e2e37647b2e68f1b97d7f89360fc8349c`
- **Runtime 2-run SHA-256 parity**: `5ac5b5f011ea5c6422f050fc4f35e84752a7580a33791eae636eb101b15c170f`
