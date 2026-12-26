# GS Code Trusted Bootstrap Seed

- **Canonical seed:** `bootstrap/gs-seed.x86_64.elf` (72096 B, static zero-libc ELF64 x86_64)
- **Canonical checksum:** `bootstrap/gs-seed.x86_64.elf.sha256` (`3709a13dbb874df071e322dd625ca64e3b67dc06f7caddd59a0a110710c687dd`)
- **Invariants:** `INTERP=0 DYNAMIC=0 NEEDED=0`, `ELF64_ZERO_LIBC=PASS`, `DET=true`
- **Tracked `.elf` policy:** strictly 1 `.elf` in Git (`*.elf` in `.gitignore`, `!bootstrap/gs-seed.x86_64.elf`); derived binaries build on demand into `.gs-cache/cas/<sha256>`.

## Verified 5/5 Self-Host Fixed-Point (CAS)

Root cause of prior `4/5` mismatch (`S4 mismatch built=80191B ref=80191B`):
- 1-byte stale pre-eviction reference binary at file offset `0x2fb0` (`12208`): `ref=0x02` (`mov $0x20000,%ecx`, `131072`) vs `built=0x08` (`mov $0x80000,%ecx`, `524288`) after `src/selfhost/record-emitter.gs:445` (`rs_publish_go`) raised the `plen` limit to `524288`.
- After rebuilding S4 (and S5 post-`6da98407` seccomp-BPF fix) from source, `bootstrap/gs-seed.x86_64.elf --fixed-point` passes **`5/5_PASS` (`zero_libc=5/5`, `total_s1_s5=596443B`)**:

| Stage | Binary | Bytes | SHA-256 |
|---|---|---:|---|
| S1 | `native-source-inventory-builder-linux.elf` | 105823 | `b355ad726962c7f46b161463c7654eac6b84f1a3a59e934aa3b4cc4becf09f9d` |
| S2 | `native-source-inventory-resolver-linux.elf` | 34063 | `d4121e1c5ef879ee28d60daf13c759e4bf69d6b9d16143d8751ed99a4de581d3` |
| S3 | `native-record-projector-linux.elf` | 90335 | `56e3c004f605ccc8552d7f5fd4e65450c5f0908f65dfaeaa90a23bbfda32cd69` |
| S4 | `native-record-emitter-linux.elf` | 80191 | `6d7918c6408899c0fc924c700656c32703db9fa90b834bf8785bf0da9c03d24b` |
| S5 | `native-record-elf-linker-linux.elf` | 286031 | `95800fec5af8c57febeec5d7855abc1f89df621132bd6549e919a971853c0d96` |
