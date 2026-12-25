# `std/os-fs` & `std/sqlite-ro` (ABI v1)

Zero-libc Linux x86-64 OS/FS syscall contracts and read-only SQLite3 v3 header/page validation primitives for pure-GS agents and runtime gates (no `libc`, `libsqlite3`, `lsattr`, `stat`, Python, or Node).

## `std/os-fs` (`std/os-fs.gs`, deps: `std/bits`)
- Syscall numbers (x86-64): `openat=257`, `close=3`, `fstat=5`, `lstat=6`, `ioctl=16`, `flock=73`, `getdents64=217`, `readlinkat=267`.
- Immutable / append flags: `FS_IOC_GETFLAGS=0x80086601` (`2148034049`), `FS_IMMUTABLE_FL=0x10`, `FS_APPEND_FL=0x20`.
- Predicates: `std_osfs_is_immutable`, `std_osfs_is_append_only`, `std_osfs_mode_is_reg/dir/symlink`, `std_osfs_mode_is_writable_any` (`0o222`), `std_osfs_flock_op_valid`, `std_osfs_dirent_valid` (8-byte alignment & buffer bounds), `std_osfs_release_entry_ok(mode, fs_flags, require_imm)` (`1=OK`, `-30=writable`, `-31=missing chattr +i`).

## `std/sqlite-ro` (`std/sqlite-ro.gs`, deps: `std/bits,std/math`)
- SQLite3 v3 magic words (big-endian u32): `1397836905`, `1952784486`, `1869770081`, `1948267264` (`"SQLite format 3\0"`).
- Validators: `std_sqlite_magic_ok`, `std_sqlite_page_size_decode` (`1 -> 65536`, power-of-two `[512..32768]`), `std_sqlite_format_ver_ok`, `std_sqlite_payload_frac_ok`, `std_sqlite_text_encoding_ok`, `std_sqlite_header_valid`, `std_sqlite_db_pages_ok`, `std_sqlite_btree_page_type_valid` (`2/5/10/13`), `std_sqlite_btree_hdr_bytes` (`12/8`), `std_sqlite_change_counter_match`, `std_sqlite_queue_alert_code` (`2` on expired `SUBMITTING` leases).

## Replacing Shell Tools
- `gs_om_release_guard_gate`: replace `lsattr -d` + `stat` with raw `SYS_lstat` + `SYS_openat(O_NOFOLLOW)` + `SYS_ioctl(FS_IOC_GETFLAGS)` fed to `std_osfs_release_entry_ok`.
- `om-mail-queue-status`: validate `.sqlite3` format, page size, `db_size_pages`, and `change_counter == version_valid_for` via `std/sqlite-ro` before any read-only query, and map expired `SUBMITTING` count via `std_sqlite_queue_alert_code`.

## Verification
Run `./integration/native-os-sqlite-zero-libc/run.sh`: executes real kernel `lstat`, `ioctl(FS_IOC_GETFLAGS)`, `flock`, `readlinkat`, `getdents64`, and reads a synthetic SQLite3 v3 database header + page-1 B-tree header with zero `libc`/`libsqlite3`, forwarding all decisions to `os_sqlite_ro_gate.elf`.
