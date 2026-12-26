# midi-sysex-sds-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc MIDI Sample Dump Standard (SDS) SysEx packet validator (`F0 7E <cc> 01/02 ... F7`).

## Validated Contract
- Framing: `in_len >= 5`, leading `0xF0`, non-realtime universal ID `0x7E`, 7-bit `sys_ex_channel` (`0x00..0x7F`), terminating `0xF7`.
- 7-bit purity: every interior byte (`bytes[1..in_len-2]`) strictly `< 0x80`.
- Sub-ID `0x01` (Dump Header): exact length `21` bytes; extracts `channel`, 14-bit `sample_num`, `sample_format`, `loop_type`, `payload_len=16`.
- Sub-ID `0x02` (Data Packet): exact length `127` bytes (120 7-bit payload bytes, `packet_num` `0..127`); verifies 7-bit XOR checksum `bytes[125] == xor(bytes[1..124]) & 0x7F`.
- Self-tests: `44/44` positive and negative vectors covering framing, IDs, 7-bit purity, packet lengths, and XOR checksum verification.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/midi-sysex-sds-hdr-pure-gs/midi_sysex_sds_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/midi-sysex-sds-hdr-pure-gs/midi_sysex_sds_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Input: `struct.pack('<II', 8192, 0) + b'\x00' * 32768` on stdin.
- Output: `32768` bytes (`8192` LE `i32` words) on stdout.
- Header `s[7936..7943]`: `(1, 44, 44, 0, 1, 1, 1, 1396986673)` (`magic = 0x53445331` / `"SDS1"`).
- Flags `s[7944..7987]`: `44/44` per-check PASS(`1`).
