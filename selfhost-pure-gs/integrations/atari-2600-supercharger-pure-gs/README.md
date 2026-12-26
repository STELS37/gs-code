# atari-2600-supercharger-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **Atari 2600 Starpath Supercharger (`.ar`)** 256-byte header block (`0x2000..0x20FF` mapped as `0x00..0xFF`), page table mapping, multi-load ID, and 8-bit sum checksum.

## Scope

- Header block (`256` bytes, or full `8448`-byte load):
  - `0x00..0x01`: LE16 `start_addr` in `0xF000..0xFFF8`.
  - `0x02`: `control_byte` (valid bank-config bits `0x00..0x1F`).
  - `0x03`: `num_pages` in `1..24`.
  - `0x04`: `checksum_byte` (`sum(0x00..0xFF) & 0xFF == 0x55`).
  - `0x05`: `multiload_id`.
  - `0x06..0x07`: LE16 `progress_counter`.
  - `0x10..0x27`: page table mapping (each active entry `i < num_pages` must be `<= 0x1F`).

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid Starpath Supercharger header block |
| `1` | Truncated header (`buf_len < 256`) |
| `2` | Invalid `start_addr` (expected `0xF000..0xFFF8`) |
| `3` | Invalid `control_byte` (expected `<= 0x1F`) |
| `4` | Invalid `num_pages` (expected `1..24`) |
| `5` | Invalid active page table entry (`> 0x1F`) |
| `6` | Header checksum mismatch (`sum & 0xFF != 0x55`) |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  atari_2600_supercharger_pure_gs_gate.gs atari_2600_supercharger_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 atari_2600_supercharger_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x53435230` (`1396920880`).
