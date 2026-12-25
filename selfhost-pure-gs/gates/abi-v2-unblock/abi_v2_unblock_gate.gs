// Pure-GS ABI v2 Unblocking Contract & 0xD00 Filesystem/Dir/Crypto Gate
// Built with: scripts/gs-build.sh --ordinal -1 --regions 0 --scalars 8 --scalar-result
//             --cli --sys-fs-dir --sys-crypto --effect-mask 16 (FLAGS=0xD10)
//
// Validates ABI v2 bit composition (--cli=0x100 | --sys-fs-dir=0x400 | --sys-crypto=0x800 = 0xD00)
// and fail-closed contracts required to unblock:
//   CloudBrowser (15 .c), onec-slt-print-api-v2 (3 .c), vasya-engineering (4 .c),
//   clone-manager (5 .c), globalsystem-mail-de3-mx2 (3 .c), globalsystem-ai-cloud (50 .c),
//   integration/{slteshka,agentic-arena,native-app}/ (6 .c), mcp_webagents (256 .py).
//
// mode=0: full deterministic selftest (returns 0 iff all checks pass)
// mode=1: check_0xd00_flags(flags, effect_mask) -> 0=PASS, -205=E_EFFECT_MISSING, -206=E_BAD_FLAGS
// mode=2: check_openat_ro(open_flags, exists_flag, is_symlink, byte_len) -> 0 or -201/-208/-209
// mode=3: check_getdents64(fd, open_flags, cap) -> 0 or -209
// mode=4: check_crypto_slice(op, src_len, dst_cap) -> 0 or -203
// mode=5: check_env_desc(env_count, env_bytes, secret_hit) -> 0 or -207

fn u_bit(mask:int, p:int) -> int =
    ((mask / p) % 2) == 1 ? 1 : 0;

fn check_0xd00_flags(flags:int, eff:int) -> int =
    let has_fs_dir = u_bit(flags, 1024) in
    let has_fs_ro = u_bit(eff, 16) in
    let has_fs_rw = u_bit(eff, 32) in
    let has_unknown = flags < 0 || flags > 4095 ? 1 : 0 in
    has_unknown != 0 ? -206 :
    (has_fs_dir != 0 && has_fs_ro == 0 && has_fs_rw == 0) ? -205 : 0;

// O_DIRECTORY = 65536 (0x10000), O_NOFOLLOW = 131072 (0x20000 / octal 0400000)
fn check_openat_ro(open_flags:int, exists_flag:int, is_symlink:int, byte_len:int) -> int =
    let has_nofol = u_bit(open_flags, 131072) in
    has_nofol == 0 ? -209 :
    is_symlink != 0 ? -209 :
    exists_flag == 0 ? -201 :
    (byte_len < 0 || byte_len > 65520) ? -208 : 0;

fn check_getdents64(fd:int, open_flags:int, cap:int) -> int =
    let has_dir = u_bit(open_flags, 65536) in
    let has_nofol = u_bit(open_flags, 131072) in
    (fd < 0 || fd > 63) ? -209 :
    (has_dir == 0 || has_nofol == 0) ? -209 :
    (cap <= 0 || cap > 65536) ? -208 : 0;

// op=0: gs_sha256_slice (out>=32, len<=16777216); op=1: gs_hex_encode_slice (dst>=2*len)
fn check_crypto_slice(op:int, src_len:int, dst_cap:int) -> int =
    op == 0 ? ((src_len < 0 || src_len > 16777216 || dst_cap < 32) ? -203 : 0) :
    op == 1 ? ((src_len < 0 || src_len > 16777216 || dst_cap < src_len * 2) ? -203 : 0) : -206;

fn check_env_desc(env_count:int, env_bytes:int, secret_hit:int) -> int =
    (secret_hit != 0 || env_count < 0 || env_count > 32 || env_bytes < 0 || env_bytes > 2048) ? -207 : 0;

fn u_selftest() -> int =
    let f_d00 = 256 + 1024 + 2048 in // 0xD00 = --cli --sys-fs-dir --sys-crypto
    let of_dir = 65536 + 131072 in   // O_DIRECTORY | O_NOFOLLOW
    let s1 = check_0xd00_flags(f_d00, 16) in         // OK: fs_ro present
    let s2 = check_0xd00_flags(f_d00, 32) in         // OK: fs_rw present
    let s3 = check_0xd00_flags(f_d00, 0) in          // -205: missing fs effect
    let s4 = check_openat_ro(131072, 1, 0, 512) in   // OK
    let s5 = check_openat_ro(0, 1, 0, 512) in        // -209: missing O_NOFOLLOW
    let s6 = check_openat_ro(131072, 1, 1, 512) in   // -209: symlink rejected
    let s7 = check_openat_ro(131072, 0, 0, 0) in     // -201: missing file
    let s8 = check_openat_ro(131072, 1, 0, 70000) in // -208: oversized read
    let s9 = check_getdents64(3, of_dir, 4096) in    // OK
    let s10 = check_getdents64(3, 65536, 4096) in    // -209: missing O_NOFOLLOW
    let s11 = check_getdents64(3, 131072, 4096) in   // -209: missing O_DIRECTORY
    let s12 = check_getdents64(99, of_dir, 4096) in  // -209: bad fd
    let s13 = check_crypto_slice(0, 1024, 32) in     // OK: sha256
    let s14 = check_crypto_slice(1, 32, 64) in       // OK: hex_encode
    let s15 = check_crypto_slice(1, 32, 63) in       // -203: short dst
    let s16 = check_env_desc(8, 256, 0) in           // OK
    let s17 = check_env_desc(33, 256, 0) in          // -207: env overflow
    let s18 = check_env_desc(4, 128, 1) in           // -207: secret env denied
    // Verify all 8 blocked-repo flag profiles compose cleanly
    let r_cb  = check_0xd00_flags(256 + 512 + 1024, 48) in  // CloudBrowser
    let r_1c  = check_0xd00_flags(256 + 1024 + 2048, 48) in // onec-slt-print-api-v2
    let r_ve  = check_0xd00_flags(256 + 1024, 16) in        // vasya-engineering
    let r_cm  = check_0xd00_flags(256 + 1024 + 2048, 48) in // clone-manager
    let r_gm  = check_0xd00_flags(256 + 1024 + 2048, 48) in // globalsystem-mail-de3-mx2
    let r_aic = check_0xd00_flags(256 + 512 + 1024 + 2048, 48) in // globalsystem-ai-cloud
    let r_int = check_0xd00_flags(256 + 1024 + 2048, 16) in // integration/{slteshka,agentic-arena,native-app}
    let r_mcp = check_0xd00_flags(256 + 512 + 1024 + 2048, 48) in // mcp_webagents
    s1 != 0 ? -101 : s2 != 0 ? -102 : s3 != -205 ? -103 :
    s4 != 0 ? -104 : s5 != -209 ? -105 : s6 != -209 ? -106 :
    s7 != -201 ? -107 : s8 != -208 ? -108 : s9 != 0 ? -109 :
    s10 != -209 ? -110 : s11 != -209 ? -111 : s12 != -209 ? -112 :
    s13 != 0 ? -113 : s14 != 0 ? -114 : s15 != -203 ? -115 :
    s16 != 0 ? -116 : s17 != -207 ? -117 : s18 != -207 ? -118 :
    (r_cb + r_1c + r_ve + r_cm + r_gm + r_aic + r_int + r_mcp) != 0 ? -119 : 0;

fn main_entry(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
    mode == 0 ? u_selftest() :
    mode == 1 ? check_0xd00_flags(a, b) :
    mode == 2 ? check_openat_ro(a, b, c, d) :
    mode == 3 ? check_getdents64(a, b, c) :
    mode == 4 ? check_crypto_slice(a, b, c) :
    mode == 5 ? check_env_desc(a, b, c) : -99;
