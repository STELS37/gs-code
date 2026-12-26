# amiga-icon-info-pure-gs

Pure-GS static zero-libc ELF64 validator for the AmigaOS Workbench `.info` 78-byte `DiskObject` header (magic `0xE310`) and `Gadget` bounds.

## Validated invariants
- Header length `>= 78` bytes (`0x00..0x4D`).
- BE16 `do_magic == 0xE310`, BE16 `do_version == 1`.
- `do_gadget` BE16 width and height each in `1..1024`.
- `do_type` in `1..8` (`WBDISK`, `WBDRAWER`, `WBTOOL`, `WBPROJECT`, `WBGARBAGE`, `WBDEVICE`, `WBKICK`, `WBAPPICON`).
- BE32 `do_stack_size`: bit-31 safe, either `0` or `1024..0x1000000`.
- `do_default_tool` and `do_tool_types` presence flags extracted.

## Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `amiga_icon_info_pure_gs_gate.elf` (`` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`)
- ELF / 2x build parity SHA-256: ``
- Self-tests: `44/44 PASS` (`MAGIC=0x494e464f`, `DET_SUM=990`)
- 2x runtime parity SHA-256 (`env -i PATH=""`, 32,768 B stdout): ``
