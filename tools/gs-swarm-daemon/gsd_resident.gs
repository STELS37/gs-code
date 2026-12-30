import "gsd_cli_common.gs"
import "std/gcra_admission.gs"
// tools/gs-swarm-daemon/gsd_resident.gs
// Live Resident Zero-Libc Pure-GS Swarm & O(1) Hash-Indexed RAM Atlas Daemon (gsd-ipc.service)
// Socket: /run/gsd/gsd-ipc.sock (AF_UNIX, SOCK_STREAM; conflict-free from gsd.service --xnode)
// WAL:    <gsd_state_dir>/gsd.wal (32-byte GWL2 framed records: magic_u32, epoch_u32, shard_u32, resv_u32, val_u64, shake256_mac64)
// Commands (ASCII line protocol over persistent AF_UNIX socket):
//   PING                  -> PONG gsd-v2\n
//   STATUS                -> OK epoch=<E> tx=<T> head=<H> atlas_syms=<S> ht_entries=<N>\n
//   TX <shard> <val>      -> OCC 64-shard update + WAL append + TREE_HEAD -> OK ...\n
//   FLUSH                 -> advance epoch + WAL marker -> OK ...\n
//   ATLAS_BOOT            -> stream cached evolution/atlas-boot.txt from RAM (<1ms)\n
//   ATLAS_ROADMAP         -> stream cached evolution/atlas-roadmap.tsv from RAM (<1ms)\n
//   ATLAS_DEBT            -> stream cached evolution/atlas-debt.tsv from RAM (<1ms)\n
//   ATLAS_FIND <query>    -> O(1) FNV-1a hash lookup (<2ms) with O(N) substring fallback
//   ATLAS_QUERY <sym>     -> O(1) compact (<500 tok, <2ms) def+effect+direct callers\n
//   ATLAS_RELOAD          -> reload evolution/atlas-* + rebuild O(1) hash index in RAM\n
//   ATLAS_PATCH <tsv>     -> O(1) incremental upsert of 1 symbol line in RAM + HT (fail-closed)
//   ATLAS_STATS           -> O(1) RAM index stats (syms, dead, ht, cap)
//   ATLAS_COMPACT         -> deterministic live-only syms_buf compaction (reclaims dead bytes)
//   <invalid>             -> ERR bad_cmd\n

// Memory layout in 72 MiB mmap arena (75497472 B, base = mem):
//   [0..511]          64 x u64 shard state hashes
//   [512..519]        u64 epoch (starts at 1)
//   [520..527]        u64 tx_count
//   [528..535]        u64 tree_head (62-bit FNV-1a over 64 shards)
//   [536..543]        u64 wal_fd
//   [544..551]        u64 srv_fd
//   [552..559]        u64 ht_entries (indexed functions in O(1) hash table)
//   [560..567]        u64 boot_len
//   [568..575]        u64 roadmap_len
//   [576..583]        u64 debt_len
//   [584..591]        u64 syms_len
//   [592..599]        u64 dead_bytes (reclaimable via ATLAS_COMPACT)
//   [960..967]        u64 apl_fd (companion Atlas-Patch WAL fd)
//   [968..975]        u64 apl_stop (fail-closed replay stop flag)
//   [704..831]        scratch for file read, hash indexing & RAM search
//   [1024..1151]      sockaddr_un (sun_family=1 + "/run/gsd/gsd-ipc.sock\0", len=24)
//   [1280..1343]      sock_path "/run/gsd/gsd-ipc.sock\0" (22 bytes)
//   [1344..1407]      wal_path  "<gsd_state_dir>/gsd.wal\0" (21 bytes)
//   [1408..1535]      atlas_path scratch (128 bytes)
//   [1536..1551]      wal_rec (16 bytes)
//   [1552..1567]      apl_hdr (16 bytes: APW1 magic, len_u32, chk_u64)
//   [1600..1663]      apl_path  "<gsd_state_dir>/gsd.apl\0" (21 bytes)
//   [2048..3071]      rx_buf (1024 bytes)
//   [4096..65535]     tx_buf (61440 bytes)
//   [65536..131071]   boot_buf (64 KiB)
//   [131072..196607]  roadmap_buf (64 KiB)
//   [196608..262143]  debt_buf (64 KiB)
//   [262144..8388607] syms_buf (~7.75 MiB)
//   [600..607]        u64 callers_len (bytes loaded from atlas-callers.tsv)
//   [608..615]        u64 cht_entries (indexed caller edges in O(1) cht_buf)
//   [8388608..9437183] ht_buf (131072 x u64 = 1 MiB open-addressing hash table)
//   [2032..2039]         u64 sr_cache_len (ATLAS_SWARM_READY cached response length)
//   [2040..2047]         u64 sr_cache_rl  (roadmap_len key for sr_cache)
//   [22020096..30146095] syms_buf staging (maxl = 8126000 B)
//   [37748736..54525735] callers_buf (16 MiB, maxl = 16777000 B atlas-callers.tsv: callee\tloc\tfn\n)
//   [54525952..71302951] stg_callers_buf (16 MiB staging, maxl = 16777000 B)
//   [73500000..73565535] sr_cache_buf (64 KiB precomputed ATLAS_SWARM_READY response, max 61440 B)
//   [75497000..75497471] write_all scratch ctx



/// Stores write u64 value into the daemon memory buffer.
effect(mmap) fn gsd_put_u64(b:int, off:int, v:int) -> int =
  buf_set_u64(b, off, v) & 0;

/// Reads read u64 value from the buffer or descriptor.
effect(mmap) fn gsd_get_u64(b:int, off:int) -> int =
  buf_u64(b, off);

/// Resident daemon helper implementing mix62.
effect(mmap) fn gsd_mix62(h:int, v:int) -> int =
  let x = ((h ^ (v & 4611686018427387903)) * 1099511628211) & 4611686018427387903 in
  x == 0 ? 1 : x;

/// Performs one fold/loop step for head in the resident daemon.
effect(mmap) fn gsd_head_step(h:int, i:int, mem:int) -> int = gsd_mix62(h, buf_u64(mem, i * 8));

/// Resident daemon helper implementing recompute head.
effect(mmap) fn gsd_recompute_head(mem:int) -> int =
  let h = iterate(gsd_head_step, 64, 1469598103934665603, mem) in let u = buf_set_u64(mem, 528, h) in
  h + (u & 0);

/// Resident daemon helper implementing apply rec.
effect(mmap) fn gsd_apply_rec(mem:int, ep:int, sh:int, val:int) -> int =
  let s = sh & 63 in let u_ep = ep > buf_u64(mem, 512) ? buf_set_u64(mem, 512, ep) : 0 in
  sh == 255 ? (u_ep & 0) : (
    let prev = buf_u64(mem, s * 8) in let nxt = gsd_mix62(prev == 0 ? (1000003 + s) : prev, val) in let u0 = buf_set_u64(mem, s * 8, nxt) in let u1 = buf_set_u64(mem, 520, buf_u64(mem, 520) + 1) in
    (u_ep + u0 + u1) & 0
  );

// --- PQC-Only FIPS 202 SHAKE256 keyed MAC for GWL2 WAL (aligned with GSCASL2) ---
// Arena slots:
//   [1832..1839]        u64 wal_key_loaded (1 if <gsd_state_dir>/auth.key loaded >=8 bytes)
//   [35717120..35717151] wal_key (32 bytes, zero-padded <gsd_state_dir>/auth.key)
//   [35717152..35717215] wal_mac_msg (56 bytes: key32 || GWL2 || ep32 || sh32 || resv32 || val64)
//   [35717216..35717247] wal_mac_out (32 bytes SHAKE256-256 digest)
//   [35717280..35717919] Keccak-f1600 state/scratch/RC (same layout as gsd_loop_server.gs)
/// Resident daemon helper implementing gwl sb.
effect(mmap) fn gwl_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255) & 0;
/// Resident daemon helper implementing gwl ub.
effect(mmap) fn gwl_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Resident daemon helper implementing gwl p64.
effect(mmap) fn gwl_p64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;
/// Resident daemon helper implementing gwl rotl64.
effect(mmap) fn gwl_rotl64(x:int, n:int) -> int = n == 0 ? x : ((x << n) | ((x >> (64 - n)) & ((1 << n) - 1)));

/// Resident daemon helper implementing gwl keccak init rc.
effect(mmap) fn gwl_keccak_init_rc(kb:int) -> int =
  let z0 = gwl_p64(kb, 440, 1) + gwl_p64(kb, 448, 32898) +
           gwl_p64(kb, 456, -9223372036854742902) + gwl_p64(kb, 464, -9223372034707259392) +
           gwl_p64(kb, 472, 32907) + gwl_p64(kb, 480, 2147483649) in
  let z1 = gwl_p64(kb, 488, -9223372034707259263) + gwl_p64(kb, 496, -9223372036854743031) +
           gwl_p64(kb, 504, 138) + gwl_p64(kb, 512, 136) +
           gwl_p64(kb, 520, 2147516425) + gwl_p64(kb, 528, 2147483658) in
  let z2 = gwl_p64(kb, 536, 2147516555) + gwl_p64(kb, 544, -9223372036854775669) +
           gwl_p64(kb, 552, -9223372036854742903) + gwl_p64(kb, 560, -9223372036854743037) +
           gwl_p64(kb, 568, -9223372036854743038) + gwl_p64(kb, 576, -9223372036854775680) in
  let z3 = gwl_p64(kb, 584, 32778) + gwl_p64(kb, 592, -9223372034707292150) +
           gwl_p64(kb, 600, -9223372034707259263) + gwl_p64(kb, 608, -9223372036854742912) +
           gwl_p64(kb, 616, 2147483649) + gwl_p64(kb, 624, -9223372034707259384) in
  (z0 + z1 + z2 + z3) & 0;

/// Resident daemon helper implementing gwl zero a.
effect(mmap) fn gwl_zero_a(acc:int, i:int, kb:int) -> int = acc + gwl_p64(kb, i * 8, 0);

/// Performs one fold/loop step for gwl round in the resident daemon.
effect(mmap) fn gwl_round_step(acc:int, r:int, kb:int) -> int =
  let c0 = buf_u64(kb, 0) ^ buf_u64(kb, 40) ^ buf_u64(kb, 80) ^ buf_u64(kb, 120) ^ buf_u64(kb, 160) in let c1 = buf_u64(kb, 8) ^ buf_u64(kb, 48) ^ buf_u64(kb, 88) ^ buf_u64(kb, 128) ^ buf_u64(kb, 168) in
  let c2 = buf_u64(kb, 16) ^ buf_u64(kb, 56) ^ buf_u64(kb, 96) ^ buf_u64(kb, 136) ^ buf_u64(kb, 176) in let c3 = buf_u64(kb, 24) ^ buf_u64(kb, 64) ^ buf_u64(kb, 104) ^ buf_u64(kb, 144) ^ buf_u64(kb, 184) in
  let c4 = buf_u64(kb, 32) ^ buf_u64(kb, 72) ^ buf_u64(kb, 112) ^ buf_u64(kb, 152) ^ buf_u64(kb, 192) in let d0 = c4 ^ gwl_rotl64(c1, 1) in let d1 = c0 ^ gwl_rotl64(c2, 1) in let d2 = c1 ^ gwl_rotl64(c3, 1) in
  let d3 = c2 ^ gwl_rotl64(c4, 1) in let d4 = c3 ^ gwl_rotl64(c0, 1) in
  let z0 = gwl_p64(kb, 240, buf_u64(kb, 0) ^ d0) +
           gwl_p64(kb, 320, gwl_rotl64(buf_u64(kb, 8) ^ d1, 1)) +
           gwl_p64(kb, 400, gwl_rotl64(buf_u64(kb, 16) ^ d2, 62)) +
           gwl_p64(kb, 280, gwl_rotl64(buf_u64(kb, 24) ^ d3, 28)) +
           gwl_p64(kb, 360, gwl_rotl64(buf_u64(kb, 32) ^ d4, 27)) +
           gwl_p64(kb, 368, gwl_rotl64(buf_u64(kb, 40) ^ d0, 36)) +
           gwl_p64(kb, 248, gwl_rotl64(buf_u64(kb, 48) ^ d1, 44)) +
           gwl_p64(kb, 328, gwl_rotl64(buf_u64(kb, 56) ^ d2, 6)) +
           gwl_p64(kb, 408, gwl_rotl64(buf_u64(kb, 64) ^ d3, 55)) +
           gwl_p64(kb, 288, gwl_rotl64(buf_u64(kb, 72) ^ d4, 20)) +
           gwl_p64(kb, 296, gwl_rotl64(buf_u64(kb, 80) ^ d0, 3)) +
           gwl_p64(kb, 376, gwl_rotl64(buf_u64(kb, 88) ^ d1, 10)) +
           gwl_p64(kb, 256, gwl_rotl64(buf_u64(kb, 96) ^ d2, 43)) +
           gwl_p64(kb, 336, gwl_rotl64(buf_u64(kb, 104) ^ d3, 25)) +
           gwl_p64(kb, 416, gwl_rotl64(buf_u64(kb, 112) ^ d4, 39)) +
           gwl_p64(kb, 424, gwl_rotl64(buf_u64(kb, 120) ^ d0, 41)) +
           gwl_p64(kb, 304, gwl_rotl64(buf_u64(kb, 128) ^ d1, 45)) +
           gwl_p64(kb, 384, gwl_rotl64(buf_u64(kb, 136) ^ d2, 15)) +
           gwl_p64(kb, 264, gwl_rotl64(buf_u64(kb, 144) ^ d3, 21)) +
           gwl_p64(kb, 344, gwl_rotl64(buf_u64(kb, 152) ^ d4, 8)) +
           gwl_p64(kb, 352, gwl_rotl64(buf_u64(kb, 160) ^ d0, 18)) +
           gwl_p64(kb, 432, gwl_rotl64(buf_u64(kb, 168) ^ d1, 2)) +
           gwl_p64(kb, 312, gwl_rotl64(buf_u64(kb, 176) ^ d2, 61)) +
           gwl_p64(kb, 392, gwl_rotl64(buf_u64(kb, 184) ^ d3, 56)) +
           gwl_p64(kb, 272, gwl_rotl64(buf_u64(kb, 192) ^ d4, 14)) in
  let k2 = kb + (z0 & 0) in let t0 = buf_u64(k2, 240) in let t1 = buf_u64(k2, 248) in let t2 = buf_u64(k2, 256) in let t3 = buf_u64(k2, 264) in let t4 = buf_u64(k2, 272) in
  let z1 = gwl_p64(k2, 0,  t0 ^ ((t1 ^ -1) & t2) ^ buf_u64(k2, 440 + r * 8)) +
           gwl_p64(k2, 8,  t1 ^ ((t2 ^ -1) & t3)) + gwl_p64(k2, 16, t2 ^ ((t3 ^ -1) & t4)) +
           gwl_p64(k2, 24, t3 ^ ((t4 ^ -1) & t0)) + gwl_p64(k2, 32, t4 ^ ((t0 ^ -1) & t1)) in
  let u0 = buf_u64(k2, 280) in let u1 = buf_u64(k2, 288) in let u2 = buf_u64(k2, 296) in let u3 = buf_u64(k2, 304) in let u4 = buf_u64(k2, 312) in
  let z2 = gwl_p64(k2, 40, u0 ^ ((u1 ^ -1) & u2)) + gwl_p64(k2, 48, u1 ^ ((u2 ^ -1) & u3)) +
           gwl_p64(k2, 56, u2 ^ ((u3 ^ -1) & u4)) + gwl_p64(k2, 64, u3 ^ ((u4 ^ -1) & u0)) +
           gwl_p64(k2, 72, u4 ^ ((u0 ^ -1) & u1)) in
  let v0 = buf_u64(k2, 320) in let v1 = buf_u64(k2, 328) in let v2 = buf_u64(k2, 336) in let v3 = buf_u64(k2, 344) in let v4 = buf_u64(k2, 352) in
  let z3 = gwl_p64(k2, 80, v0 ^ ((v1 ^ -1) & v2)) + gwl_p64(k2, 88, v1 ^ ((v2 ^ -1) & v3)) +
           gwl_p64(k2, 96, v2 ^ ((v3 ^ -1) & v4)) + gwl_p64(k2, 104, v3 ^ ((v4 ^ -1) & v0)) +
           gwl_p64(k2, 112, v4 ^ ((v0 ^ -1) & v1)) in
  let w0 = buf_u64(k2, 360) in let w1 = buf_u64(k2, 368) in let w2 = buf_u64(k2, 376) in let w3 = buf_u64(k2, 384) in let w4 = buf_u64(k2, 392) in
  let z4 = gwl_p64(k2, 120, w0 ^ ((w1 ^ -1) & w2)) + gwl_p64(k2, 128, w1 ^ ((w2 ^ -1) & w3)) +
           gwl_p64(k2, 136, w2 ^ ((w3 ^ -1) & w4)) + gwl_p64(k2, 144, w3 ^ ((w4 ^ -1) & w0)) +
           gwl_p64(k2, 152, w4 ^ ((w0 ^ -1) & w1)) in
  let y0 = buf_u64(k2, 400) in let y1 = buf_u64(k2, 408) in let y2 = buf_u64(k2, 416) in let y3 = buf_u64(k2, 424) in let y4 = buf_u64(k2, 432) in
  let z5 = gwl_p64(k2, 160, y0 ^ ((y1 ^ -1) & y2)) + gwl_p64(k2, 168, y1 ^ ((y2 ^ -1) & y3)) +
           gwl_p64(k2, 176, y2 ^ ((y3 ^ -1) & y4)) + gwl_p64(k2, 184, y3 ^ ((y4 ^ -1) & y0)) +
           gwl_p64(k2, 192, y4 ^ ((y0 ^ -1) & y1)) in
  acc + ((z1 + z2 + z3 + z4 + z5) & 0);

// Arena slots for dual-key auth.key window & CKP1 compaction:
//   [1840..1847] u64 wal_prev_key_loaded (1 if <gsd_state_dir>/auth.key.prev loaded >=8 bytes)
//   [1848..1855] u64 wal_rec_count (GWL2 records since last compaction)
//   [1856..1863] u64 ckp_count (compactions completed)
//   [1864..1871] u64 ckp_loaded (1 if valid CKP1 loaded on boot)
//   [35717920..35717951] wal_prev_key (32 bytes, zero-padded)
//   [35717952..35718527] ckp_buf (552 bytes CKP1 frame)
//   [35718528..35718591] ckp_path ("<gsd_state_dir>/gsd-ipc.ckp\0")
//   [35718592..35718655] ckp_tmp_path ("<gsd_state_dir>/gsd-ipc.ckp.tmp\0")
//   [35718656..35718719] ckp_dir_path ("<gsd_state_dir>\0")

// Single-block keyed SHAKE256 MAC with explicit key pointer (56B < 136B rate)
/// Resident daemon helper implementing WAL check k.
effect(mmap) fn gsd_wal_chk_k(mem:int, key:int, ep:int, sh:int, val:int) -> int =
  let msg = mem + 35717152 in let kb = mem + 35717280 in
  let u_m = gwl_p64(msg, 0, buf_u64(key, 0)) +
            gwl_p64(msg, 8, buf_u64(key, 8)) +
            gwl_p64(msg, 16, buf_u64(key, 16)) +
            gwl_p64(msg, 24, buf_u64(key, 24)) +
            gsd_c_put_u32_le(msg, 32, 843863879) +
            gsd_c_put_u32_le(msg, 36, ep & 4294967295) +
            gsd_c_put_u32_le(msg, 40, sh & 4294967295) +
            gsd_c_put_u32_le(msg, 44, 0) +
            gwl_p64(msg, 48, val) in
  let z = iterate(gwl_zero_a, 25, 0, kb + (u_m & 0)) in
  let x = gwl_p64(kb, 0, buf_u64(msg, 0)) +
          gwl_p64(kb, 8, buf_u64(msg, 8)) +
          gwl_p64(kb, 16, buf_u64(msg, 16)) +
          gwl_p64(kb, 24, buf_u64(msg, 24)) +
          gwl_p64(kb, 32, buf_u64(msg, 32)) +
          gwl_p64(kb, 40, buf_u64(msg, 40)) +
          gwl_p64(kb, 48, buf_u64(msg, 48)) in
  let p0 = gwl_sb(kb, 56, 31) in let p1 = gwl_sb(kb, 135, 128) in let f = iterate(gwl_round_step, 24, 0, kb + ((z + x + p0 + p1) & 0)) in
  buf_u64(kb + (f & 0), 0);

/// Resident daemon helper implementing WAL check.
effect(mmap) fn gsd_wal_chk(mem:int, ep:int, sh:int, val:int) -> int = gsd_wal_chk_k(mem, mem + 35717120, ep, sh, val);

/// Performs one fold/loop step for gwl xor block136 in the resident daemon.
effect(mmap) fn gwl_xor_block136_step(acc:int, i:int, kb:int) -> int = acc;

/// Resident daemon helper implementing gwl xor byte.
effect(mmap) fn gwl_xor_byte(kb:int, off:int, b:int) -> int = gwl_sb(kb, off, (gwl_ub(kb, off) ^ (b & 255)));

/// Performs one fold/loop step for gwl absorb checkpoint in the resident daemon.
effect(mmap) fn gwl_absorb_ckp_step(kb:int, i:int, src:int) -> int =
  let b = gwl_ub(src, i) in let pos = (32 + i) % 136 in let u = gwl_xor_byte(kb, pos, b) in let perm = (pos == 135) ? iterate(gwl_round_step, 24, 0, kb + (u & 0)) : 0 in
  kb + ((u + perm) & 0);

// Multi-block keyed FIPS 202 SHAKE256 MAC over key32 || ckp[0..543] (576 B = 4*136 + 32)
/// Resident daemon helper implementing checkpoint mac k.
effect(mmap) fn gsd_ckp_mac_k(mem:int, key:int, ckp:int) -> int =
  let kb = mem + 35717280 in let z = iterate(gwl_zero_a, 25, 0, kb) in
  let xk = gwl_p64(kb, 0, buf_u64(key, 0)) +
           gwl_p64(kb, 8, buf_u64(key, 8)) +
           gwl_p64(kb, 16, buf_u64(key, 16)) +
           gwl_p64(kb, 24, buf_u64(key, 24)) in
  let kb2 = iterate(gwl_absorb_ckp_step, 544, kb + ((z + xk) & 0), ckp) in let p0 = gwl_xor_byte(kb2, 32, 31) in let p1 = gwl_xor_byte(kb2, 135, 128) in let f = iterate(gwl_round_step, 24, 0, kb2 + ((p0 + p1) & 0)) in
  buf_u64(kb2 + (f & 0), 0);

/// Writes write auth key path bytes into the target buffer.
effect(mmap) fn gsd_write_auth_key_path(dst:int) -> int =
  // "<gsd_state_dir>/auth.key\0" (22 bytes)
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_w8(dst, p, 8391720336851429167) in let p = gsd_emit_pack8(dst, p, 521392565864, 5) in
  gsd_emit_b(dst, p, 0) & 0;

/// Writes write auth prev key path bytes into the target buffer.
effect(mmap) fn gsd_write_auth_prev_key_path(dst:int) -> int =
  // "<gsd_state_dir>/auth.key.prev\0" (27 bytes)
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_w8(dst, p, 8391720336851429167) in let p = gsd_emit_w8(dst, p, 8246142016642821736) in let p = gsd_emit_pack8(dst, p, 30309, 2) in
  gsd_emit_b(dst, p, 0) & 0;

/// Writes write checkpoint path bytes into the target buffer.
effect(mmap) fn gsd_write_ckp_path(dst:int) -> int =
  // "<gsd_state_dir>/gsd-ipc.ckp\0" (25 bytes)
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_w8(dst, p, 7238242479360927535) in let p = gsd_emit_w8(dst, p, 8100677405643925805) in
  gsd_emit_b(dst, p, 0) & 0;

/// Writes write checkpoint tmp path bytes into the target buffer.
effect(mmap) fn gsd_write_ckp_tmp_path(dst:int) -> int =
  // "<gsd_state_dir>/gsd-ipc.ckp.tmp\0" (29 bytes)
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_w8(dst, p, 7238242479360927535) in
  let p = gsd_emit_w8(dst, p, 8100677405643925805) in let p = gsd_emit_pack8(dst, p, 1886221358, 4) in
  gsd_emit_b(dst, p, 0) & 0;

/// Writes write checkpoint dir path bytes into the target buffer.
effect(mmap) fn gsd_write_ckp_dir_path(dst:int) -> int =
  // "<gsd_state_dir>\0" (13 bytes)
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_pack8(dst, p, 1685284655, 4) in
  gsd_emit_b(dst, p, 0) & 0;

/// Loads load WAL key from disk into the daemon arena buffer.
effect(mmap, fs_ro, read, close) fn gsd_load_wal_key(mem:int) -> int =
  let key = mem + 35717120 in let pkey = mem + 35717920 in let z0 = gwl_p64(key, 0, 0) + gwl_p64(key, 8, 0) + gwl_p64(key, 16, 0) + gwl_p64(key, 24, 0) in
  let z1 = gwl_p64(pkey, 0, 0) + gwl_p64(pkey, 8, 0) + gwl_p64(pkey, 16, 0) + gwl_p64(pkey, 24, 0) in let pbuf = mem + 1408 in
  let u0 = gsd_write_auth_key_path(pbuf + ((z0 + z1) & 0)) in let kfd = sys_openat(0 - 100, pbuf + (u0 & 0), 131072, 0) in
  let r0 = kfd < 0 ? buf_set_u64(mem, 1832, 0) : (
    let nr = sys_read(kfd, key, 32) in let cl = sys_close(kfd) in
    buf_set_u64(mem, 1832, nr >= 8 ? 1 : 0) + (cl & 0)
  ) in
  let u1 = gsd_write_auth_prev_key_path(pbuf + (r0 & 0)) in let pfd = sys_openat(0 - 100, pbuf + (u1 & 0), 131072, 0) in
  pfd < 0 ? buf_set_u64(mem, 1840, 0) : (
    let pnr = sys_read(pfd, pkey, 32) in let pcl = sys_close(pfd) in
    buf_set_u64(mem, 1840, pnr >= 8 ? 1 : 0) + (pcl & 0)
  );

/// Resident daemon helper implementing checkpoint copy to.
effect(mmap) fn gsd_ckp_copy_to(dst:int, i:int, src:int) -> int =
  let u = gwl_p64(dst, i * 8, buf_u64(src, i * 8)) in
  dst + (u & 0);

// Load signed CKP1 (<gsd_state_dir>/gsd-ipc.ckp) verifying dual-key SHAKE256 MAC (fail-closed)
/// Loads load checkpoint from disk into the daemon arena buffer.
effect(mmap, fs_ro, read, close) fn gsd_load_ckp(mem:int) -> int =
  buf_u64(mem, 1832) == 0 ? 0 : (
    let ckp_path = mem + 35718528 in let ckp = mem + 35717952 in let fd = sys_openat(0 - 100, ckp_path, 131072, 0) in
    fd < 0 ? buf_set_u64(mem, 1864, 0) : (
      let nr = sys_read(fd, ckp, 552) in let cl = sys_close(fd) in
      nr != 552 ? buf_set_u64(mem, 1864, 0) + (cl & 0) : (
        let magic = gsd_c_get_u32_le(ckp, 0) in let ver = gsd_c_get_u32_le(ckp, 4) in let mac = buf_u64(ckp, 544) in let m_cur = gsd_ckp_mac_k(mem, mem + 35717120, ckp) in
        let m_prev = buf_u64(mem, 1840) == 1 ? gsd_ckp_mac_k(mem, mem + 35717920, ckp) : 0 in let mac_ok = (mac == m_cur || (buf_u64(mem, 1840) == 1 && mac == m_prev)) ? 1 : 0 in
        (magic == 827345731 && ver == 1 && mac_ok == 1) ? (
          let u_ep = buf_set_u64(mem, 512, buf_u64(ckp, 8)) in let u_tx = buf_set_u64(mem, 520, buf_u64(ckp, 16)) in let u_hd = buf_set_u64(mem, 528, buf_u64(ckp, 24)) in
          let u_sh = iterate(gsd_ckp_copy_to, 64, mem + ((u_ep + u_tx + u_hd) & 0), ckp + 32) in
          buf_set_u64(mem + (u_sh & 0), 1864, 1) + (cl & 0)
        ) : buf_set_u64(mem, 1864, 0) + (cl & 0)
      )
    )
  );

// Atomic compaction: write signed CKP1 -> fsync -> rename -> fsync dir -> ftruncate WAL -> fsync WAL
/// Resident daemon helper implementing compact WAL.
effect(mmap, fs_ro, fs_rw, write, close) fn gsd_compact_wal(mem:int) -> int =
  buf_u64(mem, 1832) == 0 ? 0 : (
    let ckp = mem + 35717952 in let u0 = gsd_c_put_u32_le(ckp, 0, 827345731) in let u1 = gsd_c_put_u32_le(ckp, 4, 1) in let u2 = buf_set_u64(ckp, 8, buf_u64(mem, 512)) in
    let u3 = buf_set_u64(ckp, 16, buf_u64(mem, 520)) in let u4 = buf_set_u64(ckp, 24, buf_u64(mem, 528)) in let u5 = iterate(gsd_ckp_copy_to, 64, ckp + 32 + ((u0 + u1 + u2 + u3 + u4) & 0), mem) in
    let mac = gsd_ckp_mac_k(mem + (u5 & 0), mem + 35717120, ckp) in let u6 = buf_set_u64(ckp, 544, mac) in let tfd = sys_openat(0 - 100, mem + 35718592 + (u6 & 0), 131649, 384) in
    tfd < 0 ? 0 : (
      let nw = sys_write(tfd, ckp, 552) in let fs = nw == 552 ? sys_fsync(tfd) : (0 - 1) in let cl = sys_close(tfd) in
      (nw == 552 && fs == 0 && cl == 0) ? (
        let rn = sys_rename(mem + 35718592, mem + 35718528) in
        rn != 0 ? 0 : (
          let dfd = sys_openat(0 - 100, mem + 35718656, 131072, 0) in let dfs = dfd >= 0 ? (sys_fsync(dfd) + sys_close(dfd)) : 0 in let wfd = buf_u64(mem, 536) in let tr = wfd >= 0 ? (sys_ftruncate(wfd, 0) + sys_fsync(wfd)) : 0 in
          let ur = buf_set_u64(mem, 1848, 0) in let uc = buf_set_u64(mem, 1856, buf_u64(mem, 1856) + 1) in
          1 + ((dfs + tr + ur + uc) & 0)
        )
      ) : 0
    )
  );

/// Performs one fold/loop step for replay in the resident daemon.
effect(mmap) fn gsd_replay_step(mem:int, i:int, rbuf:int) -> int =
  (buf_u64(mem, 1824) != 0 || buf_u64(mem, 1832) == 0) ? (mem + (i & 0)) : (
    let off = i * 32 in let magic = gsd_c_get_u32_le(rbuf, off) in let ep = gsd_c_get_u32_le(rbuf, off + 4) in let sh = gsd_c_get_u32_le(rbuf, off + 8) in let resv = gsd_c_get_u32_le(rbuf, off + 12) in let val = buf_u64(rbuf, off + 16) in
    let chk = buf_u64(rbuf, off + 24) in let cur_ok = chk == gsd_wal_chk_k(mem, mem + 35717120, ep, sh, val) ? 1 : 0 in
    let prev_ok = (cur_ok == 0 && buf_u64(mem, 1840) == 1 && chk == gsd_wal_chk_k(mem, mem + 35717920, ep, sh, val)) ? 1 : 0 in
    let ok = (magic == 843863879 && resv == 0 && ep > 0 && (sh <= 63 || sh == 255) && (cur_ok == 1 || prev_ok == 1)) ? 1 : 0 in
    ok == 1 ? (
      let u = gsd_apply_rec(mem, ep, sh, val) in let rc = buf_set_u64(mem, 1848, buf_u64(mem, 1848) + 1) in
      mem + ((u + rc) & 0)
    ) : (
      let st = buf_set_u64(mem, 1824, 1) in
      mem + (st & 0)
    )
  );

/// Writes emit b bytes into the target buffer.
effect(mmap) fn gsd_emit_b(out:int, pos:int, c:int) -> int =
  let u = buf_set_byte(out, pos, c & 255) in pos + 1 + (u & 0);

/// Writes 8 little-endian bytes from w into out at pos in a single u64 store.
effect(mmap) fn gsd_emit_w8(out:int, pos:int, w:int) -> int =
  let u = buf_set_u64(out, pos, w) in pos + 8 + (u & 0);

/// Writes emit pack8 bytes into the target buffer.
effect(mmap) fn gsd_emit_pack8(out:int, pos:int, w:int, n:int) -> int =
  n == 8 ? gsd_emit_w8(out, pos, w) : (
    let p1 = gsd_emit_b(out, pos, w & 255) in let p2 = n > 1 ? gsd_emit_b(out, p1, (w >> 8) & 255) : p1 in
    let p3 = n > 2 ? gsd_emit_b(out, p2, (w >> 16) & 255) : p2 in let p4 = n > 3 ? gsd_emit_b(out, p3, (w >> 24) & 255) : p3 in
    let p5 = n > 4 ? gsd_emit_b(out, p4, (w >> 32) & 255) : p4 in let p6 = n > 5 ? gsd_emit_b(out, p5, (w >> 40) & 255) : p5 in
    n > 6 ? gsd_emit_b(out, p6, (w >> 48) & 255) : p6
  );

/// Writes write socket path bytes into the target buffer.
effect(mmap) fn gsd_write_sock_path(dst:int) -> int =
  // "/run/gsd/gsd-ipc.sock\0" (22 bytes)
  let p = gsd_emit_w8(dst, 0, 7238242479528833583) in let p = gsd_emit_w8(dst, p, 7165342650826188591) in let p = gsd_emit_pack8(dst, p, 461229749038, 6) in
  p & 0;

/// Writes write WAL path bytes into the target buffer.
effect(mmap) fn gsd_write_wal_path(dst:int) -> int =
  // "<gsd_state_dir>/gsd.wal\0" (21 bytes)
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_w8(dst, p, 7238242479360927535) in let p = gsd_emit_pack8(dst, p, 1818326830, 5) in
  p & 0;

/// Writes write atlas prefix bytes into the target buffer.
effect(mmap) fn gsd_write_atlas_prefix(dst:int) -> int =
  // "<gs_repo_root>/evolution/atlas-" (38 bytes)
  let p = gsd_emit_w8(dst, 0, 8030604434708001583) in let p = gsd_emit_w8(dst, p, 8315667409883325802) in
  let p = gsd_emit_w8(dst, p, 8531277181646496557) in let p = gsd_emit_w8(dst, p, 3417791665936886895) in let p = gsd_emit_pack8(dst, p, 495555736673, 5) in
  gsd_emit_b(dst, p, 45);

/// Writes write atlas prefix primary bytes into the target buffer.
effect(mmap) fn gsd_write_atlas_prefix_primary(dst:int) -> int =
  // "<gsd_state_dir>/atlas-" (19 bytes, primary; falls back to legacy <gs_repo_root>/evolution/atlas-)
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_w8(dst, p, 7814978109571295023) in let p = gsd_emit_pack8(dst, p, 29537, 2) in
  gsd_emit_b(dst, p, 45);

/// Writes write atlas suffix bytes into the target buffer.
effect(mmap) fn gsd_write_atlas_suffix(dst:int, p:int, kind:int) -> int =
  kind == 0 ? (
    let p = gsd_emit_w8(dst, p, 8392585648475696994) in
    gsd_emit_b(dst, p, 0) & 0
  ) :
  kind == 1 ? (
    let p = gsd_emit_w8(dst, p, 3346281645599715186) in let p = gsd_emit_pack8(dst, p, 7762804, 3) in
    gsd_emit_b(dst, p, 0) & 0
  ) :
  kind == 2 ? (
    let p = gsd_emit_w8(dst, p, 8535293461667145060) in
    gsd_emit_b(dst, p, 0) & 0
  ) : kind == 4 ? (
    let p = gsd_emit_w8(dst, p, 3347144728002716003) in let p = gsd_emit_pack8(dst, p, 7762804, 3) in
    gsd_emit_b(dst, p, 0) & 0
  ) : (
    let p = gsd_emit_w8(dst, p, 3347138173714921843) in let p = gsd_emit_pack8(dst, p, 7762804, 3) in
    gsd_emit_b(dst, p, 0) & 0
  );

/// Performs one fold/loop step for read loop in the resident daemon.
effect(mmap, read) fn gsd_read_loop_step(tot:int, i:int, mem:int) -> int =
  let fd = buf_u64(mem, 704) in let dst = buf_u64(mem, 712) in let maxl = buf_u64(mem, 720) in let done = buf_u64(mem, 728) in
  (done == 1 || tot >= maxl) ? tot : (
    let rem = maxl - tot in let n = sys_read(fd, dst + tot, rem) in
    n <= 0 ? (let u = buf_set_u64(mem, 728, 1) in tot + ((u + i) & 0)) : (tot + n + (i & 0))
  );

/// Writes write atlas path bytes into the target buffer.
effect(mmap) fn gsd_write_atlas_path(dst:int, kind:int) -> int = gsd_write_atlas_suffix(dst, gsd_write_atlas_prefix(dst), kind);

/// Resident daemon helper implementing open atlas file.
effect(mmap, fs_ro, read, close) fn gsd_open_atlas_file(pbuf:int, kind:int) -> int =
  let p0 = gsd_write_atlas_prefix_primary(pbuf) in let u0 = gsd_write_atlas_suffix(pbuf, p0, kind) in let fd0 = sys_openat(0 - 100, pbuf + (u0 & 0), 131072, 0) in
  fd0 >= 0 ? fd0 : (
    let u1 = gsd_write_atlas_path(pbuf, kind) in
    sys_openat(0 - 100, pbuf + (u1 & 0), 131072, 0)
  );

/// Loads load atlas file from disk into the daemon arena buffer.
effect(mmap, fs_ro, read, close) fn gsd_load_atlas_file(mem:int, kind:int, dst:int, maxl:int) -> int =
  let pbuf = mem + 1408 in let fd = gsd_open_atlas_file(pbuf, kind) in
  fd < 0 ? 0 : (
    let u1 = buf_set_u64(mem, 704, fd) in let u2 = buf_set_u64(mem, 712, dst) in let u3 = buf_set_u64(mem, 720, maxl) in let u4 = buf_set_u64(mem, 728, 0) in
    let tot = iterate(gsd_read_loop_step, 64, 0, mem + ((u1 + u2 + u3 + u4) & 0)) in let ovf = tot == maxl ? (sys_read(fd, pbuf, 1) > 0 ? 1 : 0) : 0 in let cl = sys_close(fd) in
    ovf == 1 ? ((0 - 1) + (cl & 0)) : (tot + (cl & 0))
  );

// --- O(1) 131,072-bucket FNV-1a Hash Index over column 2 (function name) ---
/// Performs one fold/loop step for ht clear in the resident daemon.
effect(mmap) fn gsd_ht_clear_step(acc:int, i:int, ht:int) -> int =
  let o = i << 5 in
  let u = buf_set_u64(ht, o, 0) + buf_set_u64(ht, o + 8, 0) + buf_set_u64(ht, o + 16, 0) + buf_set_u64(ht, o + 24, 0) in
  acc + (u & 0);

/// Performs one fold/loop step for ht insert in the resident daemon.
effect(mmap) fn gsd_ht_insert_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let ht = mem + 8388608 in let b0 = buf_u64(mem, 776) in let packed = buf_u64(mem, 784) in let slot = ((b0 + k) & 131071) * 8 in let cur = buf_u64(ht, slot) in
    cur == 0 ? (
      let u0 = buf_set_u64(ht, slot, packed) in let u1 = buf_set_u64(mem, 552, buf_u64(mem, 552) + 1) in
      1 + ((u0 + u1) & 0)
    ) : 0
  );

// --- 32 KiB (262,144-bit) Zero-False-Negative Trigram Bloom Filter at mem[16737280..16770047] ---
// 128 KiB 64-chunk 3g+4g bitmask (16384 x u64 at mem[16737280..16868352), shift=17 -> 128 KiB chunks across 8 MiB syms_buf)
/// Resident daemon helper implementing trigram hash.
effect(mmap) fn gsd_tri_hash(b0:int, b1:int, b2:int) -> int = ((b0 * 40503) ^ (b1 * 2654435761) ^ (b2 * 1597334677)) & 16383;

/// Resident daemon helper implementing quad hash.
effect(mmap) fn gsd_quad_hash(b0:int, b1:int, b2:int, b3:int) -> int = ((b0 * 40503) ^ (b1 * 2654435761) ^ (b2 * 1597334677) ^ (b3 * 2246822519)) & 16383;

/// Resident daemon helper implementing trigram cbit.
effect(mmap) fn gsd_tri_cbit(ls:int) -> int = 1 << ((ls >> 17) & 63);

/// Resident daemon helper implementing trigram set cbit.
effect(mmap) fn gsd_tri_set_cbit(mem:int, b0:int, b1:int, b2:int, cbit:int) -> int =
  let bm = mem + 16737280 in let off = gsd_tri_hash(b0, b1, b2) << 3 in let cur = buf_u64(bm, off) in
  (cur & cbit) == cbit ? 0 : (buf_set_u64(bm, off, cur | cbit) & 0);

/// Resident daemon helper implementing quad set cbit.
effect(mmap) fn gsd_quad_set_cbit(mem:int, b0:int, b1:int, b2:int, b3:int, cbit:int) -> int =
  let bm = mem + 16737280 in let off = gsd_quad_hash(b0, b1, b2, b3) << 3 in let cur = buf_u64(bm, off) in
  (cur & cbit) == cbit ? 0 : (buf_set_u64(bm, off, cur | cbit) & 0);

/// Resident daemon helper implementing trigram mask.
effect(mmap) fn gsd_tri_mask(mem:int, b0:int, b1:int, b2:int) -> int =
  buf_u64(mem + 16737280, gsd_tri_hash(b0, b1, b2) << 3);

/// Resident daemon helper implementing quad mask.
effect(mmap) fn gsd_quad_mask(mem:int, b0:int, b1:int, b2:int, b3:int) -> int =
  buf_u64(mem + 16737280, gsd_quad_hash(b0, b1, b2, b3) << 3);

/// Performs one fold/loop step for trigram clear in the resident daemon.
effect(mmap) fn gsd_tri_clear_step(acc:int, i:int, bm:int) -> int =
  let o = i << 5 in
  acc + ((buf_set_u64(bm, o, 0) + buf_set_u64(bm, o + 8, 0) + buf_set_u64(bm, o + 16, 0) + buf_set_u64(bm, o + 24, 0)) & 0);

/// Performs one fold/loop step for trigram patch in the resident daemon.
effect(mmap) fn gsd_tri_patch_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let cbit = buf_u64(mem, 792) in
  let b0 = buf_byte(rx, 12 + i) & 255 in let b1 = buf_byte(rx, 13 + i) & 255 in let b2 = buf_byte(rx, 14 + i) & 255 in
  let u = gsd_tri_set_cbit(mem, b0, b1, b2, cbit) in
  let u2 = (i > 0) ? gsd_quad_set_cbit(mem, buf_byte(rx, 11 + i) & 255, b0, b1, b2, cbit) : 0 in
  acc + ((u + u2) & 0);

/// Performs one fold/loop step for trigram check in the resident daemon.
effect(mmap) fn gsd_tri_check_step(cmask:int, i:int, mem:int) -> int =
  cmask == 0 ? 0 : (
    let rx = mem + 2048 in let qs = buf_u64(mem, 704) in let qlen = buf_u64(mem, 712) in let p = qs + i in
    let b0 = buf_byte(rx, p) & 255 in let b1 = buf_byte(rx, p + 1) & 255 in let b2 = buf_byte(rx, p + 2) & 255 in
    let m1 = cmask & gsd_tri_mask(mem, b0, b1, b2) in
    (m1 == 0 || i + 3 >= qlen) ? m1 : (m1 & gsd_quad_mask(mem, b0, b1, b2, buf_byte(rx, p + 3) & 255))
  );

/// Resident daemon helper implementing index one.
effect(mmap) fn gsd_idx_one(st:int, i:int, b0:int, b1:int, c:int, mem:int) -> int =
  let ls = st & 16777215 in let cbit = gsd_tri_cbit(ls) in let bm = mem + 16737280 in
  let htri = ((b0 * 40503) ^ (b1 * 2654435761) ^ (c * 1597334677)) & 16383 in let toff = htri << 3 in
  let tcur = buf_u64(bm, toff) in
  let utri = (tcur & cbit) == cbit ? 0 : buf_set_u64(bm, toff, tcur | cbit) in
  let uq = i >= 3 ? (
    let b_1 = buf_byte(mem + 262144, i - 3) & 255 in
    let hq = ((b_1 * 40503) ^ (b0 * 2654435761) ^ (b1 * 1597334677) ^ (c * 2246822519)) & 16383 in let qoff = hq << 3 in
    let qcur = buf_u64(bm, qoff) in
    (qcur & cbit) == cbit ? 0 : buf_set_u64(bm, qoff, qcur | cbit)
  ) : 0 in
  let col = ((st + ((utri + uq) & 0)) >> 24) & 3 in
  c == 10 ? (
    let llen = (i - ls) + 1 in let h = buf_u64(mem, 792) in let syms = mem + 262144 in
    let ok = (col >= 1 && llen > 2 && llen < 1024 && (buf_byte(syms, ls) & 255) != 35) ? (
      let packed = (ls & 16777215) | ((llen & 1023) << 24) | ((h & 65535) << 34) in
      let b0s = h & 131071 in let ht = mem + 8388608 in let sl0 = b0s << 3 in
      buf_u64(ht, sl0) == 0 ? (
        (buf_set_u64(ht, sl0, packed) + buf_set_u64(mem, 552, buf_u64(mem, 552) + 1)) & 0
      ) : (
        let u0 = buf_set_u64(mem, 776, b0s) in let u1 = buf_set_u64(mem, 784, packed) in
        iterate(gsd_ht_insert_step, 64, 0, mem + ((u0 + u1) & 0))
      )
    ) : 0 in
    let u2 = buf_set_u64(mem, 792, 1469598103934665603) in
    ((i + 1) & 16777215) | ((ok + u2) & 0)
  ) :
  c == 9 ? (
    let ncol = col < 2 ? (col + 1) : 2 in
    ls | (ncol << 24)
  ) :
  col == 1 ? (
    let h = buf_u64(mem, 792) in let nh = gsd_mix62(h, c) in let u = buf_set_u64(mem, 792, nh) in
    st + (u & 0)
  ) : st;

/// Performs one fold/loop step for index byte in the resident daemon.
effect(mmap) fn gsd_index_byte_step(st:int, i:int, mem:int) -> int =
  let syms = mem + 262144 in let c = buf_byte(syms, i) & 255 in
  i >= 2 ? gsd_idx_one(st, i, buf_byte(syms, i - 2) & 255, buf_byte(syms, i - 1) & 255, c, mem) : (
    let ls = st & 16777215 in let col = (st >> 24) & 3 in
    c == 10 ? (
      let u2 = buf_set_u64(mem, 792, 1469598103934665603) in
      ((i + 1) & 16777215) | (u2 & 0)
    ) :
    c == 9 ? (ls | ((col < 2 ? (col + 1) : 2) << 24)) :
    col == 1 ? (
      let u = buf_set_u64(mem, 792, gsd_mix62(buf_u64(mem, 792), c)) in
      st + (u & 0)
    ) : st
  );

/// Resident daemon helper implementing swar check byte.
effect(mmap) fn gsd_swar_has_byte(w:int, pat:int) -> int =
  let x = w ^ pat in
  ((x - 72340172838076673) & (x ^ (0 - 1)) & (0 - 9187201950435737472));

/// SWAR zero-branch trigram Bloom set helper (exact parity with gsd_idx_one).
effect(mmap) fn gsd_tri_set_inline(bm:int, b0:int, b1:int, c:int, cbit:int) -> int =
  let htri = ((b0 * 40503) ^ (b1 * 2654435761) ^ (c * 1597334677)) & 16383 in let toff = htri << 3 in
  let cur = buf_u64(bm, toff) in
  (cur & cbit) == cbit ? 0 : (buf_set_u64(bm, toff, cur | cbit) & 0);

/// Resident daemon helper implementing quad set inline.
effect(mmap) fn gsd_quad_set_inline(bm:int, b0:int, b1:int, b2:int, c:int, cbit:int) -> int =
  let hq = ((b0 * 40503) ^ (b1 * 2654435761) ^ (b2 * 1597334677) ^ (c * 2246822519)) & 16383 in let qoff = hq << 3 in
  let cur = buf_u64(bm, qoff) in
  (cur & cbit) == cbit ? 0 : (buf_set_u64(bm, qoff, cur | cbit) & 0);

/// 8x-unrolled SWAR index step: 1 buf_u64 load per 8 bytes + SWAR tab/nl skip + single-store col-1 hash.
effect(mmap) fn gsd_index_chunk8_step(st:int, k:int, mem:int) -> int =
  let syms = mem + 262144 in let b = k << 3 in let w = buf_u64(syms, b) in let c0 = w & 255 in let c1 = (w >> 8) & 255 in let c2 = (w >> 16) & 255 in let c3 = (w >> 24) & 255 in let c4 = (w >> 32) & 255 in
  let c5 = (w >> 40) & 255 in let c6 = (w >> 48) & 255 in let c7 = (w >> 56) & 255 in let p2 = buf_byte(syms, b - 2) & 255 in let p1 = buf_byte(syms, b - 1) & 255 in
  let has_tn = gsd_swar_has_byte(w, 651061555542690057) | gsd_swar_has_byte(w, 723401728380766730) in
  has_tn != 0 ? (
    let s0 = gsd_idx_one(st, b, p2, p1, c0, mem) in let s1 = gsd_idx_one(s0, b + 1, p1, c0, c1, mem) in let s2 = gsd_idx_one(s1, b + 2, c0, c1, c2, mem) in let s3 = gsd_idx_one(s2, b + 3, c1, c2, c3, mem) in
    let s4 = gsd_idx_one(s3, b + 4, c2, c3, c4, mem) in let s5 = gsd_idx_one(s4, b + 5, c3, c4, c5, mem) in let s6 = gsd_idx_one(s5, b + 6, c4, c5, c6, mem) in
    gsd_idx_one(s6, b + 7, c5, c6, c7, mem)
  ) : (
    let bm = mem + 16737280 in let cb = gsd_tri_cbit(st & 16777215) in let p3 = buf_byte(syms, b - 3) & 255 in
    let u0 = gsd_tri_set_inline(bm, p2, p1, c0, cb) + gsd_quad_set_inline(bm, p3, p2, p1, c0, cb) in
    let u1 = gsd_tri_set_inline(bm, p1, c0, c1, cb) + gsd_quad_set_inline(bm, p2, p1, c0, c1, cb) in
    let u2 = gsd_tri_set_inline(bm, c0, c1, c2, cb) + gsd_quad_set_inline(bm, p1, c0, c1, c2, cb) in
    let u3 = gsd_tri_set_inline(bm, c1, c2, c3, cb) + gsd_quad_set_inline(bm, c0, c1, c2, c3, cb) in
    let u4 = gsd_tri_set_inline(bm, c2, c3, c4, cb) + gsd_quad_set_inline(bm, c1, c2, c3, c4, cb) in
    let u5 = gsd_tri_set_inline(bm, c3, c4, c5, cb) + gsd_quad_set_inline(bm, c2, c3, c4, c5, cb) in
    let u6 = gsd_tri_set_inline(bm, c4, c5, c6, cb) + gsd_quad_set_inline(bm, c3, c4, c5, c6, cb) in
    let u7 = gsd_tri_set_inline(bm, c5, c6, c7, cb) + gsd_quad_set_inline(bm, c4, c5, c6, c7, cb) in let col = (st >> 24) & 3 in
    let uh = col == 1 ? (
      let h = buf_u64(mem, 792) in let h = gsd_mix62(h, c0) in let h = gsd_mix62(h, c1) in let h = gsd_mix62(h, c2) in let h = gsd_mix62(h, c3) in let h = gsd_mix62(h, c4) in let h = gsd_mix62(h, c5) in
      let h = gsd_mix62(h, c6) in let h = gsd_mix62(h, c7) in
      buf_set_u64(mem, 792, h) & 0
    ) : 0 in
    st + ((u0 + u1 + u2 + u3 + u4 + u5 + u6 + u7 + uh) & 0)
  );

/// Performs one fold/loop step for index tail in the resident daemon.
effect(mmap) fn gsd_index_tail_step(st:int, j:int, mem:int) -> int = gsd_index_byte_step(st, buf_u64(mem, 720) + j, mem);

/// Resident daemon helper implementing index chunk8 step offset.
effect(mmap) fn gsd_index_chunk8_step_off(st:int, k:int, mem:int) -> int = gsd_index_chunk8_step(st, k + 1, mem);

/// Build 131,072-bucket FNV-1a RAM hash index across all indexed functions.
effect(mmap) fn gsd_build_ht(mem:int) -> int =
  let slen = buf_u64(mem, 584) in let u0 = buf_set_u64(mem, 552, 0) in let u0d = buf_set_u64(mem, 592, 0) in let u1a = iterate(gsd_ht_clear_step, 32768, 0, mem + 8388608 + ((u0 + u0d) & 0)) in
  let u1 = iterate(gsd_tri_clear_step, 4096, 0, mem + 16737280 + (u1a & 0)) in let u2 = buf_set_u64(mem, 792, 1469598103934665603) in
  slen <= 0 ? ((u1 + u2) & 0) : (
    let m0 = mem + ((u1 + u2) & 0) in let pre = slen < 8 ? slen : 8 in let s0 = iterate(gsd_index_byte_step, pre, 0, m0) in let rem_all = slen - pre in let chunks = rem_all >> 3 in let tail = rem_all & 7 in
    let s1 = chunks > 0 ? iterate(gsd_index_chunk8_step_off, chunks, s0, m0) : s0 in let ut = tail > 0 ? buf_set_u64(m0, 720, pre + (chunks << 3)) : 0 in
    let s2 = tail > 0 ? iterate(gsd_index_tail_step, tail, s1, m0 + (ut & 0)) : s1 in
    s2 & 0
  );

// --- Exact byte-for-byte append detector + incremental HT/trigram update ---
// ctx at mem + 880: [0] old_buf, [8] new_buf, [16] base, [24] ok
/// Performs one fold/loop step for pfx u64 in the resident daemon.
effect(mmap) fn gsd_pfx_u64_step(ok:int, i:int, ctx:int) -> int =
  ok == 0 ? 0 : (
    let off = i << 3 in
    buf_u64(buf_u64(ctx, 0), off) == buf_u64(buf_u64(ctx, 8), off) ? 1 : 0
  );

/// Performs one fold/loop step for pfx b in the resident daemon.
effect(mmap) fn gsd_pfx_b_step(ok:int, i:int, ctx:int) -> int =
  ok == 0 ? 0 : (
    let off = buf_u64(ctx, 16) + i in
    (buf_byte(buf_u64(ctx, 0), off) & 255) == (buf_byte(buf_u64(ctx, 8), off) & 255) ? 1 : 0
  );

/// Resident daemon helper implementing symbol is append.
effect(mmap) fn gsd_sym_is_append(mem:int, old_buf:int, old_len:int, new_buf:int, new_len:int) -> int =
  (old_len <= 0 || new_len <= old_len || (buf_byte(old_buf, old_len - 1) & 255) != 10) ? 0 : (
    let ctx = mem + 880 in let words = old_len >> 3 in let base = words << 3 in let tail = old_len - base in
    let u = buf_set_u64(ctx, 0, old_buf) + buf_set_u64(ctx, 8, new_buf) + buf_set_u64(ctx, 16, base) in
    let okw = words > 0 ? iterate(gsd_pfx_u64_step, words, 1 + (u & 0), ctx) : 1 in
    okw == 0 ? 0 : (tail > 0 ? iterate(gsd_pfx_b_step, tail, 1, ctx) : 1)
  );

/// Resident daemon helper implementing build ht append.
effect(mmap) fn gsd_build_ht_append(mem:int, prev_len:int, new_len:int) -> int =
  let rem = new_len - prev_len in
  rem <= 0 ? 0 : (
    let u0 = buf_set_u64(mem, 792, 1469598103934665603) + buf_set_u64(mem, 720, prev_len) in
    let st0 = (prev_len & 16777215) | (u0 & 0) in
    iterate(gsd_index_tail_step, rem, st0, mem) & 0
  );

// --- O(1) Incremental Single-Symbol Upsert (GS-V3-WAVE3-GSD-INOTIFY-ATLAS-SYMBOL-SYNC) ---
/// Performs one fold/loop step for patch find tab1 in the resident daemon.
effect(mmap) fn gsd_patch_find_tab1_step(pos:int, i:int, mem:int) -> int =
  pos >= 0 ? pos : (
    let rx = mem + 2048 in
    (buf_byte(rx, 12 + i) & 255) == 9 ? (12 + i) : (0 - 1)
  );

/// Performs one fold/loop step for patch find fnend in the resident daemon.
effect(mmap) fn gsd_patch_find_fnend_step(pos:int, i:int, mem:int) -> int =
  pos >= 0 ? pos : (
    let rx = mem + 2048 in let start = buf_u64(mem, 800) in let c = buf_byte(rx, start + i) & 255 in
    (c == 9 || c == 10 || c == 13 || c == 0) ? (start + i) : (0 - 1)
  );

/// Performs one fold/loop step for patch valid byte in the resident daemon.
effect(mmap) fn gsd_patch_valid_byte_step(ok:int, i:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let rx = mem + 2048 in let c = buf_byte(rx, 12 + i) & 255 in
    (c == 9 || (c >= 32 && c <= 126)) ? 1 : 0
  );

/// Performs one fold/loop step for patch copy in the resident daemon.
effect(mmap) fn gsd_patch_copy_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let syms = mem + 262144 in let dst = buf_u64(mem, 720) in let u = buf_set_byte(syms, dst + i, buf_byte(rx, 12 + i) & 255) in
  acc + (u & 0);

/// Performs one fold/loop step for patch pad in the resident daemon.
effect(mmap) fn gsd_patch_pad_step(acc:int, i:int, mem:int) -> int =
  let syms = mem + 262144 in let dst = buf_u64(mem, 720) in let u = buf_set_byte(syms, dst + i, 32) in
  acc + (u & 0);

/// Performs one fold/loop step for patch trim in the resident daemon.
effect(mmap) fn gsd_patch_trim_step(len:int, i:int, mem:int) -> int =
  len <= 0 ? 0 : (
    let rx = mem + 2048 in let c = buf_byte(rx, 12 + (len - 1)) & 255 in
    (c == 10 || c == 13) ? (len - 1) : (len + (i & 0))
  );

/// Performs one fold/loop step for ht upsert in the resident daemon.
effect(mmap) fn gsd_ht_upsert_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let ht = mem + 8388608 in let b0 = buf_u64(mem, 776) in let qtag = buf_u64(mem, 784) & 65535 in let slot = ((b0 + k) & 131071) * 8 in let cur = buf_u64(ht, slot) in
    cur == 0 ? (
      let slen = buf_u64(mem, 584) in let body_len = buf_u64(mem, 728) in let llen = body_len + 1 in let u_sl = buf_set_u64(mem, 720, slen) in
      let cp = iterate(gsd_patch_copy_step, body_len, 0, mem + (u_sl & 0)) in let nl = buf_set_byte(mem + 262144, slen + body_len, 10) in
      let packed = (slen & 16777215) | ((llen & 1023) << 24) | (qtag << 34) in let u0 = buf_set_u64(ht, slot, packed + ((cp + nl) & 0)) in
      let u1 = buf_set_u64(mem, 552, buf_u64(mem, 552) + 1) in let u2 = buf_set_u64(mem, 584, slen + llen) in
      1 + ((u0 + u1 + u2) & 0)
    ) : (
      let tag = (cur >> 34) & 65535 in
      tag != qtag ? 0 : (
        let ls = cur & 16777215 in let old_llen = (cur >> 24) & 1023 in let qlen = buf_u64(mem, 712) in let u0 = buf_set_u64(mem, 768, ls) in
        let fstart = iterate(gsd_find_tab1_step, old_llen < 192 ? old_llen : 192, (0 - 1) + (u0 & 0), mem) in
        fstart < 0 ? 0 : (
          let syms = mem + 262144 in let after = buf_byte(syms, fstart + qlen) & 255 in
          after != 9 ? 0 : (
            let u1 = buf_set_u64(mem, 760, fstart) in let ok = iterate(gsd_match_at_step, qlen, 1 + (u1 & 0), mem) in
            ok == 0 ? 0 : (
              let body_len = buf_u64(mem, 728) in let llen = body_len + 1 in
              llen <= old_llen ? (
                let u_sl = buf_set_u64(mem, 720, ls) in let cp = iterate(gsd_patch_copy_step, body_len, 0, mem + (u_sl & 0)) in let pad_n = (old_llen - 1) - body_len in let u_pd = buf_set_u64(mem, 720, ls + body_len) in
                let pd = pad_n > 0 ? iterate(gsd_patch_pad_step, pad_n, 0, mem + ((cp + u_pd) & 0)) : 0 in let nl = buf_set_byte(syms, ls + (old_llen - 1), 10) in
                1 + ((cp + pd + nl) & 0)
              ) : (
                let slen = buf_u64(mem, 584) in let u_sl = buf_set_u64(mem, 720, slen) in let cp = iterate(gsd_patch_copy_step, body_len, 0, mem + (u_sl & 0)) in let nl = buf_set_byte(syms, slen + body_len, 10) in
                let packed = (slen & 16777215) | ((llen & 1023) << 24) | (qtag << 34) in let u2 = buf_set_u64(ht, slot, packed + ((cp + nl) & 0)) in let u3 = buf_set_u64(mem, 584, slen + llen) in
                let u4 = buf_set_u64(mem, 592, buf_u64(mem, 592) + old_llen) in
                1 + ((u2 + u3 + u4) & 0)
              )
            )
          )
        )
      )
    )
  );

/// Fail-closed zero-leak O(1) upsert of one ASCII TSV symbol line ("ATLAS_PATCH <file>\t<fn>\t<sig>\n").
effect(mmap) fn gsd_atlas_patch(mem:int, n:int) -> int =
  let rx = mem + 2048 in let raw_len = n - 12 in
  (raw_len < 3 || raw_len >= 1022) ? 0 : (
    let c0 = buf_byte(rx, 12) & 255 in
    (c0 == 35 || c0 == 10 || c0 == 13 || c0 == 9 || c0 == 0) ? 0 : (
      let body_len = iterate(gsd_patch_trim_step, 4, raw_len, mem) in
      body_len < 3 ? 0 : (
        let valid = iterate(gsd_patch_valid_byte_step, body_len, 1, mem) in
        valid == 0 ? 0 : (
          let llen = body_len + 1 in let slen = buf_u64(mem, 584) in
          (slen + llen >= 8126000) ? 0 : (
            let tab1 = iterate(gsd_patch_find_tab1_step, body_len < 256 ? body_len : 256, 0 - 1, mem) in
            (tab1 < 13 || tab1 >= 12 + body_len - 1) ? 0 : (
              let fstart = tab1 + 1 in let rem = (12 + body_len) - fstart in let u_s = buf_set_u64(mem, 800, fstart) in let fraw = iterate(gsd_patch_find_fnend_step, rem < 129 ? rem : 129, (0 - 1) + (u_s & 0), mem) in
              let fend = fraw < 0 ? (12 + body_len) : fraw in let qlen = fend - fstart in
              (qlen <= 0 || qlen > 128) ? 0 : (
                let u_q0 = buf_set_u64(mem, 704, fstart) in let u_q1 = buf_set_u64(mem, 712, qlen) in let u_bl = buf_set_u64(mem, 728, body_len) in
                let qh = iterate(gsd_hash_q_step, qlen, 1469598103934665603, mem + ((u_q0 + u_q1 + u_bl) & 0)) in let u_b = buf_set_u64(mem, 776, qh & 131071) in let u_t = buf_set_u64(mem, 784, qh & 65535) in
                let pok = iterate(gsd_ht_upsert_step, 64, 0, mem + ((u_b + u_t) & 0)) in
                (pok == 1 && body_len >= 3) ? (
                  let uc = buf_set_u64(mem, 792, gsd_tri_cbit(slen)) in
                  let pt = iterate(gsd_tri_patch_step, body_len - 2, 0, mem + (uc & 0)) in
                  1 + (pt & 0)
                ) : pok
              )
            )
          )
        )
      )
    )
  );

// --- Zero-I/O Observability & Double-Buffered Generation Meta State ---
// Counters: [1936] atlas_reqs, [1944] reload_ok, [1952] reload_err,
//           [1960] ka_active, [1968] ka_max, [1976] ka_reqs_max, [2024] ka_cur_reqs
// Meta barrier: [1984] meta_gen_seq (even=committed stable, odd=update in progress)
// Slot A [34603008..34603039]: (gen, ver31, syms_len, callers_len)
// Slot B [34603040..34603071]: (gen, ver31, syms_len, callers_len)
/// Resident daemon helper implementing inc u64.
effect(mmap) fn gsd_inc_u64(mem:int, off:int) -> int = buf_set_u64(mem, off, buf_u64(mem, off) + 1);

/// Resident daemon helper implementing max u64.
effect(mmap) fn gsd_max_u64(mem:int, off:int, v:int) -> int = v > buf_u64(mem, off) ? buf_set_u64(mem, off, v) : 0;

/// Resident daemon helper implementing ver31.
effect(mmap) fn gsd_ver31(a5fp:int, apfp:int) -> int = (gsd_mix62(a5fp, apfp) & 2147483647) | 1;

/// Resident daemon helper implementing meta slot base.
effect(mmap) fn gsd_meta_slot_base(mem:int, slot:int) -> int = slot == 0 ? (mem + 34603008) : (mem + 34603040);

/// Resident daemon helper implementing meta publish.
effect(mmap) fn gsd_meta_publish(mem:int, a5fp:int, apfp:int) -> int =
  let cur = buf_u64(mem, 1984) in let base = (cur & 1) == 0 ? cur : (cur + 1) in let nxt = base + 2 in let sb = gsd_meta_slot_base(mem, (nxt >> 1) & 1) in
  let v31 = gsd_ver31(a5fp, apfp) in let sy = buf_u64(mem, 584) in let cl = buf_u64(mem, 600) in let u0 = buf_set_u64(mem, 1984, base + 1) in
  let w0 = buf_set_u64(sb, 0, nxt + (u0 & 0)) in let w1 = buf_set_u64(sb, 8, v31 + (w0 & 0)) in let w2 = buf_set_u64(sb, 16, sy + (w1 & 0)) in let w3 = buf_set_u64(sb, 24, cl + (w2 & 0)) in
  let u1 = buf_set_u64(mem, 1984, nxt + (w3 & 0)) in
  nxt + (u1 & 0);

/// Resident daemon helper implementing meta read base.
effect(mmap) fn gsd_meta_read_base(mem:int) -> int =
  let g = buf_u64(mem, 1984) in let ev = (g & 1) == 0 ? g : (g > 0 ? (g - 1) : 0) in let sl = (ev >> 1) & 1 in let sb = gsd_meta_slot_base(mem, sl) in
  buf_u64(sb, 0) == ev ? sb : gsd_meta_slot_base(mem, sl ^ 1);

// --- Zero-I/O Fixed-Bucket Latency Histograms (CLOCK_MONOTONIC, 0 allocs) ---
// [34603072..34603087] ts_a, [34603088..34603103] ts_b
// [34603104..34603135] hover, [34603136..34603167] outgoing, [34603168..34603199] reload
// [34603200..34603231] query, [34603232..34603263] patch, [34603264..34603295] tx, [34603296..34603327] flush
// Buckets (us): [0] <100, [8] 100..499, [16] 500..1999, [24] >=2000
/// Resident daemon helper implementing now nanosecond.
effect(mmap, clock_gettime) fn gsd_now_ns(mem:int, off:int) -> int =
  let tp = mem + off in let _r = sys_clock_gettime(1, tp) in
  (buf_u64(tp, 0) * 1000000000) + buf_u64(tp, 8) + (_r & 0);

/// Return CLOCK_REALTIME timestamp in nanoseconds (reboot-safe lease clock).
effect(mmap, clock_gettime) fn gsd_wall_ns(mem:int, off:int) -> int =
  let tp = mem + off in let _r = sys_clock_gettime(0, tp) in
  (buf_u64(tp, 0) * 1000000000) + buf_u64(tp, 8) + (_r & 0);

/// Resident daemon helper implementing histogram rec.
effect(mmap, clock_gettime) fn gsd_hist_rec(mem:int, base:int, t0:int) -> int =
  let t1 = gsd_now_ns(mem, 34603088) in let dur_us = t1 > t0 ? ((t1 - t0) / 1000) : 0 in let bkt = dur_us < 100 ? 0 : (dur_us < 500 ? 8 : (dur_us < 2000 ? 16 : 24)) in
  gsd_inc_u64(mem, base + bkt);

/// Writes emit hist4 bytes into the target buffer.
effect(mmap) fn gsd_emit_hist4(mem:int, out:int, p:int, base:int) -> int =
  let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, base)) in let p = gsd_emit_b(out, p, 44) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, base + 8)) in let p = gsd_emit_b(out, p, 44) in
  let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, base + 16)) in let p = gsd_emit_b(out, p, 44) in
  gsd_emit_u64_dec(mem, out, p, buf_u64(mem, base + 24));

// --- Isolated GCRA Admission Control slice [75628544..75632639] (+4 KiB page) ---
// Unified lane semantics matching std/gcra_admission.gs:
//   lane == 0: P0 / contract-bump bypass (never starved by bulk backpressure)
//   lane == 1: bulk / mutating evolution lane (strict GCRA TAT pacing + burst)
// Offsets from g = mem + 75628544:
//   +0  tat_ns             +8  emission_ns (1ms)     +16 burst_ns (64ms)
//   +24 last_now_ns        +32 admit_p0_cnt          +40 admit_bulk_cnt
//   +48 shed_429_cnt       +56 clock_err_cnt         +64 last_retry_after_ns
//   +72 invalid_cnt        +80 timespec scratch (16B)
/// Initialize the isolated GCRA admission state slice with default pacing parameters.
effect(mmap) fn gsd_gcra_init(mem:int) -> int =
  let g = mem + 75628544 in
  gsd_put_u64(g, 0, 0) + gsd_put_u64(g, 8, 1000000) + gsd_put_u64(g, 16, 64000000) +
  gsd_put_u64(g, 24, 0) + gsd_put_u64(g, 32, 0) + gsd_put_u64(g, 40, 0) +
  gsd_put_u64(g, 48, 0) + gsd_put_u64(g, 56, 0) + gsd_put_u64(g, 64, 0) +
  gsd_put_u64(g, 72, 0);

/// Evaluate GCRA admission at explicit monotonic timestamp now_ns (0=ADMIT, 1=429, 2=CLOCK_ERR, 3=INVALID).
effect(mmap) fn gsd_gcra_check_admit(mem:int, lane:int, now_ns:int) -> int =
  let g = mem + 75628544 in
  let tat = gsd_get_u64(g, 0) in
  let em = gsd_get_u64(g, 8) in
  let br = gsd_get_u64(g, 16) in
  let last_now = gsd_get_u64(g, 24) in
  (now_ns < 0 || now_ns < last_now) ? (
    let u = gsd_inc_u64(g, 56) in
    gcra_clock_err_code() + (u & 0)
  ) : (
    let code = gcra_admit_lane(lane, tat, now_ns, em, br) in
    code == 0 ? (
      let uw = gsd_put_u64(g, 24, now_ns) in
      lane == 0 ? (
        let u = gsd_inc_u64(g, 32) in
        0 + ((uw + u) & 0)
      ) : (
        let ntat = gcra_next_tat(tat, now_ns, em) in
        let ut = gsd_put_u64(g, 0, ntat) in
        let ur = gsd_put_u64(g, 64, 0) in
        let uc = gsd_inc_u64(g, 40) in
        0 + ((uw + ut + ur + uc) & 0)
      )
    ) :
    code == 1 ? (
      let ra = gcra_retry_after(tat, now_ns, em, br) in
      let uw = gsd_put_u64(g, 24, now_ns) in
      let ur = gsd_put_u64(g, 64, ra) in
      let uc = gsd_inc_u64(g, 48) in
      1 + ((uw + ur + uc) & 0)
    ) :
    code == 2 ? (
      let u = gsd_inc_u64(g, 56) in
      2 + (u & 0)
    ) : (
      let u = gsd_inc_u64(g, 72) in
      3 + (u & 0)
    )
  );

/// Evaluate GCRA admission using live CLOCK_MONOTONIC via gsd_now_ns.
effect(mmap, clock_gettime) fn gsd_gcra_admit(mem:int, lane:int) -> int =
  let now_ns = gsd_now_ns(mem, 75628624) in
  gsd_gcra_check_admit(mem, lane, now_ns);

/// Format fail-closed GCRA rejection reply without closing the persistent client socket.
effect(mmap) fn gsd_format_gcra_err(mem:int, out:int, code:int) -> int =
  code == 1 ? (
    let ra = gsd_get_u64(mem + 75628544, 64) in
    let p = gsd_emit_pack8(out, 0, 2321942282348155461, 8) in // "ERR 429 "
    let p = gsd_emit_pack8(out, p, 7377282639825495410, 8) in // "retry_af"
    let p = gsd_emit_pack8(out, p, 17296891464279412, 7) in   // "ter_ns="
    let p = gsd_emit_u64_dec(mem, out, p, ra) in
    gsd_emit_b(out, p, 10)
  ) :
  code == 2 ? (
    let p = gsd_emit_pack8(out, 0, 2320251237759603269, 8) in // "ERR 503 "
    let p = gsd_emit_pack8(out, p, 7310010060010122339, 8) in // "clock_re"
    let p = gsd_emit_pack8(out, p, 7957695011165139559, 8) in // "gression"
    gsd_emit_b(out, p, 10)
  ) : (
    let p = gsd_emit_pack8(out, 0, 2319406808534504005, 8) in // "ERR 400 "
    let p = gsd_emit_pack8(out, p, 6873734845486755433, 8) in // "invalid_"
    gsd_emit_pack8(out, p, 44584559463, 5)                    // "gcra\n"
  );

/// Built-in selftest verifying GCRA pacing, P0 bypass under saturation, clock regression, and invalid lane.
effect(mmap) fn gsd_st_gcra(mem:int) -> int =
  let g = mem + 75628544 in
  let ui = gsd_gcra_init(mem) in
  let up = gsd_put_u64(g + (ui & 0), 8, 100) + gsd_put_u64(g, 16, 100) in
  let b0 = gsd_gcra_check_admit(mem + (up & 0), 1, 1000) in
  let b1 = gsd_gcra_check_admit(mem, 1, 1000) in
  let b2 = gsd_gcra_check_admit(mem, 1, 1000) in
  let ra = gsd_get_u64(g, 64) in
  let p0 = gsd_gcra_check_admit(mem, 0, 1000) in
  let rec = gsd_gcra_check_admit(mem, 1, 1000 + ra) in
  let creg = gsd_gcra_check_admit(mem, 1, 900) in
  let inv = gsd_gcra_check_admit(mem, 2, 1200) in
  let c_p0 = gsd_get_u64(g, 32) in
  let c_shed = gsd_get_u64(g, 48) in
  let c_cerr = gsd_get_u64(g, 56) in
  let c_inv = gsd_get_u64(g, 72) in
  let ur = gsd_gcra_init(mem) in
  (b0 == 0 && b1 == 0 && b2 == 1 && ra > 0 && p0 == 0 && rec == 0 && creg == 2 && inv == 3 &&
   c_p0 == 1 && c_shed == 1 && c_cerr == 1 && c_inv == 1) ? (1 + (ur & 0)) : (0 + (ur & 0));

/// Performs one fold/loop step for histogram reset in the resident daemon.
effect(mmap) fn gsd_hist_reset_step(acc:int, i:int, base:int) -> int = acc + (buf_set_u64(base, i * 8, 0) & 0);

/// Resident daemon helper implementing histogram reset all.
effect(mmap) fn gsd_hist_reset_all(mem:int) -> int = iterate(gsd_hist_reset_step, 28, 0, mem + 34603104);

// --- ATLAS_STATS & ATLAS_COMPACT (GS-V3-WAVE3-GSD-ATLAS-COMPACT-AND-500-STRESS) ---
/// Formats atlas stats into the output buffer.
effect(mmap) fn gsd_format_atlas_stats(mem:int, out:int) -> int =
  // "OK syms=<S> dead=<D> ht=<H> cap=8126000 ver=<V> gen=<G> callers=<C> reqs=<Q> rok=<R1> rerr=<R2> ka=<A> ka_max=<M> ka_rmax=<K>\n"
  let sb = gsd_meta_read_base(mem) in let gen = buf_u64(sb, 0) in let v31 = gen > 0 ? buf_u64(sb, 8) : gsd_ver31(buf_u64(mem, 1728), buf_u64(mem, 1752)) in
  let sy = gen > 0 ? buf_u64(sb, 16) : buf_u64(mem, 584) in let cl = gen > 0 ? buf_u64(sb, 24) : buf_u64(mem, 600) in
  let p = gsd_emit_w8(out, 0, 4428003227025296207) in let p = gsd_emit_u64_dec(mem, out, p, sy) in let p = gsd_emit_pack8(out, p, 67501340058656, 6) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 592)) in
  let p = gsd_emit_pack8(out, p, 1031039008, 4) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 552)) in let p = gsd_emit_pack8(out, p, 263878435616, 5) in let p = gsd_emit_u64_dec(mem, out, p, 8126000) in
  let p = gsd_emit_pack8(out, p, 263912257056, 5) in let p = gsd_emit_u64_dec(mem, out, p, v31) in let p = gsd_emit_pack8(out, p, 263845144352, 5) in let p = gsd_emit_u64_dec(mem, out, p, gen) in
  let p = gsd_emit_w8(out, p, 8318822978055922464) in let p = gsd_emit_pack8(out, p, 61, 1) in let p = gsd_emit_u64_dec(mem, out, p, cl) in let p = gsd_emit_pack8(out, p, 67566033007136, 6) in
  let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 1936)) in let p = gsd_emit_pack8(out, p, 263795470880, 5) in
  let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 1944)) in let p = gsd_emit_pack8(out, p, 67561754817056, 6) in
  let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 1952)) in let p = gsd_emit_pack8(out, p, 1029794592, 4) in
  let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 1960)) in let p = gsd_emit_w8(out, p, 4429397355898432288) in
  let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 1968)) in let p = gsd_emit_w8(out, p, 8674334695286205216) in
  let p = gsd_emit_pack8(out, p, 61, 1) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 1976)) in let p = gsd_emit_pack8(out, p, 67566099720224, 6) in let p = gsd_emit_hist4(mem, out, p, 34603104) in
  let p = gsd_emit_pack8(out, p, 67566099722016, 6) in let p = gsd_emit_hist4(mem, out, p, 34603136) in let p = gsd_emit_pack8(out, p, 67566099722784, 6) in let p = gsd_emit_hist4(mem, out, p, 34603168) in
  let p = gsd_emit_pack8(out, p, 67566099722528, 6) in let p = gsd_emit_hist4(mem, out, p, 34603200) in let p = gsd_emit_pack8(out, p, 67566099722272, 6) in let p = gsd_emit_hist4(mem, out, p, 34603232) in
  let p = gsd_emit_pack8(out, p, 67566099723296, 6) in let p = gsd_emit_hist4(mem, out, p, 34603264) in let p = gsd_emit_pack8(out, p, 67566099719712, 6) in let p = gsd_emit_hist4(mem, out, p, 34603296) in
  gsd_emit_b(out, p, 10);

/// Performs one fold/loop step for compare copy to scratch in the resident daemon.
effect(mmap) fn gsd_cmp_copy_to_scratch_step(acc:int, j:int, mem:int) -> int =
  let syms = mem + 262144 in let scr = mem + 9437184 in let s = buf_u64(mem, 720) + j in let d = buf_u64(mem, 728) + j in let u = buf_set_byte(scr, d, buf_byte(syms, s) & 255) in
  acc + (u & 0);

/// Performs one fold/loop step for compare copy to scratch8 in the resident daemon.
effect(mmap) fn gsd_cmp_copy_to_scratch8_step(acc:int, k:int, mem:int) -> int =
  let syms = mem + 262144 in let scr = mem + 9437184 in let base_s = buf_u64(mem, 720) + (k << 3) in let base_d = buf_u64(mem, 728) + (k << 3) in let u0 = buf_set_u64(scr, base_d, buf_u64(syms, base_s)) in
  acc + (u0 & 0);

/// Performs one fold/loop step for compare slot in the resident daemon.
effect(mmap) fn gsd_cmp_slot_step(dst_off:int, i:int, mem:int) -> int =
  let ht = mem + 8388608 in let slot = i * 8 in let cur = buf_u64(ht, slot) in
  cur == 0 ? dst_off : (
    let ls = cur & 16777215 in let llen = (cur >> 24) & 1023 in let tag = (cur >> 34) & 65535 in
    (dst_off + llen > 7300000) ? dst_off : (
      let q = llen >> 3 in let rem = llen & 7 in let u0 = buf_set_u64(mem, 720, ls) in let u1 = buf_set_u64(mem, 728, dst_off) in let c8 = q > 0 ? iterate(gsd_cmp_copy_to_scratch8_step, q, 0, mem + ((u0 + u1) & 0)) : 0 in
      let u2 = rem > 0 ? buf_set_u64(mem, 720, ls + (q << 3)) : 0 in let u3 = rem > 0 ? buf_set_u64(mem, 728, dst_off + (q << 3)) : 0 in
      let ct = rem > 0 ? iterate(gsd_cmp_copy_to_scratch_step, rem, 0, mem + ((u2 + u3 + c8) & 0)) : 0 in
      let packed = (dst_off & 16777215) | ((llen & 1023) << 24) | (tag << 34) in let u4 = buf_set_u64(ht, slot, packed + ((c8 + ct) & 0)) in
      dst_off + llen + (u4 & 0)
    )
  );

/// Performs one fold/loop step for compare copy back in the resident daemon.
effect(mmap) fn gsd_cmp_copy_back_step(acc:int, j:int, mem:int) -> int =
  let syms = mem + 262144 in let scr = mem + 9437184 in let base = buf_u64(mem, 720) + j in let u = buf_set_byte(syms, base, buf_byte(scr, base) & 255) in
  acc + (u & 0);

/// Performs one fold/loop step for compare copy back32 in the resident daemon.
effect(mmap) fn gsd_cmp_copy_back32_step(acc:int, k:int, mem:int) -> int =
  let syms = mem + 262144 in let scr = mem + 9437184 in let b = k << 5 in let u0 = buf_set_u64(syms, b, buf_u64(scr, b)) in
  let u1 = buf_set_u64(syms, b + 8, buf_u64(scr, b + 8)) in let u2 = buf_set_u64(syms, b + 16, buf_u64(scr, b + 16)) in let u3 = buf_set_u64(syms, b + 24, buf_u64(scr, b + 24)) in
  acc + ((u0 + u1 + u2 + u3) & 0);

/// Deterministic SWAR 64-bit word live-only compaction of syms_buf using arena scratch [9437184..16737184].
effect(mmap) fn gsd_atlas_compact(mem:int) -> int =
  let dead = buf_u64(mem, 592) in let slen = buf_u64(mem, 584) in
  (dead == 0 || slen == 0 || slen > 7300000) ? 0 : (
    let new_len = iterate(gsd_cmp_slot_step, 131072, 0, mem) in let q = new_len >> 5 in let rem = new_len & 31 in let c32 = q > 0 ? iterate(gsd_cmp_copy_back32_step, q, 0, mem) : 0 in
    let ut = rem > 0 ? buf_set_u64(mem, 720, q << 5) : 0 in let ct = rem > 0 ? iterate(gsd_cmp_copy_back_step, rem, 0, mem + ((c32 + ut) & 0)) : 0 in let u0 = buf_set_u64(mem, 584, new_len) in
    let u1 = buf_set_u64(mem, 592, 0) in
    (c32 + ct + u0 + u1) & 0
  );


// --- O(1) Direct-Caller Hash Index over evolution/atlas-callers.tsv (callee\tcaller_loc\tcaller_fn) ---
/// O(1) separate-chaining CHT insert inside existing 2 MiB cht buffer (fail-closed at 163840 edges).
effect(mmap) fn gsd_cht_insert(mem:int, b0:int, packed:int) -> int =
  let cnt = buf_u64(mem, 608) in
  cnt >= 163840 ? 0 : (
    let cht = mem + 71303168 in let hoff = (b0 & 32767) * 4 in
    let prev = gsd_c_get_u32_le(cht, hoff) & 4294967295 in
    let idx = cnt + 1 in
    let u0 = buf_set_u64(cht, 131072 + (cnt * 8), packed) in
    let u1 = gsd_c_put_u32_le(cht, 1441792 + (cnt * 4), prev) in
    let u2 = gsd_c_put_u32_le(cht, hoff, idx) in
    let u3 = buf_set_u64(mem, 608, idx) in
    1 + ((u0 + u1 + u2 + u3) & 0)
  );

/// Performs one fold/loop step for open-addressing hash table insert in the resident daemon.
effect(mmap) fn gsd_oht_insert_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let oht = mem + 73400320 in let b0 = buf_u64(mem, 776) in let packed = buf_u64(mem, 784) in let slot = ((b0 + k) & 262143) * 8 in let cur = buf_u64(oht, slot) in
    cur == 0 ? (buf_set_u64(oht, slot, packed) & 0) + 1 : 0
  );

/// Performs one fold/loop step for cindex byte in the resident daemon.
effect(mmap) fn gsd_cindex_byte_step(st:int, i:int, mem:int) -> int =
  // st packs: bits[0..23] = line_start, bits[24..25] = col (0=callee, 1=loc, 2=caller_fn)
  let cb = mem + 37748736 in let c = buf_byte(cb, i) & 255 in let ls = st & 16777215 in let col = (st >> 24) & 3 in
  c == 10 ? (
    let llen = (i - ls) + 1 in let h = buf_u64(mem, 792) in let ho = buf_u64(mem, 800) in let is_rec = (col >= 1 && llen > 2 && llen < 1024 && (buf_byte(cb, ls) & 255) != 35) ? 1 : 0 in
    let ok = is_rec == 1 ? (
      let packed = (ls & 16777215) | ((llen & 1023) << 24) | ((h & 65535) << 34) in
      gsd_cht_insert(mem, h & 32767, packed)
    ) : 0 in
    let oko = (is_rec == 1 && col == 2) ? (
      let packed_o = (ls & 16777215) | ((llen & 1023) << 24) | ((ho & 65535) << 34) in let uo0 = buf_set_u64(mem, 776, ho & 262143) in let uo1 = buf_set_u64(mem, 784, packed_o) in
      iterate(gsd_oht_insert_step, 512, 0, mem + ((uo0 + uo1) & 0))
    ) : 0 in
    let u2 = buf_set_u64(mem, 792, 1469598103934665603) in let u3 = buf_set_u64(mem, 800, 1469598103934665603) in
    ((i + 1) & 16777215) | ((ok + oko + u2 + u3) & 0)
  ) :
  c == 9 ? (
    let ncol = col < 2 ? (col + 1) : 2 in
    ls | (ncol << 24)
  ) :
  col == 0 ? (
    let h = buf_u64(mem, 792) in let u = buf_set_u64(mem, 792, gsd_mix62(h, c)) in
    st + (u & 0)
  ) :
  (col == 2 && c != 13) ? (
    let ho = buf_u64(mem, 800) in let u = buf_set_u64(mem, 800, gsd_mix62(ho, c)) in
    st + (u & 0)
  ) : st;



/// Resident daemon helper implementing mix62 w8.
effect(mmap) fn gsd_mix62_w8(h:int, w:int) -> int =
  let h = gsd_mix62(h, w & 255) in let h = gsd_mix62(h, (w >> 8) & 255) in let h = gsd_mix62(h, (w >> 16) & 255) in let h = gsd_mix62(h, (w >> 24) & 255) in
  let h = gsd_mix62(h, (w >> 32) & 255) in let h = gsd_mix62(h, (w >> 40) & 255) in let h = gsd_mix62(h, (w >> 48) & 255) in
  gsd_mix62(h, (w >> 56) & 255);

/// Resident daemon helper implementing cindex word slow.
effect(mmap) fn gsd_cindex_word_slow(st:int, off:int, mem:int) -> int =
  let s = gsd_cindex_byte_step(st, off, mem) in let s = gsd_cindex_byte_step(s, off + 1, mem) in let s = gsd_cindex_byte_step(s, off + 2, mem) in let s = gsd_cindex_byte_step(s, off + 3, mem) in
  let s = gsd_cindex_byte_step(s, off + 4, mem) in let s = gsd_cindex_byte_step(s, off + 5, mem) in let s = gsd_cindex_byte_step(s, off + 6, mem) in
  gsd_cindex_byte_step(s, off + 7, mem);

/// Performs one fold/loop step for cindex word in the resident daemon.
effect(mmap) fn gsd_cindex_word_step(st:int, wi:int, mem:int) -> int =
  let off = wi * 8 in let w = buf_u64(mem + 37748736, off) in let m = gsd_swar_has_byte(w, 651061555542690057) | gsd_swar_has_byte(w, 723401728380766730) in let col = (st >> 24) & 3 in
  m != 0 ? gsd_cindex_word_slow(st, off, mem) :
  col == 1 ? st :
  col == 0 ? (
    let h = buf_u64(mem, 792) in let u = buf_set_u64(mem, 792, gsd_mix62_w8(h, w)) in
    st + (u & 0)
  ) : (
    gsd_swar_has_byte(w, 940422246894996749) != 0 ? gsd_cindex_word_slow(st, off, mem) : (
      let ho = buf_u64(mem, 800) in let u = buf_set_u64(mem, 800, gsd_mix62_w8(ho, w)) in
      st + (u & 0)
    )
  );

/// Performs one fold/loop step for cindex tail in the resident daemon.
effect(mmap) fn gsd_cindex_tail_step(st:int, j:int, mem:int) -> int = gsd_cindex_byte_step(st, buf_u64(mem, 872) + j, mem);

/// Resident daemon helper implementing build cht.
effect(mmap) fn gsd_build_cht(mem:int) -> int =
  let clen = buf_u64(mem, 600) in let u0 = buf_set_u64(mem, 608, 0) in let u1 = iterate(gsd_ht_clear_step, 4096, 0, mem + 71303168 + (u0 & 0)) in
  let u1o = iterate(gsd_ht_clear_step, 65536, 0, mem + 73400320 + (u1 & 0)) in let u2 = buf_set_u64(mem, 792, 1469598103934665603) in let u3 = buf_set_u64(mem, 800, 1469598103934665603) in
  clen <= 0 ? ((u1o + u2 + u3) & 0) : (
    let words = clen >> 3 in let base = words * 8 in let tail = clen - base in let s1 = words > 0 ? iterate(gsd_cindex_word_step, words, 0, mem + ((u1o + u2 + u3) & 0)) : 0 in
    let ub = tail > 0 ? buf_set_u64(mem, 872, base) : 0 in let s2 = tail > 0 ? iterate(gsd_cindex_tail_step, tail, s1 + (ub & 0), mem) : s1 in
    s2 & 0
  );

/// Atomic staging helpers for fail-closed ATLAS_RELOAD (mem+22020096 stg_syms, mem+30146560 stg_callers).
effect(mmap) fn gsd_copy_u64_step(acc:int, i:int, mem:int) -> int =
  let dst = buf_u64(mem, 856) in let src = buf_u64(mem, 864) in let off = i * 8 in let u = buf_set_u64(dst, off, buf_u64(src, off)) in
  acc + (u & 0);

/// Performs one fold/loop step for copy b in the resident daemon.
effect(mmap) fn gsd_copy_b_step(acc:int, i:int, mem:int) -> int =
  let dst = buf_u64(mem, 856) in let src = buf_u64(mem, 864) in let off = buf_u64(mem, 872) + i in let u = buf_set_byte(dst, off, buf_byte(src, off) & 255) in
  acc + (u & 0);

/// Resident daemon helper implementing copy buffer.
effect(mmap) fn gsd_copy_buf(mem:int, dst:int, src:int, len:int) -> int =
  len <= 0 ? 0 : (
    let u0 = buf_set_u64(mem, 856, dst) in let u1 = buf_set_u64(mem, 864, src) in let words = len >> 3 in let base = words * 8 in let tail = len - base in let u2 = buf_set_u64(mem, 872, base) in
    let w = words > 0 ? iterate(gsd_copy_u64_step, words, 0, mem + ((u0 + u1 + u2) & 0)) : 0 in let t = tail > 0 ? iterate(gsd_copy_b_step, tail, 0, mem + (w & 0)) : 0 in
    t & 0
  );

/// Bitmask: bit0=tab(9), bit1=nl(10), bit2=NUL(0, fatal).
effect(mmap) fn gsd_val_tsv_step(acc:int, i:int, mem:int) -> int =
  let src = buf_u64(mem, 864) in let b = buf_byte(src, i) & 255 in
  b == 0 ? (acc | 4) : (b == 9 ? (acc | 1) : (b == 10 ? (acc | 2) : acc));

/// Resident daemon helper implementing validate tsv.
effect(mmap) fn gsd_validate_tsv(mem:int, buf:int, len:int) -> int =
  len <= 0 ? 0 : (
    (buf_byte(buf, 0) & 255) != 35 ? 0 : (
      let scan = len > 65536 ? 65536 : len in let u0 = buf_set_u64(mem, 864, buf) in let mask = iterate(gsd_val_tsv_step, scan, 0, mem + (u0 & 0)) in
      mask == 3 ? 1 : 0
    )
  );

/// Format fail-closed 3-part error for failed ATLAS_RELOAD.
effect(mmap) fn gsd_format_reload_err(out:int) -> int =
  let p = 0 in
  let p = gsd_emit_w8(out, p, 8386098841993237061) in
  let p = gsd_emit_w8(out, p, 6873726062462071357) in
  let p = gsd_emit_w8(out, p, 8583971276541485414) in
  let p = gsd_emit_w8(out, p, 7809653445421267304) in
  let p = gsd_emit_w8(out, p, 8314045634208293993) in
  let p = gsd_emit_w8(out, p, 8027793262296068959) in
  let p = gsd_emit_w8(out, p, 8462894237156253812) in
  let p = gsd_emit_w8(out, p, 7814978101232214126) in
  let p = gsd_emit_w8(out, p, 2333830499809653601) in
  let p = gsd_emit_w8(out, p, 8247328358466350689) in
  let p = gsd_emit_pack8(out, p, 2681, 2) in
  p;

// --- Exact single-line mid-file in-place delta patch (Knuth backward-shift HT delete, zero tombstones) ---
// ctx at mem + 880: [0] old_buf, [8] new_buf, [16] len_or_base
/// Performs one fold/loop step for diff first in the resident daemon.
effect(mmap) fn gsd_diff_first_step(pos:int, i:int, ctx:int) -> int =
  pos >= 0 ? pos : (
    let off = i << 3 in
    buf_u64(buf_u64(ctx, 0), off) != buf_u64(buf_u64(ctx, 8), off) ? off : (0 - 1)
  );

/// Performs one fold/loop step for diff last in the resident daemon.
effect(mmap) fn gsd_diff_last_step(pos:int, i:int, ctx:int) -> int =
  let words = buf_u64(ctx, 16) in let wi = (words - 1) - i in
  pos >= 0 ? pos : (
    let off = wi << 3 in
    buf_u64(buf_u64(ctx, 0), off) != buf_u64(buf_u64(ctx, 8), off) ? (off + 7) : (0 - 1)
  );

/// Performs one fold/loop step for symbol lh in the resident daemon.
effect(mmap) fn gsd_sym_lh_step(st:int, i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in let ls = buf_u64(ctx, 8) in let c = buf_byte(buf, ls + i) & 255 in
  c == 9 ? (st < 2 ? (st + 1) : 2) :
  st == 1 ? (
    let u = buf_set_u64(ctx, 16, gsd_mix62(buf_u64(ctx, 16), c)) in
    st + (u & 0)
  ) : st;

/// Resident daemon helper implementing symbol line hash.
effect(mmap) fn gsd_sym_line_hash(mem:int, buf:int, ls:int, llen:int) -> int =
  let ctx = mem + 912 in
  let u = buf_set_u64(ctx, 0, buf) + buf_set_u64(ctx, 8, ls) + buf_set_u64(ctx, 16, 1469598103934665603) in
  let _s = llen > 0 ? iterate(gsd_sym_lh_step, llen, u & 0, ctx) : 0 in
  buf_u64(ctx, 16) + (_s & 0);

/// Performs one fold/loop step for find ls back in the resident daemon.
effect(mmap) fn gsd_find_ls_back_step(pos:int, i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in let start = buf_u64(ctx, 8) in
  pos >= 0 ? pos : (
    let idx = start - i in
    idx <= 0 ? 0 : ((buf_byte(buf, idx - 1) & 255) == 10 ? idx : (0 - 1))
  );

/// Performs one fold/loop step for find le fwd in the resident daemon.
effect(mmap) fn gsd_find_le_fwd_step(pos:int, i:int, ctx:int) -> int =
  let buf = buf_u64(ctx, 0) in let start = buf_u64(ctx, 8) in let lim = buf_u64(ctx, 16) in
  pos >= 0 ? pos : (
    let idx = start + i in
    idx >= lim ? (0 - 2) : ((buf_byte(buf, idx) & 255) == 10 ? idx : (0 - 1))
  );

/// Performs one fold/loop step for ht find exact in the resident daemon.
effect(mmap) fn gsd_ht_find_exact_step(pos:int, k:int, ctx:int) -> int =
  pos >= 0 ? pos : (
    let ht = buf_u64(ctx, 0) in let b0 = buf_u64(ctx, 8) in let want = buf_u64(ctx, 16) in
    let idx = (b0 + k) & 131071 in let cur = buf_u64(ht, idx << 3) in
    cur == 0 ? (0 - 2) : (cur == want ? idx : (0 - 1))
  );

/// Performs one fold/loop step for ht bshift in the resident daemon.
effect(mmap) fn gsd_ht_bshift_step(hole:int, k:int, ctx:int) -> int =
  hole < 0 ? hole : (
    let ht = buf_u64(ctx, 0) in let mem = buf_u64(ctx, 8) in
    let syms = mem + 262144 in
    let idx = (hole + 1 + k) & 131071 in let cur = buf_u64(ht, idx << 3) in
    cur == 0 ? (0 - 1) : (
      let cls = cur & 16777215 in let clen = (cur >> 24) & 1023 in
      let ch = gsd_sym_line_hash(mem, syms, cls, clen) & 131071 in
      let d_cur = (idx - ch) & 131071 in let d_hol = (hole - ch) & 131071 in
      d_hol < d_cur ? (
        let u = buf_set_u64(ht, hole << 3, cur) + buf_set_u64(ht, idx << 3, 0) in
        idx + (u & 0)
      ) : hole
    )
  );

/// Performs one fold/loop step for trigram buffer in the resident daemon.
effect(mmap) fn gsd_tri_buf_step(acc:int, i:int, ctx:int) -> int =
  let bm = buf_u64(ctx, 0) in let buf = buf_u64(ctx, 8) in let ls = buf_u64(ctx, 16) in let p = ls + i in let cb = gsd_tri_cbit(ls) in
  p < 2 ? acc : (
    let b0 = buf_byte(buf, p - 2) & 255 in let b1 = buf_byte(buf, p - 1) & 255 in let b2 = buf_byte(buf, p) & 255 in
    acc + gsd_tri_set_inline(bm, b0, b1, b2, cb) + (p >= 3 ? gsd_quad_set_inline(bm, buf_byte(buf, p - 3) & 255, b0, b1, b2, cb) : 0)
  );

/// Resident daemon helper implementing symbol try inplace patch.
effect(mmap) fn gsd_sym_try_inplace_patch(mem:int, old_buf:int, new_buf:int, len:int) -> int =
  let ctx = mem + 880 in let words = len >> 3 in
  (len <= 0 || words <= 0) ? 0 : (
    let u0 = buf_set_u64(ctx, 0, old_buf) + buf_set_u64(ctx, 8, new_buf) + buf_set_u64(ctx, 16, words) in
    let d_lo = iterate(gsd_diff_first_step, words, (0 - 1) + (u0 & 0), ctx) in
    let d_hi = d_lo < 0 ? (0 - 1) : iterate(gsd_diff_last_step, words, 0 - 1, ctx) in
    (d_lo < 0 || d_hi < d_lo || (d_hi - d_lo) > 1000) ? 0 : (
      let hi_end = d_hi >= len ? (len - 1) : d_hi in
      let u1 = buf_set_u64(ctx, 0, old_buf) + buf_set_u64(ctx, 8, d_lo) in
      let ls = iterate(gsd_find_ls_back_step, 1024, (0 - 1) + (u1 & 0), ctx) in
      let u2 = buf_set_u64(ctx, 0, old_buf) + buf_set_u64(ctx, 8, hi_end) + buf_set_u64(ctx, 16, len) in
      let le = ls < 0 ? (0 - 1) : iterate(gsd_find_le_fwd_step, 1024, (0 - 1) + (u2 & 0), ctx) in
      let llen = (le - ls) + 1 in
      (ls < 0 || le < ls || llen <= 2 || llen >= 1024 || (buf_byte(old_buf, ls) & 255) == 35 || (buf_byte(new_buf, ls) & 255) == 35 || (buf_byte(new_buf, le) & 255) != 10) ? 0 : (
        let h_old = gsd_sym_line_hash(mem, old_buf, ls, llen) in
        let pk_old = (ls & 16777215) | ((llen & 1023) << 24) | ((h_old & 65535) << 34) in
        let ht = mem + 8388608 in
        let u3 = buf_set_u64(ctx, 0, ht) + buf_set_u64(ctx, 8, h_old & 131071) + buf_set_u64(ctx, 16, pk_old) in
        let slot = iterate(gsd_ht_find_exact_step, 64, (0 - 1) + (u3 & 0), ctx) in
        slot < 0 ? 0 : (
          let u4 = buf_set_u64(ht, slot << 3, 0) + buf_set_u64(ctx, 0, ht) + buf_set_u64(ctx, 8, mem) in
          let _bs = iterate(gsd_ht_bshift_step, 64, slot + (u4 & 0), ctx) in
          let _cp = gsd_copy_buf(mem + (_bs & 0), old_buf + ls, new_buf + ls, llen) in
          let h_new = gsd_sym_line_hash(mem + (_cp & 0), old_buf, ls, llen) in
          let pk_new = (ls & 16777215) | ((llen & 1023) << 24) | ((h_new & 65535) << 34) in
          let b0n = h_new & 131071 in let sln = b0n << 3 in
          let _in = buf_u64(ht, sln) == 0 ? (buf_set_u64(ht, sln, pk_new) & 0) : (
            let ui = buf_set_u64(mem, 776, b0n) + buf_set_u64(mem, 784, pk_new) in
            let _di = buf_set_u64(mem, 552, buf_u64(mem, 552) - 1) in
            iterate(gsd_ht_insert_step, 64, 0, mem + ((ui + _di) & 0)) & 0
          ) in
          let ut = buf_set_u64(ctx, 0, mem + 16737280) + buf_set_u64(ctx, 8, old_buf) + buf_set_u64(ctx, 16, ls) in
          let _tr = iterate(gsd_tri_buf_step, llen, _in + (ut & 0), ctx) in
          1 + (_tr & 0)
        )
      )
    )
  );

/// Stage & validate changed shards (GSATLS1 v4 per-shard delta) before touching live RAM buffers (returns 1 on commit, 0 on fail-closed reject).
/// Live shard fingerprints: mem[1992] = sym_fp (kind 3), mem[2000] = cal_fp (kind 4).
effect(mmap, fs_ro, fstat, read, close) fn gsd_reload_atlas_atomic(mem:int) -> int =
  let sym_fp = gsd_fp_atlas_kind(mem, 1469598103934665603, mem + 1408, 3) in
  let cal_fp = gsd_fp_atlas_kind(mem + (sym_fp & 0), 1469598103934665603, mem + 1408, 4) in
  let prev_sym_fp = buf_u64(mem, 1992) in let prev_b3 = buf_u64(mem, 584) in
  let same_sym = (sym_fp != 0 && sym_fp == prev_sym_fp && prev_b3 > 0 && prev_b3 <= 8126000) ? 1 : 0 in
  let prev_cal_fp = buf_u64(mem, 2000) in let prev_b4 = buf_u64(mem, 600) in
  let same_cal = (cal_fp != 0 && cal_fp == prev_cal_fp && prev_b4 >= 0 && prev_b4 <= 16777000) ? 1 : 0 in
  let b3 = same_sym == 1 ? prev_b3 : gsd_load_atlas_file(mem, 3, mem + 22020096, 8126000) in
  let ok3 = same_sym == 1 ? 1 : gsd_validate_tsv(mem, mem + 22020096, b3) in
  ok3 == 0 ? 0 : (
    let b4 = same_cal == 1 ? prev_b4 : gsd_load_atlas_file(mem, 4, mem + 54525952, 16777000) in
    let ok4 = same_cal == 1 ? 1 : (b4 < 0 ? 0 : (b4 > 0 ? gsd_validate_tsv(mem, mem + 54525952, b4) : 1)) in
    ok4 == 0 ? 0 : (
      let b0 = gsd_load_atlas_file(mem, 0, mem + 34406400, 65535) in let b1 = gsd_load_atlas_file(mem, 1, mem + 34471936, 65535) in let b2 = gsd_load_atlas_file(mem, 2, mem + 34537472, 65535) in
      let c0 = b0 > 0 ? gsd_copy_buf(mem, mem + 65536, mem + 34406400, b0) : 0 in let u0 = b0 > 0 ? buf_set_u64(mem, 560, b0 + (c0 & 0)) : 0 in
      let c1 = b1 > 0 ? gsd_copy_buf(mem + (u0 & 0), mem + 131072, mem + 34471936, b1) : 0 in let u1 = b1 > 0 ? buf_set_u64(mem, 568, b1 + (c1 & 0)) : 0 in
      let c2 = b2 > 0 ? gsd_copy_buf(mem + (u1 & 0), mem + 196608, mem + 34537472, b2) : 0 in let u2 = b2 > 0 ? buf_set_u64(mem, 576, b2 + (c2 & 0)) : 0 in
      let sym_app = (same_sym == 0 && gsd_sym_is_append(mem + ((u0 + u1 + u2) & 0), mem + 262144, prev_b3, mem + 22020096, b3) == 1) ? 1 : 0 in
      let sym_inp = (same_sym == 0 && sym_app == 0 && b3 == prev_b3 && gsd_sym_try_inplace_patch(mem + ((u0 + u1 + u2) & 0), mem + 262144, mem + 22020096, b3) == 1) ? 1 : 0 in
      let u3 = same_sym == 1 ? (u0 + u1 + u2) : (
        sym_inp == 1 ? buf_set_u64(mem, 1992, sym_fp) : (
          sym_app == 1 ? (
            let c3 = gsd_copy_buf(mem + ((u0 + u1 + u2) & 0), mem + 262144 + prev_b3, mem + 22020096 + prev_b3, b3 - prev_b3) in
            buf_set_u64(mem, 584, b3 + (c3 & 0)) + buf_set_u64(mem, 1992, sym_fp)
          ) : (
            let c3 = gsd_copy_buf(mem + ((u0 + u1 + u2) & 0), mem + 262144, mem + 22020096, b3) in
            buf_set_u64(mem, 584, b3 + (c3 & 0)) + buf_set_u64(mem, 1992, sym_fp)
          )
        )
      ) in
      let u4 = same_cal == 1 ? u3 : (
        let c4 = b4 > 0 ? gsd_copy_buf(mem + (u3 & 0), mem + 37748736, mem + 54525952, b4) : 0 in
        buf_set_u64(mem, 600, b4 + (c4 & 0)) + buf_set_u64(mem, 2000, cal_fp)
      ) in
      let bh = (same_sym == 1 || sym_inp == 1) ? (u4 & 0) : (
        sym_app == 1 ? gsd_build_ht_append(mem + (u4 & 0), prev_b3, b3) : gsd_build_ht(mem + (u4 & 0))
      ) in
      let bc = same_cal == 1 ? (bh & 0) : gsd_build_cht(mem + (bh & 0)) in
      let _sr_inv = b1 > 0 ? gsd_sr_cache_rebuild(mem + (bc & 0)) : 0 in
      let dmask = ((b0 > 0 || b1 > 0 || b2 > 0) ? 1 : 0) + (same_sym == 0 ? 2 : 0) + (same_cal == 0 ? 4 : 0) + (_sr_inv & 0) in
      let ud = buf_set_u64(mem + (bc & 0), 2008, dmask) in
      1 + (ud & 0)
    )
  );

/// Load all Living Atlas artifacts into resident RAM cache and rebuild O(1) hash index.

// --- Content-fingerprinted ATLAS_RELOAD fast-skip (eliminates reload stall when unchanged) ---
// Arena slots: [976..983] last_reload_fp, [984..991] last_reload_ok, [35651584..35717119] 64 KiB chunk buf.
// Ctx scratch at mem + 992: [0] h, [8] tot, [16] rfd, [24] buf_ptr, [32] stop, [40] base.
/// Performs one fold/loop step for fp u64x4 in the resident daemon.
effect(mmap) fn gsd_fp_u64x4_step(h:int, i:int, ctx:int) -> int =
  let bp = buf_u64(ctx, 24) in let off = i * 32 in let x = (buf_u64(bp, off) ^ buf_u64(bp, off + 8)) ^ (buf_u64(bp, off + 16) ^ buf_u64(bp, off + 24)) in
  gsd_mix62(h, x);

/// Performs one fold/loop step for fp tail in the resident daemon.
effect(mmap) fn gsd_fp_tail_step(h:int, i:int, ctx:int) -> int =
  let bp = buf_u64(ctx, 24) in let base = buf_u64(ctx, 40) in
  gsd_mix62(h, buf_byte(bp, base + i) & 255);

/// Performs one fold/loop step for fp read in the resident daemon.
effect(mmap, read) fn gsd_fp_read_step(st:int, i:int, ctx:int) -> int =
  let stop = buf_u64(ctx, 32) in
  stop != 0 ? st : (
    let rfd = buf_u64(ctx, 16) in let bp = buf_u64(ctx, 24) in let nr = sys_read(rfd, bp, 65536) in
    nr <= 0 ? (
      let u = buf_set_u64(ctx, 32, 1) in
      st + (u & 0)
    ) : (
      let h0 = buf_u64(ctx, 0) in let q = nr / 32 in let rem = nr - (q * 32) in let h1 = q > 0 ? iterate(gsd_fp_u64x4_step, q, h0, ctx) : h0 in
      let ub = buf_set_u64(ctx, 40, q * 32) in let h2 = rem > 0 ? iterate(gsd_fp_tail_step, rem, h1 + (ub & 0), ctx) : (h1 + (ub & 0)) in let t1 = buf_u64(ctx, 8) + nr in let u1 = buf_set_u64(ctx, 0, h2) in
      let u2 = buf_set_u64(ctx, 8, t1) in
      st + ((u1 + u2) & 0)
    )
  );

/// Resident daemon helper implementing fp path.
effect(mmap, fs_ro, read, close) fn gsd_fp_path(mem:int, h:int, path_ptr:int) -> int =
  let rfd = sys_openat(0 - 100, path_ptr, 131072, 0) in
  rfd < 0 ? gsd_mix62(h, 1999999973) : (
    let ctx = mem + 992 in let u0 = buf_set_u64(ctx, 0, h) in let u1 = buf_set_u64(ctx, 8, 0) in let u2 = buf_set_u64(ctx, 16, rfd) in let u3 = buf_set_u64(ctx, 24, mem + 35651584) in let u4 = buf_set_u64(ctx, 32, 0) in
    let rn = iterate(gsd_fp_read_step, 256, (u0 + u1 + u2 + u3 + u4) & 0, ctx) in let h1 = buf_u64(ctx, 0) in let tot = buf_u64(ctx, 8) in let rc = sys_close(rfd) in
    gsd_mix62(gsd_mix62(h1 + ((rn + rc) & 0), tot), 2654435761)
  );

// --- Per-shard (size, mtime_sec, mtime_nsec) -> fp stat cache (fail-closed) ---
// Arena: [35719040..35719199] struct stat (144 B on x86_64: sz@48, mt_s@88, mt_ns@96)
//        [35719200..35719359] 5 x 32 B entries (kind*32): [0] sz, [8] mt_s, [16] mt_ns, [24] fp
/// Resident daemon helper implementing stat meta match.
effect(mmap) fn gsd_stat_meta_match(entry:int, st:int) -> int =
  let cfp = buf_u64(entry, 24) in
  let sz = buf_u64(st, 48) in let ms = buf_u64(st, 88) in let mn = buf_u64(st, 96) in
  (cfp != 0 && sz >= 0 && ms > 0 && sz == buf_u64(entry, 0) && ms == buf_u64(entry, 8) && mn == buf_u64(entry, 16)) ? 1 : 0;

/// Persists save needed from the daemon arena buffer to disk.
effect(mmap) fn gsd_save_needed(dirty:int) -> int = (dirty & 6) != 0 ? 1 : 0;

/// Resident daemon helper implementing fp path cached.
effect(mmap, fs_ro, fstat, read, close) fn gsd_fp_path_cached(mem:int, ap:int, kind:int) -> int =
  let fd = sys_openat(0 - 100, ap, 131072, 0) in
  fd < 0 ? 1469598103934665603 : (
    let st = mem + 35719040 in let ent = mem + 35719200 + (kind * 32) in
    let fst = sys_fstat(fd, st) in let cl = sys_close(fd) in
    (fst == 0 && gsd_stat_meta_match(ent, st) == 1) ? (buf_u64(ent, 24) + (cl & 0)) : (
      let fp = gsd_fp_path(mem + (cl & 0), 1469598103934665603, ap) in
      let _w = (fst == 0 && fp != 0) ? (
        buf_set_u64(ent, 0, buf_u64(st, 48)) +
        buf_set_u64(ent, 8, buf_u64(st, 88)) +
        buf_set_u64(ent, 16, buf_u64(st, 96)) +
        buf_set_u64(ent, 24, fp)
      ) : 0 in
      fp + (_w & 0)
    )
  );

/// Resident daemon helper implementing fp atlas kind.
effect(mmap, fs_ro, fstat, read, close) fn gsd_fp_atlas_kind(mem:int, h:int, ap:int, kind:int) -> int =
  let p0 = gsd_write_atlas_prefix_primary(ap) in let z0 = gsd_write_atlas_suffix(ap, p0, kind) in let fd0 = sys_openat(0 - 100, ap + (z0 & 0), 131072, 0) in
  let fp = fd0 >= 0 ? (let c0 = sys_close(fd0) in gsd_fp_path_cached(mem + (c0 & 0), ap, kind)) : (
    let z1 = gsd_write_atlas_path(ap, kind) in
    gsd_fp_path_cached(mem + (z1 & 0), ap, kind)
  ) in
  gsd_mix62(h, fp);

/// Resident daemon helper implementing atlas5 fp.
effect(mmap, fs_ro, fstat, read, close) fn gsd_atlas5_fp(mem:int) -> int =
  let ap = mem + 1408 in let h0 = 1469598103934665603 in let h1 = gsd_fp_atlas_kind(mem, h0, ap, 0) in let h2 = gsd_fp_atlas_kind(mem, h1, ap, 1) in
  let h3 = gsd_fp_atlas_kind(mem, h2, ap, 2) in let h4 = gsd_fp_atlas_kind(mem, h3, ap, 3) in
  gsd_fp_atlas_kind(mem, h4, ap, 4);

/// Resident daemon helper implementing apl fp.
effect(mmap, fs_ro, read, close) fn gsd_apl_fp(mem:int) -> int = gsd_fp_path(mem, 1469598103934665603, mem + 1600);

/// Resident daemon helper implementing atlas fp.
effect(mmap, fs_ro, fstat, read, close) fn gsd_atlas_fp(mem:int) -> int = gsd_fp_path(mem, gsd_atlas5_fp(mem), mem + 1600);


// --- Binary Atlas Snapshot Cache (<gsd_state_dir>/atlas.bin) ---
// Arena scratch:
//   [35718720..35718783] "<gsd_state_dir>/atlas.bin\0"
//   [35718784..35718847] "<gsd_state_dir>/atlas.bin.tmp\0"
//   [35718848..35718975] 128-byte header ("GSATLS1\0", ver=1, fp, b0..b4, ht, cht, dead, payload, chk)
//   [35718976..35719039] I/O ctx: [0] fd, [8] buf, [16] rem, [24] done, [32] ok
/// Writes write atlas bin path bytes into the target buffer.
effect(mmap) fn gsd_write_atlas_bin_path(dst:int) -> int =
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_w8(dst, p, 7814978109571295023) in let p = gsd_emit_pack8(dst, p, 121398897832801, 6) in
  gsd_emit_b(dst, p, 0) & 0;

/// Writes write atlas bin tmp path bytes into the target buffer.
effect(mmap) fn gsd_write_atlas_bin_tmp_path(dst:int) -> int =
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_w8(dst, p, 7814978109571295023) in let p = gsd_emit_w8(dst, p, 8371750156226163553) in let p = gsd_emit_pack8(dst, p, 28781, 2) in
  gsd_emit_b(dst, p, 0) & 0;

/// Resident daemon helper implementing atlas header check.
effect(mmap) fn gsd_atlas_hdr_chk(hdr:int) -> int =
  let h = 1469598103934665603 in let h = gsd_mix62(h, buf_u64(hdr, 0)) in let h = gsd_mix62(h, buf_u64(hdr, 8)) in let h = gsd_mix62(h, buf_u64(hdr, 16)) in
  let h = gsd_mix62(h, buf_u64(hdr, 24)) in let h = gsd_mix62(h, buf_u64(hdr, 32)) in let h = gsd_mix62(h, buf_u64(hdr, 40)) in let h = gsd_mix62(h, buf_u64(hdr, 48)) in
  let h = gsd_mix62(h, buf_u64(hdr, 56)) in let h = gsd_mix62(h, buf_u64(hdr, 64)) in let h = gsd_mix62(h, buf_u64(hdr, 72)) in let h = gsd_mix62(h, buf_u64(hdr, 80)) in
  let h = gsd_mix62(h, buf_u64(hdr, 88)) in let h = gsd_mix62(h, buf_u64(hdr, 104)) in
  gsd_mix62(h, buf_u64(hdr, 112));

/// Performs one fold/loop step for read exact in the resident daemon.
effect(mmap, read) fn gsd_read_exact_step(st:int, i:int, ctx:int) -> int =
  let rem = buf_u64(ctx, 16) in let ok = buf_u64(ctx, 32) in
  (rem <= 0 || ok == 0) ? (st + (i & 0)) : (
    let fd = buf_u64(ctx, 0) in let base = buf_u64(ctx, 8) in let done = buf_u64(ctx, 24) in let nr = sys_read(fd, base + done, rem) in
    nr <= 0 ? (
      let u = buf_set_u64(ctx, 32, 0) in
      st + (u & 0)
    ) : (
      let u1 = buf_set_u64(ctx, 24, done + nr) in let u2 = buf_set_u64(ctx, 16, rem - nr) in
      st + ((u1 + u2) & 0)
    )
  );

/// Reads read exact value from the buffer or descriptor.
effect(mmap, read) fn gsd_read_exact(mem:int, fd:int, dst:int, len:int) -> int =
  len <= 0 ? 1 : (
    let ctx = mem + 35718976 in let u0 = buf_set_u64(ctx, 0, fd) in let u1 = buf_set_u64(ctx, 8, dst) in let u2 = buf_set_u64(ctx, 16, len) in let u3 = buf_set_u64(ctx, 24, 0) in let u4 = buf_set_u64(ctx, 32, 1) in
    let r = iterate(gsd_read_exact_step, 512, (u0 + u1 + u2 + u3 + u4) & 0, ctx) in
    (buf_u64(ctx, 32) == 1 && buf_u64(ctx, 16) == 0 && buf_u64(ctx, 24) == len) ? (1 + (r & 0)) : (r & 0)
  );

/// Performs one fold/loop step for write exact in the resident daemon.
effect(mmap, write) fn gsd_write_exact_step(st:int, i:int, ctx:int) -> int =
  let rem = buf_u64(ctx, 16) in let ok = buf_u64(ctx, 32) in
  (rem <= 0 || ok == 0) ? (st + (i & 0)) : (
    let fd = buf_u64(ctx, 0) in let base = buf_u64(ctx, 8) in let done = buf_u64(ctx, 24) in let nw = sys_write(fd, base + done, rem) in
    nw == (0 - 4) ? (st + (i & 0)) : (
      nw <= 0 ? (let u = buf_set_u64(ctx, 32, 0) in st + (u & 0)) :
      (let u1 = buf_set_u64(ctx, 24, done + nw) in let u2 = buf_set_u64(ctx, 16, rem - nw) in st + ((u1 + u2) & 0))
    )
  );

/// Writes write exact bytes into the target buffer.
effect(mmap, write) fn gsd_write_exact(mem:int, fd:int, src:int, len:int) -> int =
  len <= 0 ? 1 : (
    let ctx = mem + 35718976 in let u0 = buf_set_u64(ctx, 0, fd) in let u1 = buf_set_u64(ctx, 8, src) in let u2 = buf_set_u64(ctx, 16, len) in let u3 = buf_set_u64(ctx, 24, 0) in let u4 = buf_set_u64(ctx, 32, 1) in
    let r = iterate(gsd_write_exact_step, 512, (u0 + u1 + u2 + u3 + u4) & 0, ctx) in
    (buf_u64(ctx, 32) == 1 && buf_u64(ctx, 16) == 0 && buf_u64(ctx, 24) == len) ? (1 + (r & 0)) : (r & 0)
  );

/// Resident daemon helper implementing atlas cache load.
effect(mmap, fs_ro, read, close) fn gsd_atlas_cache_load(mem:int, a5fp:int) -> int =
  let p = mem + 35718720 in let up = gsd_write_atlas_bin_path(p) in let fd = sys_openat(0 - 100, p + (up & 0), 131072, 0) in
  fd < 0 ? 0 : (
    let hdr = mem + 35718848 in let okh = gsd_read_exact(mem, fd, hdr, 128) in
    let valid = okh == 1 ? (
      let mag = buf_u64(hdr, 0) in let ver = buf_u64(hdr, 8) in let fp = buf_u64(hdr, 16) in let b0 = buf_u64(hdr, 24) in let b1 = buf_u64(hdr, 32) in let b2 = buf_u64(hdr, 40) in
      let b3 = buf_u64(hdr, 48) in let b4 = buf_u64(hdr, 56) in let pay = buf_u64(hdr, 88) in let chk = buf_u64(hdr, 96) in let expect_pay = b0 + b1 + b2 + b3 + b4 + 1048576 + 131072 + 2097152 + 2097152 in
      (mag == 13883861155009351 && ver == 6 && fp == a5fp &&
       b0 >= 0 && b0 <= 65535 &&
       b1 >= 0 && b1 <= 65535 &&
       b2 >= 0 && b2 <= 65535 &&
       b3 > 0 && b3 <= 8126000 &&
       b4 >= 0 && b4 <= 16777000 &&
       pay == expect_pay &&
       chk == gsd_atlas_hdr_chk(hdr)) ? 1 : 0
    ) : 0 in
    let res = valid == 0 ? 0 : (
      let b0 = buf_u64(hdr, 24) in let b1 = buf_u64(hdr, 32) in let b2 = buf_u64(hdr, 40) in let b3 = buf_u64(hdr, 48) in let b4 = buf_u64(hdr, 56) in let r0 = gsd_read_exact(mem, fd, mem + 65536, b0) in
      let r1 = r0 == 1 ? gsd_read_exact(mem, fd, mem + 131072, b1) : 0 in let r2 = r1 == 1 ? gsd_read_exact(mem, fd, mem + 196608, b2) : 0 in let r3 = r2 == 1 ? gsd_read_exact(mem, fd, mem + 262144, b3) : 0 in
      let r4 = r3 == 1 ? gsd_read_exact(mem, fd, mem + 37748736, b4) : 0 in let r5 = r4 == 1 ? gsd_read_exact(mem, fd, mem + 8388608, 1048576) : 0 in let r6 = r5 == 1 ? gsd_read_exact(mem, fd, mem + 16737280, 131072) : 0 in
      let r7 = r6 == 1 ? gsd_read_exact(mem, fd, mem + 71303168, 2097152) : 0 in let r8 = r7 == 1 ? gsd_read_exact(mem, fd, mem + 73400320, 2097152) : 0 in let eof_nr = r8 == 1 ? sys_read(fd, hdr, 1) : 1 in
      eof_nr == 0 ? (
        let s0 = buf_set_u64(mem, 560, b0) in let s1 = buf_set_u64(mem, 568, b1) in let s2 = buf_set_u64(mem, 576, b2) in let s3 = buf_set_u64(mem, 584, b3) in
        let s4 = buf_set_u64(mem, 600, b4) in let s5 = buf_set_u64(mem, 552, buf_u64(hdr, 64)) in let s6 = buf_set_u64(mem, 608, buf_u64(hdr, 72)) in let s7 = buf_set_u64(mem, 592, buf_u64(hdr, 80)) in
        let s8 = buf_set_u64(mem, 1992, buf_u64(hdr, 104)) in let s9 = buf_set_u64(mem, 2000, buf_u64(hdr, 112)) in
        1 + ((s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8 + s9) & 0)
      ) : 0
    ) in
    let cl = sys_close(fd) in
    res + (cl & 0)
  );

/// Resident daemon helper implementing atlas cache save.
effect(mmap, fs_ro, fs_rw, read, write, close) fn gsd_atlas_cache_save(mem:int, a5fp:int) -> int =
  let pb = mem + 35718720 in let pt = mem + 35718784 in let ub = gsd_write_atlas_bin_path(pb) in let ut = gsd_write_atlas_bin_tmp_path(pt) in let b0 = buf_u64(mem, 560) in let b1 = buf_u64(mem, 568) in
  let b2 = buf_u64(mem, 576) in let b3 = buf_u64(mem, 584) in let b4 = buf_u64(mem, 600) in let ht = buf_u64(mem, 552) in let cht = buf_u64(mem, 608) in let dead = buf_u64(mem, 592) in
  let pay = b0 + b1 + b2 + b3 + b4 + 1048576 + 131072 + 2097152 + 2097152 in let hdr = mem + 35718848 in let h0 = buf_set_u64(hdr, 0, 13883861155009351) + buf_set_u64(hdr, 8, 6) + buf_set_u64(hdr, 16, a5fp) in
  let h1 = buf_set_u64(hdr, 24, b0) + buf_set_u64(hdr, 32, b1) + buf_set_u64(hdr, 40, b2) in let h2 = buf_set_u64(hdr, 48, b3) + buf_set_u64(hdr, 56, b4) + buf_set_u64(hdr, 64, ht) in
  let h3 = buf_set_u64(hdr, 72, cht) + buf_set_u64(hdr, 80, dead) + buf_set_u64(hdr, 88, pay) + buf_set_u64(hdr, 104, buf_u64(mem, 1992)) + buf_set_u64(hdr, 112, buf_u64(mem, 2000)) + buf_set_u64(hdr, 120, 0) in
  let chk = gsd_atlas_hdr_chk(hdr + ((h0 + h1 + h2 + h3) & 0)) in
  let h4 = buf_set_u64(hdr, 96, chk) in let fd = sys_openat(0 - 100, pt + ((ub + ut + h4) & 0), 131649, 420) in
  fd < 0 ? 0 : (
    let w0 = gsd_write_exact(mem, fd, hdr, 128) in let w1 = w0 == 1 ? gsd_write_exact(mem, fd, mem + 65536, b0) : 0 in let w2 = w1 == 1 ? gsd_write_exact(mem, fd, mem + 131072, b1) : 0 in
    let w3 = w2 == 1 ? gsd_write_exact(mem, fd, mem + 196608, b2) : 0 in let w4 = w3 == 1 ? gsd_write_exact(mem, fd, mem + 262144, b3) : 0 in let w5 = w4 == 1 ? gsd_write_exact(mem, fd, mem + 37748736, b4) : 0 in
    let w6 = w5 == 1 ? gsd_write_exact(mem, fd, mem + 8388608, 1048576) : 0 in let w7 = w6 == 1 ? gsd_write_exact(mem, fd, mem + 16737280, 131072) : 0 in
    let w8 = w7 == 1 ? gsd_write_exact(mem, fd, mem + 71303168, 2097152) : 0 in let w9 = w8 == 1 ? gsd_write_exact(mem, fd, mem + 73400320, 2097152) : 0 in let fs = w9 == 1 ? sys_fsync(fd) : (0 - 1) in
    let cl = sys_close(fd) in
    fs == 0 ? (
      let rn = sys_rename(pt, pb) in let dfd = rn == 0 ? sys_openat(0 - 100, mem + 35718656, 131072, 0) : (0 - 1) in let dfs = dfd >= 0 ? (sys_fsync(dfd) + sys_close(dfd)) : 0 in
      (rn == 0 ? 1 : 0) + ((cl + dfs) & 0)
    ) : (
      let ul = sys_unlinkat(0 - 100, pt, 0) in
      (cl + ul) & 0
    )
  );

/// Resident daemon helper implementing reload atlas.
effect(mmap, fs_ro, fstat, read, close) fn gsd_reload_atlas(mem:int) -> int = gsd_reload_atlas_atomic(mem);

/// Writes emit hex nib bytes into the target buffer.
effect(mmap) fn gsd_emit_hex_nib(out:int, pos:int, nib:int) -> int =
  let n = nib & 15 in
  gsd_emit_b(out, pos, n < 10 ? (48 + n) : (87 + n));

/// Performs one fold/loop step for emit hex16 in the resident daemon.
effect(mmap) fn gsd_emit_hex16_step(pos:int, i:int, ctx:int) -> int =
  let out = buf_u64(ctx, 0) in let val = buf_u64(ctx, 8) in let shift = (15 - i) * 4 in
  gsd_emit_hex_nib(out, pos, (val >> shift) & 15);

/// Writes emit hex16 bytes into the target buffer.
effect(mmap) fn gsd_emit_hex16(mem:int, out:int, pos:int, val:int) -> int =
  let u0 = buf_set_u64(mem, 840, out) in let u1 = buf_set_u64(mem, 848, val) in
  iterate(gsd_emit_hex16_step, 16, pos + ((u0 + u1) & 0), mem + 840);

/// Performs one fold/loop step for emit dec rev in the resident daemon.
effect(mmap) fn gsd_emit_dec_rev_step(st:int, i:int, mem:int) -> int =
  let n = buf_u64(mem, 624) in let cnt = buf_u64(mem, 632) in
  (n == 0 && cnt > 0) ? st : (
    let d = n - ((n / 10) * 10) in let u0 = buf_set_byte(mem + 640, cnt, 48 + d) in let u1 = buf_set_u64(mem, 624, n / 10) in let u2 = buf_set_u64(mem, 632, cnt + 1) in
    st + ((u0 + u1 + u2 + i) & 0)
  );

/// Performs one fold/loop step for emit dec copy in the resident daemon.
effect(mmap) fn gsd_emit_dec_copy_step(pos:int, i:int, mem:int) -> int =
  let cnt = buf_u64(mem, 632) in let out = buf_u64(mem, 616) in
  gsd_emit_b(out, pos, buf_byte(mem + 640, (cnt - 1) - i));

/// Writes emit u64 dec bytes into the target buffer.
effect(mmap) fn gsd_emit_u64_dec(mem:int, out:int, pos:int, val:int) -> int =
  let u0 = buf_set_u64(mem, 616, out) in let u1 = buf_set_u64(mem, 624, val < 0 ? 0 : val) in let u2 = buf_set_u64(mem, 632, 0) in let r0 = iterate(gsd_emit_dec_rev_step, 20, 0, mem + ((u0 + u1 + u2) & 0)) in
  let cnt = buf_u64(mem, 632) in
  iterate(gsd_emit_dec_copy_step, cnt, pos + (r0 & 0), mem);

/// Formats status into the output buffer.
effect(mmap) fn gsd_format_status(mem:int, out:int) -> int =
  // "OK epoch=<E> tx=<T> head=<H16> atlas_syms=<S> ht=<N>\n"
  let p = gsd_emit_w8(out, 0, 7521978331162495823) in let p = gsd_emit_pack8(out, p, 61, 1) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 512)) in let p = gsd_emit_pack8(out, p, 1031304224, 4) in
  let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 520)) in let p = gsd_emit_pack8(out, p, 67501340059680, 6) in
  let p = gsd_emit_hex16(mem, out, p, buf_u64(mem, 528)) in let p = gsd_emit_w8(out, p, 8313490299417813280) in
  let p = gsd_emit_pack8(out, p, 1030974841, 4) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 584)) in
  let p = gsd_emit_pack8(out, p, 1031039008, 4) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 552)) in
  gsd_emit_b(out, p, 10);

/// Formats pong into the output buffer.
effect(mmap) fn gsd_format_pong(out:int) -> int =
  // "PONG gsd-v2\n"
  let p = gsd_emit_w8(out, 0, 7238242414447447888) in let p = gsd_emit_pack8(out, p, 3307053, 3) in
  gsd_emit_b(out, p, 10);

/// Format fail-closed 3-part error for unknown or malformed command.
effect(mmap) fn gsd_format_err(out:int) -> int =
  let p = 0 in
  let p = gsd_emit_w8(out, p, 8386098841993237061) in
  let p = gsd_emit_w8(out, p, 7236549437611401789) in
  let p = gsd_emit_w8(out, p, 7741253716386805536) in
  let p = gsd_emit_w8(out, p, 6877682036614066030) in
  let p = gsd_emit_w8(out, p, 7308623593077498221) in
  let p = gsd_emit_w8(out, p, 7953758733700652900) in
  let p = gsd_emit_w8(out, p, 8319623474010529892) in
  let p = gsd_emit_w8(out, p, 6868905652757012581) in
  let p = gsd_emit_w8(out, p, 8245844928920900162) in
  let p = gsd_emit_w8(out, p, 6007611967854100768) in
  let p = gsd_emit_w8(out, p, 4703255955130958167) in
  let p = gsd_emit_pack8(out, p, 678212, 3) in
  p;

/// Performs one fold/loop step for parse u64 in the resident daemon.
effect(mmap) fn gsd_parse_u64_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let pos = buf_u64(mem, 672) in let lim = buf_u64(mem, 680) in let done = buf_u64(mem, 688) in let idx = pos + i in
  (done == 1 || idx >= lim) ? acc : (
    let c = buf_byte(rx, idx) in
    (c >= 48 && c <= 57) ? (
      let u = buf_set_u64(mem, 696, idx + 1) in
      (acc * 10) + (c - 48) + (u & 0)
    ) : (
      let u = buf_set_u64(mem, 688, 1) in
      acc + (u & 0)
    )
  );

/// Parses parse u64 from the input buffer slice.
effect(mmap) fn gsd_parse_u64(mem:int, start:int, lim:int) -> int =
  let u0 = buf_set_u64(mem, 672, start) in let u1 = buf_set_u64(mem, 680, lim) in let u2 = buf_set_u64(mem, 688, 0) in let u3 = buf_set_u64(mem, 696, start) in
  iterate(gsd_parse_u64_step, 20, 0, mem + ((u0 + u1 + u2 + u3) & 0));

/// Returns 1 iff the preceding gsd_parse_u64 consumed the entire non-empty [start, lim) slice (<=18 ASCII digits, no overflow).
effect(mmap) fn gsd_u64_field_ok(mem:int, start:int, lim:int) -> int =
  (lim > start && (lim - start) <= 18 && buf_u64(mem, 696) == lim) ? 1 : 0;

/// Writes write apl path bytes into the target buffer.
effect(mmap) fn gsd_write_apl_path(dst:int) -> int =
  // "<gsd_state_dir>/gsd.apl\0" (21 bytes)
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in let p = gsd_emit_w8(dst, p, 7238242479360927535) in let p = gsd_emit_pack8(dst, p, 1819304238, 4) in
  gsd_emit_b(dst, p, 0);

/// Compute 62-bit FNV-1a/mix62 checksum over payload len + rx_buf[0..len-1].
effect(mmap) fn gsd_apl_chk_step(h:int, i:int, mem:int) -> int = gsd_mix62(h, buf_byte(mem + 2048, i) & 255);

/// Resident daemon helper implementing apl check.
effect(mmap) fn gsd_apl_chk(mem:int, n:int) -> int =
  let h0 = gsd_mix62(1469598103934665603, n & 1023) in
  iterate(gsd_apl_chk_step, n, h0, mem);

/// Durable framed append to companion Atlas-Patch WAL (<gsd_state_dir>/gsd.apl).
/// Frame: [0..3]=0x41505731 ("APW1"), [4..7]=len_u32, [8..15]=chk_u64, [16..16+len-1]=payload.
effect(mmap, write) fn gsd_apl_append(mem:int, n:int) -> int =
  (n < 15 || n > 1023) ? 0 : (
    let afd = buf_u64(mem, 960) in
    afd < 0 ? 0 : (
      let hdr = mem + 1552 in let chk = gsd_apl_chk(mem, n) in let u0 = gsd_c_put_u32_le(hdr, 0, 1095784241) in let u1 = gsd_c_put_u32_le(hdr, 4, n) in
      let u2 = buf_set_u64(hdr, 8, chk) in let w0 = sys_write(afd, hdr + ((u0 + u1 + u2) & 0), 16) in
      w0 == 16 ? sys_write(afd, mem + 2048, n) : 0
    )
  );

// Incremental APL WAL state at mem+1728..1799:
// [1728] last_atlas5_fp, [1736] last_apl_off, [1744] last_apl_pre_h, [1752] last_apl_tot_fp,
// [1760] apl_delta_ok, [1768] apl_cur_off, [1776] apl_cur_h, [1784] apl_rem, [1792] apl_applied.
/// Performs one fold/loop step for apl hbuf in the resident daemon.
effect(mmap) fn gsd_apl_hbuf_step(h:int, i:int, ptr:int) -> int = gsd_mix62(h, buf_byte(ptr, i) & 255);

/// Resident daemon helper implementing apl hbuf.
effect(mmap) fn gsd_apl_hbuf(h:int, ptr:int, n:int) -> int = n <= 0 ? h : iterate(gsd_apl_hbuf_step, n, h, ptr);

/// Performs one fold/loop step for apl skip in the resident daemon.
effect(mmap, read) fn gsd_apl_skip_step(st:int, i:int, rfd:int) -> int =
  let mem = st in let rem = buf_u64(mem, 1784) in
  rem <= 0 ? (mem + (i & 0)) : (
    let want = rem > 4096 ? 4096 : rem in let buf = mem + 35651584 in let nr = sys_read(rfd, buf, want) in
    nr != want ? (
      let u0 = buf_set_u64(mem, 1760, 0) in let u1 = buf_set_u64(mem, 1784, 0) in
      mem + ((u0 + u1) & 0)
    ) : (
      let h1 = gsd_apl_hbuf(buf_u64(mem, 1776), buf, nr) in let u0 = buf_set_u64(mem, 1776, h1) in let u1 = buf_set_u64(mem, 1784, rem - nr) in
      mem + ((u0 + u1) & 0)
    )
  );

/// Fail-closed replay step for one framed Atlas-Patch WAL record.
effect(mmap, read) fn gsd_apl_replay_step(mem:int, i:int, rfd:int) -> int =
  let stop = buf_u64(mem, 968) in
  stop != 0 ? mem : (
    let hdr = mem + 1552 in let hn = sys_read(rfd, hdr, 16) in
    hn != 16 ? (
      let u = buf_set_u64(mem, 968, 1) in mem + (u & 0)
    ) : (
      let magic = gsd_c_get_u32_le(hdr, 0) in let plen = gsd_c_get_u32_le(hdr, 4) in let want = buf_u64(hdr, 8) in
      (magic != 1095784241 || plen < 15 || plen > 1023) ? (
        let u = buf_set_u64(mem, 968, 1) in mem + (u & 0)
      ) : (
        let pn = sys_read(rfd, mem + 2048, plen) in
        pn != plen ? (
          let u = buf_set_u64(mem, 968, 1) in mem + (u & 0)
        ) : (
          let got = gsd_apl_chk(mem, plen) in
          got != want ? (
            let u = buf_set_u64(mem, 968, 1) in mem + (u & 0)
          ) : (
            let ok = gsd_atlas_patch(mem, plen) in
            ok == 1 ? (
              let h1 = gsd_apl_hbuf(buf_u64(mem, 1776), hdr, 16) in let h2 = gsd_apl_hbuf(h1, mem + 2048, plen) in let o2 = buf_u64(mem, 1768) + 16 + plen in let c2 = buf_u64(mem, 1792) + 1 in
              let u0 = buf_set_u64(mem, 1776, h2) in let u1 = buf_set_u64(mem, 1768, o2) in let u2 = buf_set_u64(mem, 1792, c2) in
              mem + ((u0 + u1 + u2 + i) & 0)
            ) : (
              let u = buf_set_u64(mem, 968, 1) in mem + (u & 0)
            )
          )
        )
      )
    )
  );

/// Replay all valid leading records from companion Atlas-Patch WAL into RAM index.
effect(mmap, fs_ro, read, close) fn gsd_apl_replay(mem:int) -> int =
  let u_off0 = buf_set_u64(mem, 1736, 0) in let u_h0 = buf_set_u64(mem, 1744, 1469598103934665603) in let rfd = sys_openat(0 - 100, mem + 1600 + ((u_off0 + u_h0) & 0), 131072, 0) in
  rfd < 0 ? 0 : (
    let u0 = buf_set_u64(mem, 968, 0) in let u1 = buf_set_u64(mem, 1768, 0) in let u2 = buf_set_u64(mem, 1776, 1469598103934665603) in let u3 = buf_set_u64(mem, 1792, 0) in
    let rm = iterate(gsd_apl_replay_step, 4096, mem + ((u0 + u1 + u2 + u3) & 0), rfd) in let cl = sys_close(rfd) in
    let s0 = buf_set_u64(mem, 1736, buf_u64(mem, 1768)) in let s1 = buf_set_u64(mem, 1744, buf_u64(mem, 1776)) in
    (rm + cl + s0 + s1) & 0
  );

/// Fail-closed incremental delta replay when only gsd.apl changed (prefix verified byte-for-byte via mix62).
/// Returns 1 if prefix matched and tail records were ingested (or stopped cleanly at corrupt tail),
/// or 0 if gsd.apl shrank/rewrote inside [0..last_apl_off) requiring full atomic reload.
effect(mmap, fs_ro, read, close) fn gsd_apl_delta_replay(mem:int) -> int =
  let loff = buf_u64(mem, 1736) in let lh = buf_u64(mem, 1744) in let rfd = sys_openat(0 - 100, mem + 1600, 131072, 0) in
  rfd < 0 ? (loff == 0 ? 1 : 0) : (
    let u0 = buf_set_u64(mem, 1760, 1) in let u1 = buf_set_u64(mem, 1768, 0) in let u2 = buf_set_u64(mem, 1776, 1469598103934665603) in let u3 = buf_set_u64(mem, 1784, loff) in let u4 = buf_set_u64(mem, 1792, 0) in
    let sk = loff > 0 ? iterate(gsd_apl_skip_step, 1024, mem + ((u0 + u1 + u2 + u3 + u4) & 0), rfd) : mem + ((u0 + u1 + u2 + u3 + u4) & 0) in
    let ok_sk = (buf_u64(mem, 1760) == 1 && buf_u64(mem, 1784) == 0 && buf_u64(mem, 1776) == lh) ? 1 : 0 in
    ok_sk == 0 ? (
      let cl = sys_close(rfd) in (sk + cl) & 0
    ) : (
      let u5 = buf_set_u64(mem, 968, 0) in let u6 = buf_set_u64(mem, 1768, loff) in let rm = iterate(gsd_apl_replay_step, 4096, mem + ((u5 + u6) & 0), rfd) in let cl = sys_close(rfd) in
      let s0 = buf_set_u64(mem, 1736, buf_u64(mem, 1768)) in let s1 = buf_set_u64(mem, 1744, buf_u64(mem, 1776)) in
      1 + ((rm + cl + s0 + s1) & 0)
    )
  );

/// Fail-closed 32-byte GWL2 framed append with keyed PQC-Only SHAKE256 MAC + auto-compaction at 64 records.
effect(mmap, fs_ro, fs_rw, write, close) fn gsd_wal_append(mem:int, ep:int, sh:int, val:int) -> int =
  buf_u64(mem, 1832) == 0 ? 0 : (
    let rec = mem + 1568 in let chk = gsd_wal_chk(mem, ep, sh, val) in let u0 = gsd_c_put_u32_le(rec, 0, 843863879) in let u1 = gsd_c_put_u32_le(rec, 4, ep) in let u2 = gsd_c_put_u32_le(rec, 8, sh) in let u3 = gsd_c_put_u32_le(rec, 12, 0) in
    let u4 = buf_set_u64(rec, 16, val) in let u5 = buf_set_u64(rec, 24, chk) in let wfd = buf_u64(mem, 536) in let nw = wfd >= 0 ? sys_write(wfd, rec + ((u0 + u1 + u2 + u3 + u4 + u5) & 0), 32) : 0 in
    nw != 32 ? nw : (
      let cnt = buf_u64(mem, 1848) + 1 in let uc = buf_set_u64(mem, 1848, cnt) in let _cm = cnt >= 64 ? gsd_compact_wal(mem + (uc & 0)) : 0 in
      nw + (_cm & 0)
    )
  );

// --- Fast O(1) Hash Lookup + O(N) Substring Fallback ---
/// Performs one fold/loop step for match at in the resident daemon.
effect(mmap) fn gsd_match_at_step(ok:int, j:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let syms = mem + 262144 in let rx = mem + 2048 in let pos = buf_u64(mem, 760) in let q_start = buf_u64(mem, 704) in
    (buf_byte(syms, pos + j) & 255) == (buf_byte(rx, q_start + j) & 255) ? 1 : 0
  );

/// Performs one fold/loop step for copy line in the resident daemon.
effect(mmap) fn gsd_copy_line_step(op:int, j:int, mem:int) -> int =
  let syms = mem + 262144 in let tx = mem + 4096 in let ls = buf_u64(mem, 768) in
  op >= 60000 ? op : gsd_emit_b(tx, op, buf_byte(syms, ls + j) & 255);

/// Performs one fold/loop step for hash query in the resident daemon.
effect(mmap) fn gsd_hash_q_step(h:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let qs = buf_u64(mem, 704) in
  gsd_mix62(h, buf_byte(rx, qs + i) & 255);

/// Performs one fold/loop step for find tab1 in the resident daemon.
effect(mmap) fn gsd_find_tab1_step(pos:int, i:int, mem:int) -> int =
  pos >= 0 ? pos : (
    let syms = mem + 262144 in let ls = buf_u64(mem, 768) in
    (buf_byte(syms, ls + i) & 255) == 9 ? (ls + i + 1) : (0 - 1)
  );

/// Performs one fold/loop step for ht probe in the resident daemon.
effect(mmap) fn gsd_ht_probe_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let ht = mem + 8388608 in let b0 = buf_u64(mem, 776) in let qtag = buf_u64(mem, 784) in let slot = ((b0 + k) & 131071) * 8 in let v = buf_u64(ht, slot) in
    v == 0 ? 1 : (
      let tag = (v >> 34) & 65535 in
      tag != qtag ? 0 : (
        let ls = v & 16777215 in let llen = (v >> 24) & 1023 in let qlen = buf_u64(mem, 712) in let u0 = buf_set_u64(mem, 768, ls) in
        let fstart = iterate(gsd_find_tab1_step, llen < 192 ? llen : 192, (0 - 1) + (u0 & 0), mem) in
        fstart < 0 ? 0 : (
          let syms = mem + 262144 in let after = buf_byte(syms, fstart + qlen) & 255 in
          after != 9 ? 0 : (
            let u1 = buf_set_u64(mem, 760, fstart) in let ok = iterate(gsd_match_at_step, qlen, 1 + (u1 & 0), mem) in
            ok == 0 ? 0 : (
              let op = buf_u64(mem, 744) in let op2 = (op + llen < 60000) ? iterate(gsd_copy_line_step, llen, op, mem) : op in let u2 = buf_set_u64(mem, 744, op2) in
              u2 & 0
            )
          )
        )
      )
    )
  );

/// Performs one fold/loop step for find byte in the resident daemon.
effect(mmap) fn gsd_find_byte_step(st:int, i:int, mem:int) -> int =
  let hits = (st >> 25) & 127 in
  hits >= 50 ? st : (
    let syms = mem + 262144 in let c = buf_byte(syms, i) & 255 in let ls = st & 16777215 in let matched = (st >> 24) & 1 in
    c == 10 ? (
      matched == 1 ? (
        let llen = (i - ls) + 1 in let op = buf_u64(mem, 744) in let u0 = buf_set_u64(mem, 768, ls) in
        let op2 = (llen > 0 && llen < 1024 && op + llen < 60000) ?
          iterate(gsd_copy_line_step, llen, op + (u0 & 0), mem) : op in
        let u1 = buf_set_u64(mem, 744, op2) in
        ((i + 1) & 16777215) | (((hits + 1) & 127) << 25) | (u1 & 0)
      ) : (
        ((i + 1) & 16777215) | ((hits & 127) << 25)
      )
    ) : (
      matched == 1 ? st : (
        let q0 = buf_u64(mem, 720) in
        c != q0 ? st : (
          let qlen = buf_u64(mem, 712) in let slen = buf_u64(mem, 584) in
          (i + qlen > slen) ? st : (
            let u2 = buf_set_u64(mem, 760, i) in let ok = iterate(gsd_match_at_step, qlen, 1 + (u2 & 0), mem) in
            ok == 1 ? (ls | (1 << 24) | ((hits & 127) << 25)) : st
          )
        )
      )
    )
  );

// Match-first chunked SWAR scan: scratch [736]=c_lo [752]=c_hi [776]=q_last [784]=last_ls [792]=scan_base [800]=cmask [808]=scan_end
/// Searches for find emit at and returns its index or offset.
effect(mmap) fn gsd_find_emit_at(hits:int, pos:int, mem:int) -> int =
  hits >= 50 ? hits : (
    let qlen = buf_u64(mem, 712) in let slen = buf_u64(mem, 584) in
    (pos + qlen > slen) ? hits : (
      let syms = mem + 262144 in
      let qlast = buf_u64(mem, 776) in
      (buf_byte(syms, pos + qlen - 1) & 255) != qlast ? hits : (
        let u2 = buf_set_u64(mem, 760, pos) in
        let ok = qlen <= 1 ? (1 + (u2 & 0)) : iterate(gsd_match_at_step, qlen, 1 + (u2 & 0), mem) in
        ok == 0 ? hits : (
          let ctx = mem + 912 in
          let u_b = buf_set_u64(ctx, 0, syms) + buf_set_u64(ctx, 8, pos) in
          let ls = iterate(gsd_find_ls_back_step, 1024, (0 - 1) + (u_b & 0), ctx) in
          let c_lo = buf_u64(mem, 736) in let c_hi = buf_u64(mem, 752) in let last_ls = buf_u64(mem, 784) in
          (ls < 0 || ls < c_lo || ls >= c_hi || (last_ls != (0 - 1) && ls <= last_ls)) ? hits : (
            let u_f = buf_set_u64(ctx, 0, syms) + buf_set_u64(ctx, 8, pos + qlen - 1) + buf_set_u64(ctx, 16, slen) in
            let le = iterate(gsd_find_le_fwd_step, 1024, (0 - 1) + (u_f & 0), ctx) in
            let llen = (le - ls) + 1 in
            let op = buf_u64(mem, 744) in
            let u0 = buf_set_u64(mem, 768, ls) in
            let op2 = (le >= ls && llen > 0 && llen < 1024 && op + llen < 60000) ?
              iterate(gsd_copy_line_step, llen, op + (u0 & 0), mem) : op in
            let u1 = buf_set_u64(mem, 744, op2) + buf_set_u64(mem, 784, ls) in
            hits + 1 + (u1 & 0)
          )
        )
      )
    )
  );

/// Searches for find mask lanes and returns its index or offset.
effect(mmap) fn gsd_find_mask_lanes(hits:int, msk:int, b:int, mem:int) -> int =
  let h0 = (msk & 128) != 0 ? gsd_find_emit_at(hits, b, mem) : hits in
  let h1 = (msk & 32768) != 0 ? gsd_find_emit_at(h0, b + 1, mem) : h0 in
  let h2 = (msk & 8388608) != 0 ? gsd_find_emit_at(h1, b + 2, mem) : h1 in
  let h3 = (msk & 2147483648) != 0 ? gsd_find_emit_at(h2, b + 3, mem) : h2 in
  let h4 = (msk & 549755813888) != 0 ? gsd_find_emit_at(h3, b + 4, mem) : h3 in
  let h5 = (msk & 140737488355328) != 0 ? gsd_find_emit_at(h4, b + 5, mem) : h4 in
  let h6 = (msk & 36028797018963968) != 0 ? gsd_find_emit_at(h5, b + 6, mem) : h5 in
  (msk & (0 - 9223372036854775808)) != 0 ? gsd_find_emit_at(h6, b + 7, mem) : h6;

/// Performs one fold/loop step for find fast w8 in the resident daemon.
effect(mmap) fn gsd_find_fast_w8_step(hits:int, k:int, mem:int) -> int =
  hits >= 50 ? hits : (
    let syms = mem + 262144 in let b = buf_u64(mem, 792) + (k << 3) in let w = buf_u64(syms, b) in
    let x = w ^ buf_u64(mem, 728) in
    let msk = (x - 72340172838076673) & (x ^ (0 - 1)) & (0 - 9187201950435737472) in
    msk == 0 ? hits : gsd_find_mask_lanes(hits, msk, b, mem)
  );

/// Performs one fold/loop step for find fast tail in the resident daemon.
effect(mmap) fn gsd_find_fast_tail_step(hits:int, i:int, mem:int) -> int =
  hits >= 50 ? hits : (
    let b = buf_u64(mem, 792) + i in
    (buf_byte(mem + 262144, b) & 255) == buf_u64(mem, 720) ? gsd_find_emit_at(hits, b, mem) : hits
  );

/// Performs one fold/loop step for find chunk iter in the resident daemon.
effect(mmap) fn gsd_find_chunk_iter_step(hits:int, c:int, mem:int) -> int =
  hits >= 50 ? hits : (
    let cmask = buf_u64(mem, 800) in
    ((cmask >> c) & 1) == 0 ? hits : (
      let slen = buf_u64(mem, 584) in let c_lo = c << 17 in
      c_lo >= slen ? hits : (
        let c_hi_raw = c_lo + 131072 in let c_hi = c_hi_raw > slen ? slen : c_hi_raw in
        let se_raw = c_hi + 1024 in let se = se_raw > slen ? slen : se_raw in
        let span = se - c_lo in let chunks = span >> 3 in let rem = span & 7 in
        let us = buf_set_u64(mem, 736, c_lo) + buf_set_u64(mem, 752, c_hi) + buf_set_u64(mem, 792, c_lo) + buf_set_u64(mem, 808, se) in
        let h1 = chunks > 0 ? iterate(gsd_find_fast_w8_step, chunks, hits + (us & 0), mem) : hits in
        let ut = rem > 0 ? buf_set_u64(mem, 792, c_lo + (chunks << 3)) : 0 in
        rem > 0 ? iterate(gsd_find_fast_tail_step, rem, h1 + (ut & 0), mem) : h1
      )
    )
  );

/// Search resident RAM symbols: O(1) hash lookup, O(q) 64-chunk trigram bitmask, match-first SWAR chunk scan.
effect(mmap) fn gsd_atlas_find(mem:int, q_start:int, q_len:int) -> int =
  let slen = buf_u64(mem, 584) in
  (q_len <= 0 || slen <= 0) ? 0 : (
    let rx = mem + 2048 in let q0 = buf_byte(rx, q_start) & 255 in let u0 = buf_set_u64(mem, 704, q_start) in let u1 = buf_set_u64(mem, 712, q_len) in
    let u2 = buf_set_u64(mem, 720, q0) in let u2m = buf_set_u64(mem, 728, q0 * 72340172838076673) in let u3 = buf_set_u64(mem, 744, 0) in
    let qh = iterate(gsd_hash_q_step, q_len, 1469598103934665603, mem + ((u0 + u1 + u2 + u2m + u3) & 0)) in let u4 = buf_set_u64(mem, 776, qh & 131071) in let u5 = buf_set_u64(mem, 784, qh & 65535) in
    let pr = iterate(gsd_ht_probe_step, 128, 0, mem + ((u4 + u5) & 0)) in let exact_len = buf_u64(mem, 744) + (pr & 0) in
    exact_len > 0 ? exact_len : (
      let cmask = q_len >= 3 ? iterate(gsd_tri_check_step, q_len - 2, 0 - 1, mem) : (0 - 1) in
      cmask == 0 ? 0 : (
        let qlast = buf_byte(rx, q_start + q_len - 1) & 255 in
        let uc = buf_set_u64(mem, 776, qlast) + buf_set_u64(mem, 784, 0 - 1) + buf_set_u64(mem, 800, cmask) in
        let r = iterate(gsd_find_chunk_iter_step, 64, uc & 0, mem) in
        buf_u64(mem, 744) + (r & 0)
      )
    )
  );

// --- ATLAS_QUERY <sym>: O(1) compact (<1600 B / <500 tok, <2 ms) def + direct callers ---
/// Performs one fold/loop step for query copy def in the resident daemon.
effect(mmap) fn gsd_q_copy_def_step(op:int, j:int, mem:int) -> int =
  let syms = mem + 262144 in let tx = mem + 4096 in let ls = buf_u64(mem, 768) in
  op >= 900 ? op : gsd_emit_b(tx, op, buf_byte(syms, ls + j) & 255);

/// Performs one fold/loop step for query ht probe in the resident daemon.
effect(mmap) fn gsd_q_ht_probe_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let ht = mem + 8388608 in let b0 = buf_u64(mem, 776) in let qtag = buf_u64(mem, 784) in let slot = ((b0 + k) & 131071) * 8 in let v = buf_u64(ht, slot) in
    v == 0 ? 1 : (
      let tag = (v >> 34) & 65535 in
      tag != qtag ? 0 : (
        let ls = v & 16777215 in let llen = (v >> 24) & 1023 in let qlen = buf_u64(mem, 712) in let u0 = buf_set_u64(mem, 768, ls) in
        let fstart = iterate(gsd_find_tab1_step, llen < 192 ? llen : 192, (0 - 1) + (u0 & 0), mem) in
        fstart < 0 ? 0 : (
          let syms = mem + 262144 in let after = buf_byte(syms, fstart + qlen) & 255 in
          after != 9 ? 0 : (
            let u1 = buf_set_u64(mem, 760, fstart) in let ok = iterate(gsd_match_at_step, qlen, 1 + (u1 & 0), mem) in
            ok == 0 ? 0 : (
              let op = buf_u64(mem, 744) in
              (op + 4 + llen > 900) ? 1 : (
                let tx = mem + 4096 in let p3 = gsd_emit_pack8(tx, op, 541476164, 4) in let op2 = iterate(gsd_q_copy_def_step, llen, p3, mem) in let u2 = buf_set_u64(mem, 744, op2) in
                let u3 = buf_set_u64(mem, 752, buf_u64(mem, 752) + 1) in
                (u2 + u3) & 0
              )
            )
          )
        )
      )
    )
  );

/// Performs one fold/loop step for query match cb in the resident daemon.
effect(mmap) fn gsd_q_match_cb_step(ok:int, j:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let rx = mem + 2048 in let cb = mem + 37748736 in let qs = buf_u64(mem, 704) in let ls = buf_u64(mem, 768) in
    (buf_byte(rx, qs + j) & 255) == (buf_byte(cb, ls + j) & 255) ? 1 : 0
  );

/// Performs one fold/loop step for query copy caller in the resident daemon.
effect(mmap) fn gsd_q_copy_caller_step(op:int, j:int, mem:int) -> int =
  let cb = mem + 37748736 in let tx = mem + 4096 in let start = buf_u64(mem, 760) in
  op >= 1590 ? op : gsd_emit_b(tx, op, buf_byte(cb, start + j) & 255);

/// Performs one fold/loop step walking the separate-chaining CHT bucket in the resident daemon.
effect(mmap) fn gsd_q_cht_probe_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let idx = buf_u64(mem, 776) in
    (idx == 0 || idx > 163840) ? 1 : (
      let cht = mem + 71303168 in let ei = idx - 1 in
      let v = buf_u64(cht, 131072 + (ei * 8)) in
      let nxt = gsd_c_get_u32_le(cht, 1441792 + (ei * 4)) & 4294967295 in
      let un = buf_set_u64(mem, 776, nxt) in
      let qtag = buf_u64(mem, 784) in
      let tag = (v >> 34) & 65535 in
      tag != qtag ? (un & 0) : (
        let ls = v & 16777215 in let llen = (v >> 24) & 1023 in let qlen = buf_u64(mem, 712) in let cb = mem + 37748736 in
        (llen <= qlen + 2 || (buf_byte(cb, ls + qlen) & 255) != 9) ? (un & 0) : (
          let u0 = buf_set_u64(mem, 768, ls) in let ok = iterate(gsd_q_match_cb_step, qlen, 1 + (u0 & 0), mem) in
          ok == 0 ? (un & 0) : (
            let tot = buf_u64(mem, 808) + 1 in let ut = buf_set_u64(mem, 808, tot) in let op = buf_u64(mem, 744) in let clen = llen - (qlen + 1) in
            (op + clen > 1590) ? ((un + ut) & 0) : (
              let us = buf_set_u64(mem, 760, ls + qlen + 1) in let op2 = iterate(gsd_q_copy_caller_step, clen, op + (us & 0), mem) in let u2 = buf_set_u64(mem, 744, op2) in let u3 = buf_set_u64(mem, 816, buf_u64(mem, 816) + 1) in
              (un + ut + u2 + u3) & 0
            )
          )
        )
      )
    )
  );

/// Outer 512-node chunk walker for separate-chaining CHT (up to 32*512=16384 nodes/bucket).
effect(mmap) fn gsd_q_cht_chunk_step(done:int, c:int, mem:int) -> int =
  done == 1 ? 1 : (
    let idx = buf_u64(mem, 776) in
    (idx == 0 || idx > 163840) ? 1 : (iterate(gsd_q_cht_probe_step, 512, 0, mem) & 0)
  );


// --- ATLAS_BRIEF <symbol_or_file> (single RAM onboarding brief for agents) ---
// Strict NUL/delimiter command checks for ATLAS_BRIEF and ATLAS_BOOT (fail-closed).
/// Returns non-zero when is brief command matches the checked condition.
effect(mmap) fn gsd_is_brief_cmd(rx:int, n:int) -> int =
  (n >= 11 &&
   (buf_byte(rx, 0) & 255) == 65 && (buf_byte(rx, 1) & 255) == 84 &&
   (buf_byte(rx, 2) & 255) == 76 && (buf_byte(rx, 3) & 255) == 65 &&
   (buf_byte(rx, 4) & 255) == 83 && (buf_byte(rx, 5) & 255) == 95 &&
   (buf_byte(rx, 6) & 255) == 66 && (buf_byte(rx, 7) & 255) == 82 &&
   (buf_byte(rx, 8) & 255) == 73 && (buf_byte(rx, 9) & 255) == 69 &&
   (buf_byte(rx, 10) & 255) == 70 &&
   (n == 11 || (buf_byte(rx, 11) & 255) == 32 || (buf_byte(rx, 11) & 255) == 10 ||
    (buf_byte(rx, 11) & 255) == 13 || (buf_byte(rx, 11) & 255) == 0)) ? 1 : 0;

/// Returns non-zero when is boot command matches the checked condition.
effect(mmap) fn gsd_is_boot_cmd(rx:int, n:int) -> int =
  (n >= 10 &&
   (buf_byte(rx, 6) & 255) == 66 && (buf_byte(rx, 7) & 255) == 79 &&
   (buf_byte(rx, 8) & 255) == 79 && (buf_byte(rx, 9) & 255) == 84 &&
   (n == 10 || (buf_byte(rx, 10) & 255) == 10 || (buf_byte(rx, 10) & 255) == 13 ||
    (buf_byte(rx, 10) & 255) == 0)) ? 1 : 0;

/// Performs one fold/loop step for brief arglen in the resident daemon.
effect(mmap) fn gsd_brief_arglen_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let c = buf_byte(rx, 12 + i) & 255 in
  (acc == i && c != 10 && c != 13 && c != 0 && c != 32) ? (acc + 1) : acc;

/// Performs one fold/loop step for brief copy in the resident daemon.
effect(mmap) fn gsd_brief_copy_step(acc:int, i:int, mem:int) -> int =
  let dst = mem + buf_u64(mem, 840) in let src = mem + buf_u64(mem, 848) in
  let u = buf_set_byte(dst, i, buf_byte(src, i) & 255) in
  acc + (u & 0);

/// Resident daemon helper implementing brief copy offset.
effect(mmap) fn gsd_brief_copy_off(mem:int, dst_off:int, src_off:int, len:int) -> int =
  len <= 0 ? 0 : (
    let u0 = buf_set_u64(mem, 840, dst_off) in let u1 = buf_set_u64(mem, 848, src_off) in
    let r = iterate(gsd_brief_copy_step, len, 0 + ((u0 + u1) & 0), mem) in
    len + (r & 0)
  );

/// Performs one fold/loop step for brief last newline in the resident daemon.
effect(mmap) fn gsd_brief_last_nl_step(last:int, i:int, buf:int) -> int =
  (buf_byte(buf, i) & 255) == 10 ? (i + 1) : last;

/// Resident daemon helper implementing brief cap newline.
effect(mmap) fn gsd_brief_cap_nl(buf:int, len:int, cap:int) -> int =
  len <= cap ? len : (
    let nl = iterate(gsd_brief_last_nl_step, cap, 0, buf) in
    nl > 0 ? nl : cap
  );

/// Performs one fold/loop step for brief find invariant in the resident daemon.
effect(mmap) fn gsd_brief_find_inv_step(found:int, i:int, mem:int) -> int =
  found != 0 ? found : (
    let bb = mem + 65536 in
    ((buf_byte(bb, i) & 255) == 73 && (buf_byte(bb, i + 1) & 255) == 110 &&
     (buf_byte(bb, i + 2) & 255) == 118 && (buf_byte(bb, i + 3) & 255) == 97 &&
     (buf_byte(bb, i + 4) & 255) == 114 && (buf_byte(bb, i + 5) & 255) == 105 &&
     (buf_byte(bb, i + 6) & 255) == 97 && (buf_byte(bb, i + 7) & 255) == 110 &&
     (buf_byte(bb, i + 8) & 255) == 116 && (buf_byte(bb, i + 9) & 255) == 115 &&
     (buf_byte(bb, i + 10) & 255) == 58 && (buf_byte(bb, i + 11) & 255) == 10) ? (i + 1) : 0
  );

/// Performs one fold/loop step for brief invariant end in the resident daemon.
effect(mmap) fn gsd_brief_inv_end_step(end_off:int, i:int, mem:int) -> int =
  end_off != 0 ? end_off : (
    let bb = mem + 65536 in let s = buf_u64(mem, 856) in let p = s + i in
    ((buf_byte(bb, p) & 255) == 10 && (buf_byte(bb, p + 1) & 255) == 10) ? (p + 1) : 0
  );

/// Formats brief error empty into the output buffer.
effect(mmap) fn gsd_format_brief_err_empty(out:int) -> int =
  let p = 0 in
  let p = gsd_emit_w8(out, p, 8386098841993237061) in
  let p = gsd_emit_w8(out, p, 7016460285475906877) in
  let p = gsd_emit_w8(out, p, 7871581213295667058) in
  let p = gsd_emit_w8(out, p, 8313477161062462313) in
  let p = gsd_emit_w8(out, p, 8245914362068495737) in
  let p = gsd_emit_w8(out, p, 7594793441589552735) in
  let p = gsd_emit_w8(out, p, 6868905652757020024) in
  let p = gsd_emit_w8(out, p, 8303547299146584642) in
  let p = gsd_emit_w8(out, p, 8245914362068495737) in
  let p = gsd_emit_pack8(out, p, 2883355098572383, 7) in
  p;

/// Formats brief error long into the output buffer.
effect(mmap) fn gsd_format_brief_err_long(out:int) -> int =
  let p = 0 in
  let p = gsd_emit_w8(out, p, 8386098841993237061) in
  let p = gsd_emit_w8(out, p, 8029764613731148093) in
  let p = gsd_emit_w8(out, p, 7527520930779589727) in
  let p = gsd_emit_w8(out, p, 7234299854336638329) in
  let p = gsd_emit_w8(out, p, 8746658121271828339) in
  let p = gsd_emit_w8(out, p, 4429406120870897012) in
  let p = gsd_emit_w8(out, p, 7092458523550118773) in
  let p = gsd_emit_w8(out, p, 7594862766706355311) in
  let p = gsd_emit_w8(out, p, 4049353154031019372) in
  let p = gsd_emit_pack8(out, p, 2626, 2) in
  p;

/// Resident daemon helper implementing brief emit header.
effect(mmap) fn gsd_brief_emit_hdr(mem:int, tx:int, p:int, q_start:int, q_len:int) -> int =
  let p = gsd_emit_w8(tx, p, 4427355394864140866) in
  let cp = gsd_brief_copy_off(mem, 4096 + p, 2048 + q_start, q_len) in
  gsd_emit_b(tx, p + cp, 10);

/// Resident daemon helper implementing brief emit invariant.
effect(mmap) fn gsd_brief_emit_inv(mem:int, tx:int, p:int) -> int =
  let bl = buf_u64(mem, 560) in
  let lim = bl > 12 ? (bl - 12) : 0 in
  let f = lim > 0 ? iterate(gsd_brief_find_inv_step, lim, 0, mem) : 0 in
  f <= 0 ? (
  let p = gsd_emit_w8(tx, p, 5638868826076892745) in
  let p = gsd_emit_w8(tx, p, 7946918339454587732) in
  let p = gsd_emit_w8(tx, p, 2338615471172116854) in
  let p = gsd_emit_w8(tx, p, 7595160539888629795) in
  let p = gsd_emit_w8(tx, p, 2334956330984760686) in
  let p = gsd_emit_w8(tx, p, 5701668670420706626) in
  let p = gsd_emit_w8(tx, p, 8386118574366356592) in
  let p = gsd_emit_w8(tx, p, 8241904227240013673) in
  let p = gsd_emit_w8(tx, p, 8463498887131916387) in
  let p = gsd_emit_w8(tx, p, 7018134767324128626) in
  let p = gsd_emit_w8(tx, p, 7021802786688016498) in
  let p = gsd_emit_w8(tx, p, 8243117976458589283) in
  let p = gsd_emit_w8(tx, p, 7431067402658275693) in
  let p = gsd_emit_w8(tx, p, 7594793501585465717) in
  let p = gsd_emit_pack8(tx, p, 43729056626, 5) in
    p
  ) : (
    let s = f - 1 in let max_span = (bl - s) > 896 ? 896 : (bl - s) in
    let u0 = buf_set_u64(mem, 856, s) in
    let e0 = max_span > 2 ? iterate(gsd_brief_inv_end_step, max_span - 2, 0 + (u0 & 0), mem) : 0 in
    let raw_len = e0 > s ? (e0 - s) : max_span in
    let inv_len = raw_len > 896 ? 896 : raw_len in
    let cp = gsd_brief_copy_off(mem, 4096 + p, 65536 + s, inv_len) in
    let p2 = p + cp in
    (p2 > p && (buf_byte(tx, p2 - 1) & 255) == 10) ? p2 : gsd_emit_b(tx, p2, 10)
  );

/// Resident daemon helper implementing brief emit footer.
effect(mmap) fn gsd_brief_emit_footer(tx:int, p:int) -> int =
  let p = gsd_emit_w8(tx, p, 4995691851707011664) in
  let p = gsd_emit_w8(tx, p, 8317145136326785604) in
  let p = gsd_emit_w8(tx, p, 8029462264240367407) in
  let p = gsd_emit_w8(tx, p, 8388349228760051566) in
  let p = gsd_emit_w8(tx, p, 2317717131005751144) in
  let p = gsd_emit_w8(tx, p, 8747515698302186849) in
  let p = gsd_emit_w8(tx, p, 4204469007853901322) in
  let p = gsd_emit_w8(tx, p, 7020113879886948128) in
  let p = gsd_emit_w8(tx, p, 2336070118915907699) in
  let p = gsd_emit_w8(tx, p, 8241416289925473830) in
  let p = gsd_emit_w8(tx, p, 3347421804798505829) in
  let p = gsd_emit_w8(tx, p, 7310236291992808549) in
  let p = gsd_emit_pack8(tx, p, 2942788739294828, 7) in
  p;

/// Builds a compact atlas brief response for a queried symbol or module prefix.
effect(mmap) fn gsd_atlas_brief(mem:int, n:int) -> int =
  let rx = mem + 2048 in let tx = mem + 4096 in
  (n <= 12 || (buf_byte(rx, 11) & 255) != 32) ? gsd_format_brief_err_empty(tx) : (
    let avail = n - 12 in let scan = avail > 140 ? 140 : avail in
    let raw_len = iterate(gsd_brief_arglen_step, scan, 0, mem) in
    raw_len <= 0 ? gsd_format_brief_err_empty(tx) :
    raw_len > 128 ? gsd_format_brief_err_long(tx) : (
      let ql = raw_len in
      let q_len0 = gsd_atlas_query(mem, 12, ql) in
      let q_cap = q_len0 > 0 ? gsd_brief_cap_nl(tx, q_len0, 1200) : 0 in
      let sq = q_cap > 0 ? gsd_brief_copy_off(mem, 4096 + 16384, 4096, q_cap) : 0 in
      let o_len0 = gsd_atlas_outgoing(mem, 12, ql) in
      let o_cap = o_len0 > 0 ? gsd_brief_cap_nl(tx, o_len0, 768) : 0 in
      let so = o_cap > 0 ? gsd_brief_copy_off(mem, 4096 + 18432, 4096, o_cap) : 0 in
      let f_len0 = q_cap == 0 ? gsd_atlas_find(mem, 12, ql) : 0 in
      let f_cap = f_len0 > 0 ? gsd_brief_cap_nl(tx, f_len0, 512) : 0 in
      let sf = f_cap > 0 ? gsd_brief_copy_off(mem, 4096 + 20480, 4096, f_cap) : 0 in
      let p = gsd_brief_emit_hdr(mem, tx, 0 + ((sq + so + sf) & 0), 12, ql) in
      let p = gsd_brief_emit_inv(mem, tx, p) in
      let p = (q_cap > 0 || f_cap > 0) ? (
  let p = gsd_emit_w8(tx, p, 4202779053936361805) in
  let p = gsd_emit_pack8(tx, p, 10, 1) in
        q_cap > 0 ? (p + gsd_brief_copy_off(mem, 4096 + p, 4096 + 16384, q_cap)) :
                    (p + gsd_brief_copy_off(mem, 4096 + p, 4096 + 20480, f_cap))
      ) : (
  let p = gsd_emit_w8(tx, p, 734154119837925709) in
        p
      ) in
      let p = (p > 0 && (buf_byte(tx, p - 1) & 255) == 10) ? p : gsd_emit_b(tx, p, 10) in
      let p = o_cap > 0 ? (
        let p_o = p + gsd_brief_copy_off(mem, 4096 + p, 4096 + 18432, o_cap) in
        (p_o > p && (buf_byte(tx, p_o - 1) & 255) == 10) ? p_o : gsd_emit_b(tx, p_o, 10)
      ) : p in
      let p = p < 3400 ? gsd_brief_emit_footer(tx, p) : p in
      p > 3584 ? 3584 : p
    )
  );

/// Format fail-closed 3-part error when symbol is absent from atlas index.
effect(mmap) fn gsd_format_not_found(out:int) -> int =
  let p = 0 in
  let p = gsd_emit_w8(out, p, 8386098841993237061) in
  let p = gsd_emit_w8(out, p, 8462094785013837373) in
  let p = gsd_emit_w8(out, p, 8303926777523233902) in
  let p = gsd_emit_w8(out, p, 8029460104978001273) in
  let p = gsd_emit_w8(out, p, 7814978315896840052) in
  let p = gsd_emit_w8(out, p, 8231868087983436641) in
  let p = gsd_emit_w8(out, p, 5999160103387819637) in
  let p = gsd_emit_w8(out, p, 8159432102631786079) in
  let p = gsd_emit_pack8(out, p, 11263441790325, 6) in
  p;

/// Queries the loaded atlas snapshot for entries matching the requested byte span.
effect(mmap) fn gsd_atlas_query(mem:int, q_start:int, q_len:int) -> int =
  let tx = mem + 4096 in
  q_len <= 0 ? 0 : (
    let u0 = buf_set_u64(mem, 704, q_start) in let u1 = buf_set_u64(mem, 712, q_len) in let u2 = buf_set_u64(mem, 744, 0) in let u3 = buf_set_u64(mem, 752, 0) in
    let u4 = buf_set_u64(mem, 808, 0) in let u5 = buf_set_u64(mem, 816, 0) in let qh = iterate(gsd_hash_q_step, q_len, 1469598103934665603, mem + ((u0 + u1 + u2 + u3 + u4 + u5) & 0)) in
    let ub = buf_set_u64(mem, 776, qh & 131071) in let ut = buf_set_u64(mem, 784, qh & 65535) in let pd = iterate(gsd_q_ht_probe_step, 128, 0, mem + ((ub + ut) & 0)) in let op_def = buf_u64(mem, 744) + (pd & 0) in
    let ndef = buf_u64(mem, 752) in
    // Reserve header "CALLERS=X total=Y\n" after defs
    let ch_off = op_def in let p_hdr = gsd_emit_w8(tx, ch_off, 4418966116966875459) in
    // Fixed 32-byte header slot? Emit callers after scanning so counts are exact!
    let c_body_start = p_hdr + 28 in let uc = buf_set_u64(mem, 744, c_body_start) in let ch_head = gsd_c_get_u32_le(mem + 71303168, (qh & 32767) * 4) & 4294967295 in let uc2 = buf_set_u64(mem, 776, ch_head) in
    let pc = (buf_u64(mem, 600) > 0 && ch_head != 0) ? iterate(gsd_q_cht_chunk_step, 32, 0, mem + ((uc + uc2) & 0)) : 0 in let op_end = buf_u64(mem, 744) + (pc & 0) in let c_tot = buf_u64(mem, 808) in
    let c_shown = buf_u64(mem, 816) in
    (ndef == 0 && c_tot == 0) ? 0 : (
      let p1 = gsd_emit_u64_dec(mem, tx, p_hdr, c_shown) in let p1 = gsd_emit_pack8(tx, p1, 17289139400438816, 7) in let p1 = gsd_emit_u64_dec(mem, tx, p1, c_tot) in let p1 = gsd_emit_b(tx, p1, 10) in
      // Compact gap between p1 and c_body_start if any callers were emitted
      let clen = op_end - c_body_start in
      clen <= 0 ? p1 : (
        let u_dst = buf_set_u64(mem, 824, p1) in let u_src = buf_set_u64(mem, 832, c_body_start) in let mv = iterate(gsd_q_shift_step, clen, 0, mem + ((u_dst + u_src) & 0)) in
        p1 + clen + (mv & 0)
      )
    )
  );


// --- ATLAS_QUERY <sym> --graph: O(1) RAM def + direct/transitive deps & callers (salt 144240) ---
/// Returns 1 if rx[pos..n) starts with " --graph" followed by delimiter/EOF.
effect(mmap) fn gsd_q_has_graph_flag(rx:int, n:int, pos:int) -> int =
  (pos + 8 <= n &&
   (buf_byte(rx, pos) & 255) == 32 &&
   (buf_byte(rx, pos + 1) & 255) == 45 &&
   (buf_byte(rx, pos + 2) & 255) == 45 &&
   (buf_byte(rx, pos + 3) & 255) == 103 &&
   (buf_byte(rx, pos + 4) & 255) == 114 &&
   (buf_byte(rx, pos + 5) & 255) == 97 &&
   (buf_byte(rx, pos + 6) & 255) == 112 &&
   (buf_byte(rx, pos + 7) & 255) == 104 &&
   (pos + 8 == n || (buf_byte(rx, pos + 8) & 255) == 10 ||
    (buf_byte(rx, pos + 8) & 255) == 13 || (buf_byte(rx, pos + 8) & 255) == 0 ||
    (buf_byte(rx, pos + 8) & 255) == 32)) ? 1 : 0;

/// Zeros one u64 slot of the 256-entry BFS visited table.
effect(mmap) fn gsd_qg_vis_zero_step(acc:int, i:int, vis:int) -> int =
  let u = buf_set_u64(vis, i * 8, 0) in
  acc + (u & 0);

/// Hashes one byte of the current BFS node name using gsd_mix62.
effect(mmap) fn gsd_qg_hash_step(h:int, i:int, mem:int) -> int =
  let st = mem + 75632640 in
  let base = buf_u64(st, 24) in
  let off = buf_u64(st, 32) in
  gsd_mix62(h, buf_byte(base, off + i) & 255);

/// Compares one byte between current BFS node and candidate in callers_buf.
effect(mmap) fn gsd_qg_eq_cb_step(ok:int, i:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let st = mem + 75632640 in let cb = mem + 37748736 in
    let base = buf_u64(st, 24) in let off = buf_u64(st, 32) in
    let coff = buf_u64(st, 72) in
    (buf_byte(base, off + i) & 255) == (buf_byte(cb, coff + i) & 255) ? 1 : 0
  );

/// Compares one byte between two slices inside callers_buf for visited-set dedup.
effect(mmap) fn gsd_qg_eq_vis_step(ok:int, i:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let st = mem + 75632640 in let cb = mem + 37748736 in
    let a = buf_u64(st, 112) in let b = buf_u64(st, 72) in
    (buf_byte(cb, a + i) & 255) == (buf_byte(cb, b + i) & 255) ? 1 : 0
  );

/// Hashes one byte inside callers_buf at st[112] for visited-set insertion.
effect(mmap) fn gsd_qg_hash_cb_step(h:int, i:int, mem:int) -> int =
  let st = mem + 75632640 in let cb = mem + 37748736 in
  let a = buf_u64(st, 112) in
  gsd_mix62(h, buf_byte(cb, a + i) & 255);

/// Probes one slot in the 256-slot open-addressing BFS visited set; returns 1=added, 2=exists, 0=continue.
effect(mmap) fn gsd_qg_vis_probe_step(res:int, k:int, mem:int) -> int =
  res != 0 ? res : (
    let st = mem + 75632640 in let vis = mem + 75637232 in
    let b0 = buf_u64(st, 128) in let slot = ((b0 + k) & 255) * 16 in
    let vo = buf_u64(vis, slot) in let vl = buf_u64(vis, slot + 8) in
    let noff = buf_u64(st, 112) in let nlen = buf_u64(st, 120) in
    vl == 0 ? (
      let u0 = buf_set_u64(vis, slot, noff) in
      let u1 = buf_set_u64(vis, slot + 8, nlen) in
      1 + ((u0 + u1) & 0)
    ) : (
      vl != nlen ? 0 : (
        let u0 = buf_set_u64(st, 72, vo) in
        let eq = iterate(gsd_qg_eq_vis_step, nlen, 1 + (u0 & 0), mem) in
        eq == 1 ? 2 : 0
      )
    )
  );

/// Inserts callers_buf[noff..noff+nlen) into BFS visited set; returns 1 if newly added.
effect(mmap) fn gsd_qg_vis_add(mem:int, noff:int, nlen:int) -> int =
  nlen <= 0 ? 0 : (
    let st = mem + 75632640 in
    let u0 = buf_set_u64(st, 112, noff) in
    let u1 = buf_set_u64(st, 120, nlen) in
    let h = iterate(gsd_qg_hash_cb_step, nlen, 1469598103934665603, mem + ((u0 + u1) & 0)) in
    let u2 = buf_set_u64(st, 128, h & 255) in
    let r = iterate(gsd_qg_vis_probe_step, 256, 0, mem + (u2 & 0)) in
    r == 1 ? 1 : 0
  );

/// Scans for tab byte (9) starting at callers_buf[off] up to max_n; returns offset relative to callers_buf or -1.
effect(mmap) fn gsd_qg_find_tab_step(found:int, i:int, mem:int) -> int =
  found >= 0 ? found : (
    let st = mem + 75632640 in let cb = mem + 37748736 in
    let s = buf_u64(st, 136) in
    (buf_byte(cb, s + i) & 255) == 9 ? (s + i) : found
  );

/// Finds first tab byte in callers_buf[s..s+lim); returns absolute offset or -1.
effect(mmap) fn gsd_qg_find_tab(mem:int, s:int, lim:int) -> int =
  lim <= 0 ? (0 - 1) : (
    let st = mem + 75632640 in
    let u = buf_set_u64(st, 136, s) in
    iterate(gsd_qg_find_tab_step, lim, (0 - 1) + (u & 0), mem)
  );

/// Enqueues a discovered BFS neighbor into Q if not visited and tail < 64.
effect(mmap) fn gsd_qg_enqueue(mem:int, noff:int, nlen:int, loff:int, llen:int) -> int =
  let st = mem + 75632640 in let tail = buf_u64(st, 8) in
  (tail >= 64 || nlen <= 0) ? 0 : (
    gsd_qg_vis_add(mem, noff, nlen) == 0 ? 0 : (
      let q = mem + 75633136 in let qo = q + (tail * 32) in
      let lpk = (loff & 4294967295) | ((llen & 4294967295) << 32) in
      let u0 = buf_set_u64(qo, 0, noff) in
      let u1 = buf_set_u64(qo, 8, nlen) in
      let u2 = buf_set_u64(qo, 16, buf_u64(st, 48)) in
      let u3 = buf_set_u64(qo, 24, lpk) in
      let u4 = buf_set_u64(st, 8, tail + 1) in
      (u0 + u1 + u2 + u3 + u4) & 0
    )
  );

/// Probes one OHT slot for forward dependency edges (caller == current BFS node).
effect(mmap) fn gsd_qg_oht_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let st = mem + 75632640 in
    buf_u64(st, 8) >= 64 ? 1 : (
      let oht = mem + 73400320 in let b0 = buf_u64(st, 56) in let qtag = buf_u64(st, 64) in
      let slot = ((b0 + k) & 262143) * 8 in let v = buf_u64(oht, slot) in
      v == 0 ? 1 : (
        let tag = (v >> 34) & 65535 in
        tag != qtag ? 0 : (
          let ls = v & 16777215 in let llen = (v >> 24) & 1023 in
          let nlen = buf_u64(st, 40) in let cb = mem + 37748736 in
          let end = ls + llen - 1 in
          let end2 = (end > ls && (buf_byte(cb, end - 1) & 255) == 13) ? (end - 1) : end in
          let mstart = end2 - nlen in
          (mstart <= ls + 1 || (buf_byte(cb, mstart - 1) & 255) != 9) ? 0 : (
            let u0 = buf_set_u64(st, 72, mstart) in
            let ok = iterate(gsd_qg_eq_cb_step, nlen, 1 + (u0 & 0), mem) in
            ok == 0 ? 0 : (
              let t1 = gsd_qg_find_tab(mem, ls, mstart - ls) in
              t1 <= ls ? 0 : gsd_qg_enqueue(mem, ls, t1 - ls, 0, 0)
            )
          )
        )
      )
    )
  );

/// Walks one CHT node for reverse caller edges (callee == current BFS node).
effect(mmap) fn gsd_qg_cht_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let st = mem + 75632640 in
    let idx = buf_u64(st, 56) in
    (idx == 0 || idx > 163840 || buf_u64(st, 8) >= 64) ? 1 : (
      let cht = mem + 71303168 in let ei = idx - 1 in
      let v = buf_u64(cht, 131072 + (ei * 8)) in
      let nxt = gsd_c_get_u32_le(cht, 1441792 + (ei * 4)) & 4294967295 in
      let un = buf_set_u64(st, 56, nxt) in
      let qtag = buf_u64(st, 64) in
      let tag = (v >> 34) & 65535 in
      tag != qtag ? (un & 0) : (
        let ls = v & 16777215 in let llen = (v >> 24) & 1023 in
        let nlen = buf_u64(st, 40) in let cb = mem + 37748736 in
        (llen <= nlen + 2 || (buf_byte(cb, ls + nlen) & 255) != 9) ? (un & 0) : (
          let u0 = buf_set_u64(st, 72, ls) in
          let ok = iterate(gsd_qg_eq_cb_step, nlen, 1 + (u0 & 0), mem) in
          ok == 0 ? (un & 0) : (
            let end = ls + llen - 1 in
            let end2 = (end > ls && (buf_byte(cb, end - 1) & 255) == 13) ? (end - 1) : end in
            let t1 = ls + nlen in
            let t2 = gsd_qg_find_tab(mem, t1 + 1, end2 - (t1 + 1)) in
            t2 <= t1 ? (un & 0) : (
              let en = gsd_qg_enqueue(mem, t2 + 1, end2 - (t2 + 1), t1 + 1, t2 - (t1 + 1)) in
              (un + en) & 0
            )
          )
        )
      )
    )
  );

/// Outer chunk loop walking up to 32*512 CHT nodes for reverse BFS expansion.
effect(mmap) fn gsd_qg_cht_chunk_step(done:int, c:int, mem:int) -> int =
  done == 1 ? 1 : (
    let st = mem + 75632640 in let idx = buf_u64(st, 56) in
    (idx == 0 || idx > 163840 || buf_u64(st, 8) >= 64) ? 1 : (iterate(gsd_qg_cht_step, 512, 0, mem) & 0)
  );

/// Pops one BFS queue node and expands its forward (OHT) or reverse (CHT) edges.
effect(mmap) fn gsd_qg_node_step(acc:int, i:int, mem:int) -> int =
  let st = mem + 75632640 in
  let head = buf_u64(st, 0) in let tail = buf_u64(st, 8) in
  (head >= tail || tail >= 64) ? acc : (
    let q = mem + 75633136 in let qo = q + (head * 32) in
    let depth = buf_u64(qo, 16) in
    let u_h = buf_set_u64(st, 0, head + 1) in
    depth >= 4 ? (acc + (u_h & 0)) : (
      let base = head == 0 ? (mem + 2048) : (mem + 37748736) in
      let noff = buf_u64(qo, 0) in let nlen = buf_u64(qo, 8) in
      let u0 = buf_set_u64(st, 24, base) in
      let u1 = buf_set_u64(st, 32, noff) in
      let u2 = buf_set_u64(st, 40, nlen) in
      let u3 = buf_set_u64(st, 48, depth + 1) in
      let h = iterate(gsd_qg_hash_step, nlen, 1469598103934665603, mem + ((u_h + u0 + u1 + u2 + u3) & 0)) in
      let dir = buf_u64(st, 16) in
      dir == 1 ? (
        let ub = buf_set_u64(st, 56, h & 262143) in
        let ut = buf_set_u64(st, 64, h & 65535) in
        let r = iterate(gsd_qg_oht_step, 512, 0, mem + ((ub + ut) & 0)) in
        acc + (r & 0)
      ) : (
        let ch = gsd_c_get_u32_le(mem + 71303168, (h & 32767) * 4) & 4294967295 in
        let ub = buf_set_u64(st, 56, ch) in
        let ut = buf_set_u64(st, 64, h & 65535) in
        let r = ch != 0 ? iterate(gsd_qg_cht_chunk_step, 32, 0, mem + ((ub + ut) & 0)) : 0 in
        acc + (r & 0)
      )
    )
  );

/// Runs bounded RAM BFS (max_depth=4, max_nodes=64) in dir (0=callers, 1=deps); returns count excluding root.
effect(mmap) fn gsd_qg_run_bfs(mem:int, dir:int, q_start:int, q_len:int) -> int =
  let st = mem + 75632640 in let q = mem + 75633136 in let vis = mem + 75637232 in
  let uz = iterate(gsd_qg_vis_zero_step, 512, 0, vis) in
  let u0 = buf_set_u64(q, 0, q_start) in
  let u1 = buf_set_u64(q, 8, q_len) in
  let u2 = buf_set_u64(q, 16, 0) in
  let u3 = buf_set_u64(q, 24, 0) in
  let u4 = buf_set_u64(st, 0, 0) in
  let u5 = buf_set_u64(st, 8, 1) in
  let u6 = buf_set_u64(st, 16, dir) in
  let r = buf_u64(mem, 600) > 0 ?
    iterate(gsd_qg_node_step, 64, 0, mem + ((uz + u0 + u1 + u2 + u3 + u4 + u5 + u6) & 0)) : 0 in
  (buf_u64(st, 8) - 1) + (r & 0);

/// Copies one byte from callers_buf[st[112]+j] into tx_buf[op], capped at 15800 bytes.
effect(mmap) fn gsd_qg_copy_cb_step(op:int, j:int, mem:int) -> int =
  let st = mem + 75632640 in let cb = mem + 37748736 in let tx = mem + 4096 in
  let s = buf_u64(st, 112) in
  op >= 15800 ? op : gsd_emit_b(tx, op, buf_byte(cb, s + j) & 255);

/// Counts direct (d==1) and transitive (d>=2) BFS nodes in queue index i.
effect(mmap) fn gsd_qg_cnt_step(pack:int, i:int, mem:int) -> int =
  let q = mem + 75633136 in let d = buf_u64(q + ((i + 1) * 32), 16) in
  let nd = pack & 4294967295 in let nt = pack >> 32 in
  d == 1 ? (((nd + 1) & 4294967295) | (nt << 32)) :
           (nd | (((nt + 1) & 4294967295) << 32));

/// Emits one BFS node row for mode (1=direct, 2=transitive) in dir (0=callers, 1=deps).
effect(mmap) fn gsd_qg_emit_row_step(op:int, i:int, mem:int) -> int =
  let st = mem + 75632640 in let q = mem + 75633136 in let tx = mem + 4096 in
  let qo = q + ((i + 1) * 32) in let d = buf_u64(qo, 16) in
  let mode = buf_u64(st, 104) in let shown = buf_u64(st, 96) in
  let dir = buf_u64(st, 16) in
  let ok = ((mode == 1 && d == 1 && shown < 24) || (mode == 2 && d >= 2 && shown < 32)) ? 1 : 0 in
  (ok == 0 || op >= 15600) ? op : (
    let noff = buf_u64(qo, 0) in let nlen = buf_u64(qo, 8) in
    let lpk = buf_u64(qo, 24) in
    let loff = lpk & 4294967295 in let llen = lpk >> 32 in
    let u_s = buf_set_u64(st, 96, shown + 1) in
    dir == 1 ? (
      let ul = buf_set_u64(st, 112, noff) in
      let p1 = iterate(gsd_qg_copy_cb_step, nlen, op + ((u_s + ul) & 0), mem) in
      let p2 = mode == 2 ? gsd_emit_u64_dec(mem, tx, gsd_emit_b(tx, p1, 9), d) : p1 in
      gsd_emit_b(tx, p2, 10)
    ) : (
      let ul1 = buf_set_u64(st, 112, loff) in
      let p1 = iterate(gsd_qg_copy_cb_step, llen, op + ((u_s + ul1) & 0), mem) in
      let p2 = gsd_emit_b(tx, p1, 9) in
      let ul2 = buf_set_u64(st, 112, noff) in
      let p3 = iterate(gsd_qg_copy_cb_step, nlen, p2 + (ul2 & 0), mem) in
      let p4 = mode == 2 ? gsd_emit_u64_dec(mem, tx, gsd_emit_b(tx, p3, 9), d) : p3 in
      gsd_emit_b(tx, p4, 10)
    )
  );

/// Emits direct and transitive sections for the current BFS queue into tx_buf[pos..].
effect(mmap) fn gsd_qg_emit_bfs(mem:int, tx:int, pos:int, q_cnt:int, dir:int) -> int =
  let st = mem + 75632640 in
  let cpk = q_cnt > 0 ? iterate(gsd_qg_cnt_step, q_cnt, 0, mem) : 0 in
  let nd = cpk & 4294967295 in let nt = cpk >> 32 in
  let p = pos in
  let p = dir == 1 ? (let p = gsd_emit_w8(tx, p, 5929345560620320068) in let p = gsd_emit_pack8(tx, p, 1028932421, 4) in p) : (let p = gsd_emit_w8(tx, p, 6868924314256425283) in let p = gsd_emit_pack8(tx, p, 17262621481912644, 7) in p) in
  let p = gsd_emit_u64_dec(mem, tx, p, nd) in
  let p = gsd_emit_b(tx, p, 10) in
  let u1 = buf_set_u64(st, 104, 1) in let u2 = buf_set_u64(st, 96, 0) in
  let p = q_cnt > 0 ? iterate(gsd_qg_emit_row_step, q_cnt, p + ((u1 + u2) & 0), mem) : p in
  let p = dir == 1 ? (let p = gsd_emit_w8(tx, p, 4706917328951985476) in let p = gsd_emit_pack8(tx, p, 4019022, 3) in p) : (let p = gsd_emit_w8(tx, p, 6868924314256425283) in let p = gsd_emit_pack8(tx, p, 67428004483668, 6) in p) in
  let p = gsd_emit_u64_dec(mem, tx, p, nt) in
  let p = gsd_emit_b(tx, p, 10) in
  let u3 = buf_set_u64(st, 104, 2) in let u4 = buf_set_u64(st, 96, 0) in
  let p = q_cnt > 0 ? iterate(gsd_qg_emit_row_step, q_cnt, p + ((u3 + u4) & 0), mem) : p in
  p;

/// Serves ATLAS_QUERY <sym> --graph from RAM: DEF + GRAPH + DEPS_DIRECT/TRANS + CALLERS_DIRECT/TRANS.
effect(mmap) fn gsd_atlas_query_graph(mem:int, q_start:int, q_len:int) -> int =
  let tx = mem + 4096 in
  q_len <= 0 ? 0 : (
    let u0 = buf_set_u64(mem, 704, q_start) in let u1 = buf_set_u64(mem, 712, q_len) in
    let u2 = buf_set_u64(mem, 744, 0) in let u3 = buf_set_u64(mem, 752, 0) in
    let qh = iterate(gsd_hash_q_step, q_len, 1469598103934665603, mem + ((u0 + u1 + u2 + u3) & 0)) in
    let ub = buf_set_u64(mem, 776, qh & 131071) in let ut = buf_set_u64(mem, 784, qh & 65535) in
    let pd = iterate(gsd_q_ht_probe_step, 128, 0, mem + ((ub + ut) & 0)) in
    let op_def = buf_u64(mem, 744) + (pd & 0) in
    let ndef = buf_u64(mem, 752) in
    ndef == 0 ? 0 : (
      let p = op_def in
      let p = gsd_emit_pack8(tx, p, 67380793397831, 6) in
      let p = gsd_emit_u64_dec(mem, tx, p, buf_u64(mem, 608)) in
      let p = gsd_emit_b(tx, p, 10) in
      let ndep = gsd_qg_run_bfs(mem, 1, q_start, q_len) in
      let p = gsd_qg_emit_bfs(mem, tx, p, ndep, 1) in
      let ncal = gsd_qg_run_bfs(mem, 0, q_start, q_len) in
      gsd_qg_emit_bfs(mem, tx, p, ncal, 0)
    )
  );

/// Performs one fold/loop step for query shift in the resident daemon.
effect(mmap) fn gsd_q_shift_step(acc:int, i:int, mem:int) -> int =
  let tx = mem + 4096 in let dst = buf_u64(mem, 824) in let src = buf_u64(mem, 832) in let u = buf_set_byte(tx, dst + i, buf_byte(tx, src + i) & 255) in
  acc + (u & 0);


// --- ATLAS_HOVER <sym> (O(1) RAM def+sig+effect+doc lookup) ---
/// Formats hover metadata for a symbol matching the queried byte span in the atlas.
effect(mmap) fn gsd_atlas_hover(mem:int, q_start:int, q_len:int) -> int =
  q_len <= 0 ? 0 : (
    let u0 = buf_set_u64(mem, 704, q_start) in let u1 = buf_set_u64(mem, 712, q_len) in let u2 = buf_set_u64(mem, 744, 0) in let u3 = buf_set_u64(mem, 752, 0) in
    let qh = iterate(gsd_hash_q_step, q_len, 1469598103934665603, mem + ((u0 + u1 + u2 + u3) & 0)) in let ub = buf_set_u64(mem, 776, qh & 131071) in let ut = buf_set_u64(mem, 784, qh & 65535) in
    let pd = iterate(gsd_q_ht_probe_step, 128, 0, mem + ((ub + ut) & 0)) in
    buf_u64(mem, 752) > 0 ? (buf_u64(mem, 744) + (pd & 0)) : (pd & 0)
  );

// --- ATLAS_OUTGOING <sym> (O(1) oht hash lookup on callers_buf, <0.3 ms) ---
/// Performs one fold/loop step for outgoing match in the resident daemon.
effect(mmap) fn gsd_out_match_step(ok:int, j:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let rx = mem + 2048 in let cb = mem + 37748736 in let qs = buf_u64(mem, 704) in let start = buf_u64(mem, 760) in
    (buf_byte(rx, qs + j) & 255) == (buf_byte(cb, start + j) & 255) ? 1 : 0
  );

/// Performs one fold/loop step for outgoing copy in the resident daemon.
effect(mmap) fn gsd_out_copy_step(op:int, j:int, mem:int) -> int =
  let cb = mem + 37748736 in let tx = mem + 4096 in let ls = buf_u64(mem, 768) in
  op >= 1540 ? op : gsd_emit_b(tx, op, buf_byte(cb, ls + j) & 255);

/// Performs one fold/loop step for outgoing open-addressing hash table probe in the resident daemon.
effect(mmap) fn gsd_out_oht_probe_step(done:int, k:int, mem:int) -> int =
  done == 1 ? 1 : (
    let oht = mem + 73400320 in let b0 = buf_u64(mem, 776) in let qtag = buf_u64(mem, 784) in let slot = ((b0 + k) & 262143) * 8 in let v = buf_u64(oht, slot) in
    v == 0 ? 1 : (
      let tag = (v >> 34) & 65535 in
      tag != qtag ? 0 : (
        let ls = v & 16777215 in let llen = (v >> 24) & 1023 in let qlen = buf_u64(mem, 712) in let cb = mem + 37748736 in
        let end = ls + llen - 1 in let end2 = (end > ls && (buf_byte(cb, end - 1) & 255) == 13) ? (end - 1) : end in let mstart = end2 - qlen in
        (mstart <= ls + 1 || (buf_byte(cb, mstart - 1) & 255) != 9) ? 0 : (
          let u0 = buf_set_u64(mem, 760, mstart) in let ok = iterate(gsd_out_match_step, qlen, 1 + (u0 & 0), mem) in
          ok == 0 ? 0 : (
            let tot = buf_u64(mem, 808) + 1 in let ut = buf_set_u64(mem, 808, tot) in let op = buf_u64(mem, 744) in let body_len = end2 - ls in
            (op + 5 + body_len > 1540) ? (ut & 0) : (
              let tx = mem + 4096 in let ul = buf_set_u64(mem, 768, ls) in let p0 = gsd_emit_pack8(tx, op + (ul & 0), 542397775, 4) in let p1 = iterate(gsd_out_copy_step, body_len, p0, mem) in
              let p2 = gsd_emit_b(tx, p1, 10) in let u2 = buf_set_u64(mem, 744, p2) in let u3 = buf_set_u64(mem, 816, buf_u64(mem, 816) + 1) in
              (ut + u2 + u3) & 0
            )
          )
        )
      )
    )
  );

/// Lists outgoing dependency edges for a symbol from the loaded atlas open-addressing table.
effect(mmap) fn gsd_atlas_outgoing(mem:int, q_start:int, q_len:int) -> int =
  let tx = mem + 4096 in
  q_len <= 0 ? 0 : (
    let u0 = buf_set_u64(mem, 704, q_start) in let u1 = buf_set_u64(mem, 712, q_len) in let u2 = buf_set_u64(mem, 744, 0) in let u3 = buf_set_u64(mem, 808, 0) in let u4 = buf_set_u64(mem, 816, 0) in
    let qh = iterate(gsd_hash_q_step, q_len, 1469598103934665603, mem + ((u0 + u1 + u2 + u3 + u4) & 0)) in let ub = buf_set_u64(mem, 776, qh & 262143) in let ut = buf_set_u64(mem, 784, qh & 65535) in
    let po = buf_u64(mem, 600) > 0 ? iterate(gsd_out_oht_probe_step, 128, 0, mem + ((ub + ut) & 0)) : 0 in let op = buf_u64(mem, 744) + (po & 0) in let tot = buf_u64(mem, 808) in
    let shown = buf_u64(mem, 816) in let p = gsd_emit_w8(tx, op, 4707474734304220495) in let p = gsd_emit_pack8(tx, p, 15692, 2) in let p = gsd_emit_u64_dec(mem, tx, p, tot) in
    let p = gsd_emit_pack8(tx, p, 17256110478611232, 7) in let p = gsd_emit_u64_dec(mem, tx, p, shown) in
    gsd_emit_b(tx, p, 10)
  );

/// Performs one fold/loop step for trim 15-byte query length in the resident daemon.
effect(mmap) fn gsd_trim_qlen15_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let c = buf_byte(rx, 15 + i) & 255 in
  (acc == i && c != 10 && c != 13 && c != 0 && c != 32) ? (acc + 1) : acc;

/// Performs one fold/loop step for trim query length in the resident daemon.
effect(mmap) fn gsd_trim_qlen_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in let c = buf_byte(rx, 11 + i) & 255 in
  (acc == i && c != 10 && c != 13 && c != 0 && c != 32) ? (acc + 1) : acc;

/// Performs one fold/loop step for buffer check newline in the resident daemon.
effect(mmap) fn gsd_buf_has_nl_step(found:int, i:int, ptr:int) -> int = found != 0 ? found : (((buf_byte(ptr, i) & 255) == 10) ? 1 : 0);

/// Performs one fold/loop step for read frame in the resident daemon.
effect(mmap, read) fn gsd_read_frame_step(pos:int, i:int, mem:int) -> int =
  let done = buf_u64(mem, 1808) in
  (done != 0 || pos >= 512) ? pos : (
    let cfd = buf_u64(mem, 1800) in let rx = mem + 2048 in let nr = sys_read(cfd, rx + pos, 512 - pos) in
    nr <= 0 ? (
      let ud = buf_set_u64(mem, 1808, nr == 0 ? 2 : 3) in
      (nr == 0 && pos > 0) ? (pos + ((ud + (i & 0)) & 0)) : (0 + ((ud + (i & 0)) & 0))
    ) : (
      let has_nl = iterate(gsd_buf_has_nl_step, nr, 0, rx + pos) in let np = pos + nr in let ud = (has_nl != 0 || np >= 512) ? buf_set_u64(mem, 1808, 1) : 0 in
      np + ((ud + (i & 0)) & 0)
    )
  );

/// Reads a newline-delimited request frame from a client socket into the daemon buffer.
effect(mmap, read) fn gsd_read_frame(mem:int, cfd:int) -> int =
  let u0 = buf_set_u64(mem, 1800, cfd) in let u1 = buf_set_u64(mem, 1808, 0) in
  iterate(gsd_read_frame_step, 512, 0, mem + ((u0 + u1) & 0));

/// Formats the loaded atlas snapshot version into the output buffer.
effect(mmap) fn gsd_format_atlas_ver(mem:int, out:int) -> int =
  // "VER <u31_dec>\n" from active double-buffered generation slot
  let sb = gsd_meta_read_base(mem) in let ver31 = buf_u64(sb, 0) > 0 ? buf_u64(sb, 8) : gsd_ver31(buf_u64(mem, 1728), buf_u64(mem, 1752)) in
  let p = gsd_emit_pack8(out, 0, 542262614, 4) in let p = gsd_emit_u64_dec(mem, out, p, ver31) in
  gsd_emit_b(out, p, 10);

/// Performs one fold/loop step for write all in the resident daemon.
effect(mmap, write) fn gsd_write_all_step(acc:int, i:int, wctx:int) -> int =
  let err = buf_u64(wctx, 32) in
  let off = buf_u64(wctx, 24) in
  let total = buf_u64(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = buf_u64(wctx, 0) in
    let buf = buf_u64(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    nw > 0 ? (let u = buf_set_u64(wctx, 24, off + nw) in acc + nw + (u & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let u = buf_set_u64(wctx, 32, 1) in acc + (u & 0))
  );

/// Writes an entire response buffer to a file descriptor, retrying on short writes.
effect(mmap, write) fn gsd_write_all(wctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let _i = buf_set_u64(wctx, 0, fd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, total) + buf_set_u64(wctx, 24, 0) + buf_set_u64(wctx, 32, 0) in
    let _n = iterate(gsd_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = buf_u64(wctx, 32) in
    let off = buf_u64(wctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Format fail-closed 3-part error when atlas buffer is not loaded.
effect(mmap) fn gsd_format_atlas_empty_err(out:int) -> int =
  let p = 0 in
  let p = gsd_emit_w8(out, p, 8386098841993237061) in
  let p = gsd_emit_w8(out, p, 8457605487493669181) in
  let p = gsd_emit_w8(out, p, 7089066488320385390) in
  let p = gsd_emit_w8(out, p, 7078947678878459244) in
  let p = gsd_emit_w8(out, p, 7882811667714041461) in
  let p = gsd_emit_w8(out, p, 4429406120871294064) in
  let p = gsd_emit_w8(out, p, 4705228349389043058) in
  let p = gsd_emit_w8(out, p, 4918299457064427347) in
  let p = gsd_emit_pack8(out, p, 10, 1) in
  p;
/// Exact delimiter check for ATLAS_ROADMAP command.
effect(mmap) fn gsd_is_roadmap_cmd(rx:int, n:int) -> int =
  (n >= 13 && buf_u64(rx, 0) == 5715735688269026369 && (buf_byte(rx, 8) & 255) == 65 && (buf_byte(rx, 9) & 255) == 68 && (buf_byte(rx, 10) & 255) == 77 && (buf_byte(rx, 11) & 255) == 65 && (buf_byte(rx, 12) & 255) == 80 && (n == 13 || (buf_byte(rx, 13) & 255) == 10 || (buf_byte(rx, 13) & 255) == 13 || (buf_byte(rx, 13) & 255) == 0)) ? 1 : 0;

/// Exact delimiter check for ATLAS_DEBT command.
effect(mmap) fn gsd_is_debt_cmd(rx:int, n:int) -> int =
  (n >= 10 && buf_u64(rx, 0) == 4991219098215797825 && (buf_byte(rx, 8) & 255) == 66 && (buf_byte(rx, 9) & 255) == 84 && (n == 10 || (buf_byte(rx, 10) & 255) == 10 || (buf_byte(rx, 10) & 255) == 13 || (buf_byte(rx, 10) & 255) == 0)) ? 1 : 0;

/// Exact delimiter check for ATLAS_VERSION command.
effect(mmap) fn gsd_is_ver_cmd(rx:int, n:int) -> int =
  (n >= 13 && buf_u64(rx, 0) == 4996285647796589633 && (buf_byte(rx, 8) & 255) == 82 && (buf_byte(rx, 9) & 255) == 83 && (buf_byte(rx, 10) & 255) == 73 && (buf_byte(rx, 11) & 255) == 79 && (buf_byte(rx, 12) & 255) == 78 && (n == 13 || (buf_byte(rx, 13) & 255) == 10 || (buf_byte(rx, 13) & 255) == 13 || (buf_byte(rx, 13) & 255) == 0)) ? 1 : 0;

/// Exact delimiter check for ATLAS_RELOAD command.
effect(mmap) fn gsd_is_reload_cmd(rx:int, n:int) -> int =
  (n >= 12 && buf_u64(rx, 0) == 4995159747889747009 && (buf_byte(rx, 8) & 255) == 76 && (buf_byte(rx, 9) & 255) == 79 && (buf_byte(rx, 10) & 255) == 65 && (buf_byte(rx, 11) & 255) == 68 && (n == 12 || (buf_byte(rx, 12) & 255) == 10 || (buf_byte(rx, 12) & 255) == 13 || (buf_byte(rx, 12) & 255) == 0)) ? 1 : 0;

/// Exact delimiter check for ATLAS_STATS RESET command.
effect(mmap) fn gsd_is_stats_reset_cmd(rx:int, n:int) -> int =
  (n >= 17 && buf_u64(rx, 0) == 6076305133435376705 && buf_u64(rx, 8) == 4995412630715978817 && (buf_byte(rx, 16) & 255) == 84 && (n == 17 || (buf_byte(rx, 17) & 255) == 10 || (buf_byte(rx, 17) & 255) == 13 || (buf_byte(rx, 17) & 255) == 0)) ? 1 : 0;

/// Exact delimiter check for ATLAS_STATS command.
effect(mmap) fn gsd_is_stats_cmd(rx:int, n:int) -> int =
  (n >= 11 && buf_u64(rx, 0) == 6076305133435376705 && (buf_byte(rx, 8) & 255) == 65 && (buf_byte(rx, 9) & 255) == 84 && (buf_byte(rx, 10) & 255) == 83 && (n == 11 || (buf_byte(rx, 11) & 255) == 10 || (buf_byte(rx, 11) & 255) == 13 || (buf_byte(rx, 11) & 255) == 0)) ? 1 : 0;

/// Exact delimiter check for ATLAS_COMPACT command.
effect(mmap) fn gsd_is_compact_cmd(rx:int, n:int) -> int =
  (n >= 13 && buf_u64(rx, 0) == 5711513563618366529 && (buf_byte(rx, 8) & 255) == 77 && (buf_byte(rx, 9) & 255) == 80 && (buf_byte(rx, 10) & 255) == 65 && (buf_byte(rx, 11) & 255) == 67 && (buf_byte(rx, 12) & 255) == 84 && (n == 13 || (buf_byte(rx, 13) & 255) == 10 || (buf_byte(rx, 13) & 255) == 13 || (buf_byte(rx, 13) & 255) == 0)) ? 1 : 0;

/// Exact delimiter check for ATLAS_SWARM_READY command.
effect(mmap) fn gsd_is_swarm_ready_cmd(rx:int, n:int) -> int =
  (n >= 17 && buf_u64(rx, 0) == 6292477915549160513 && buf_u64(rx, 8) == 4918288488153829953 && (buf_byte(rx, 16) & 255) == 89 && (n == 17 || (buf_byte(rx, 17) & 255) == 10 || (buf_byte(rx, 17) & 255) == 13 || (buf_byte(rx, 17) & 255) == 0)) ? 1 : 0;

/// Exact prefix+space check for ATLAS_PATCH command.
effect(mmap) fn gsd_is_patch_cmd(rx:int, n:int) -> int =
  (n >= 13 && buf_u64(rx, 0) == 4706366421784613953 && (buf_byte(rx, 8) & 255) == 84 && (buf_byte(rx, 9) & 255) == 67 && (buf_byte(rx, 10) & 255) == 72 && (buf_byte(rx, 11) & 255) == 32) ? 1 : 0;

/// Exact prefix+space check for ATLAS_QUERY command.
effect(mmap) fn gsd_is_query_cmd(rx:int, n:int) -> int =
  (n >= 13 && buf_u64(rx, 0) == 6147799777519883329 && (buf_byte(rx, 8) & 255) == 69 && (buf_byte(rx, 9) & 255) == 82 && (buf_byte(rx, 10) & 255) == 89 && (buf_byte(rx, 11) & 255) == 32) ? 1 : 0;

/// Exact prefix+space check for ATLAS_HOVER command.
effect(mmap) fn gsd_is_hover_cmd(rx:int, n:int) -> int =
  (n >= 13 && buf_u64(rx, 0) == 5712920938501919809 && (buf_byte(rx, 8) & 255) == 86 && (buf_byte(rx, 9) & 255) == 69 && (buf_byte(rx, 10) & 255) == 82 && (buf_byte(rx, 11) & 255) == 32) ? 1 : 0;

/// Exact prefix+space check for ATLAS_OUTGOING command.
effect(mmap) fn gsd_is_outgoing_cmd(rx:int, n:int) -> int =
  (n >= 16 && buf_u64(rx, 0) == 6147236827566462017 && (buf_byte(rx, 8) & 255) == 84 && (buf_byte(rx, 9) & 255) == 71 && (buf_byte(rx, 10) & 255) == 79 && (buf_byte(rx, 11) & 255) == 73 && (buf_byte(rx, 12) & 255) == 78 && (buf_byte(rx, 13) & 255) == 71 && (buf_byte(rx, 14) & 255) == 32) ? 1 : 0;

/// Exact prefix+space check for ATLAS_FIND command.
effect(mmap) fn gsd_is_find_cmd(rx:int, n:int) -> int =
  (n >= 12 && buf_u64(rx, 0) == 5280012424320930881 && (buf_byte(rx, 8) & 255) == 78 && (buf_byte(rx, 9) & 255) == 68 && (buf_byte(rx, 10) & 255) == 32) ? 1 : 0;


/// Count tab characters in a single line range [s, s+llen) of roadmap_buf.
effect(mmap) fn gsd_sr_tab_step(acc:int, i:int, mem:int) -> int =
  let rb = mem + 131072 in let s = buf_u64(mem, 896) in
  (buf_byte(rb, s + i) & 255) == 9 ? (acc + 1) : acc;

/// Find end offset (length including LF) starting from s in roadmap_buf.
effect(mmap) fn gsd_sr_eol_step(found:int, i:int, mem:int) -> int =
  found != 0 ? found : (
    let rb = mem + 131072 in let p = buf_u64(mem, 896) + i in
    (buf_byte(rb, p) & 255) == 10 ? (i + 1) : 0
  );

/// Return start offset (relative to line start s) of column target (0-based), packed with seen tab count.
effect(mmap) fn gsd_sr_col_start_step(state:int, i:int, mem:int) -> int =
  let rb = mem + 131072 in let s = buf_u64(mem, 896) in let target = buf_u64(mem, 904) in
  let seen = state >> 32 in let res = state & 4294967295 in
  res != 0 ? state : (
    seen == target ? ((seen << 32) | (i + 1)) : (
      (buf_byte(rb, s + i) & 255) == 9 ? (((seen + 1) << 32) | 0) : state
    )
  );

/// Measure column length up to next TAB, CR, LF, or NUL in roadmap_buf.
effect(mmap) fn gsd_sr_col_len_step(acc:int, i:int, mem:int) -> int =
  let rb = mem + 131072 in let cs = buf_u64(mem, 912) in
  let c = buf_byte(rb, cs + i) & 255 in
  (acc == i && c != 9 && c != 10 && c != 13 && c != 0) ? (acc + 1) : acc;

/// Return 1 if slice [cs, cs+cl) in roadmap_buf equals exact "OPEN".
effect(mmap) fn gsd_sr_is_open_at(rb:int, cs:int, cl:int) -> int =
  (cl == 4 && (buf_byte(rb, cs) & 255) == 79 && (buf_byte(rb, cs + 1) & 255) == 80 &&
   (buf_byte(rb, cs + 2) & 255) == 69 && (buf_byte(rb, cs + 3) & 255) == 78) ? 1 : 0;

/// Return 1 if roadmap status [cs, cs+cl) is OPEN or IN_PROGRESS (blocking dependency).
effect(mmap) fn gsd_sr_is_blocking_status(rb:int, cs:int, cl:int) -> int =
  (gsd_sr_is_open_at(rb, cs, cl) == 1 ||
   (cl == 11 && (buf_byte(rb, cs) & 255) == 73 && (buf_byte(rb, cs + 1) & 255) == 78 &&
    (buf_byte(rb, cs + 2) & 255) == 95 && (buf_byte(rb, cs + 3) & 255) == 80)) ? 1 : 0;

/// Compare two byte slices in roadmap_buf for exact equality.
effect(mmap) fn gsd_sr_eq_step(ok:int, i:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let rb = mem + 131072 in
    let a = buf_u64(mem, 920) in let b = buf_u64(mem, 928) in
    (buf_byte(rb, a + i) & 255) == (buf_byte(rb, b + i) & 255) ? 1 : 0
  );

/// Return 1 if slice [cs, cs+cl) is empty or single "-".
effect(mmap) fn gsd_sr_is_empty_or_dash(rb:int, cs:int, cl:int) -> int =
  (cl == 0 || (cl == 1 && (buf_byte(rb, cs) & 255) == 45)) ? 1 : 0;

/// Resolve column col_idx in line [s, s+llen); stores start offset in mem[912] and returns len (-1 if absent).
effect(mmap) fn gsd_sr_get_col(mem:int, s:int, llen:int, col_idx:int) -> int =
  let u0 = buf_set_u64(mem, 896, s) + buf_set_u64(mem, 904, col_idx) in
  let st = iterate(gsd_sr_col_start_step, llen, 0 + (u0 & 0), mem) in
  let res = st & 4294967295 in
  res == 0 ? (0 - 1) : (
    let cs = s + res - 1 in let rem = llen - (res - 1) in
    let u1 = buf_set_u64(mem, 912, cs) in
    rem <= 0 ? (0 + (u1 & 0)) : iterate(gsd_sr_col_len_step, rem, 0 + (u1 & 0), mem)
  );

/// Scan roadmap_buf to check whether dependency id in mem[920]/mem[928] is OPEN or IN_PROGRESS.
effect(mmap) fn gsd_sr_dep_blocked_step(state:int, i:int, mem:int) -> int =
  let blocked = state & 1 in let pos = state >> 1 in let rl = buf_u64(mem, 936) in
  (blocked == 1 || pos >= rl) ? state : (
    let rb = mem + 131072 in let rem = rl - pos in
    let u0 = buf_set_u64(mem, 896, pos) in
    let e0 = iterate(gsd_sr_eol_step, rem, 0 + (u0 & 0), mem) in
    let llen = e0 > 0 ? e0 : rem in
    let next_pos = pos + llen in
    let c0 = buf_byte(rb, pos) & 255 in
    (llen <= 1 || c0 == 35 || c0 == 10 || c0 == 13) ? ((next_pos << 1) | 0) : (
      let id_len = gsd_sr_get_col(mem, pos, llen, 0) in
      let id_s = buf_u64(mem, 912) in
      let dep_s = buf_u64(mem, 920) in let dep_l = buf_u64(mem, 928) in
      let id_eq = (id_len == dep_l && dep_l > 0) ? (
        let u_cmp = buf_set_u64(mem, 920, id_s) + buf_set_u64(mem, 928, dep_s) in
        let eq = iterate(gsd_sr_eq_step, dep_l, 1 + (u_cmp & 0), mem) in
        let u_res = buf_set_u64(mem, 920, dep_s) + buf_set_u64(mem, 928, dep_l) in
        eq + (u_res & 0)
      ) : 0 in
      let blk = id_eq == 1 ? (
        let st_len = gsd_sr_get_col(mem, pos, llen, 1) in
        let st_s = buf_u64(mem, 912) in
        st_len > 0 ? gsd_sr_is_blocking_status(rb, st_s, st_len) : 0
      ) : 0 in
      (next_pos << 1) | blk
    )
  );

/// Check each comma/space-separated token inside depends_on column [mem[960], mem[960]+mem[968]).
effect(mmap) fn gsd_sr_deps_check_step(state:int, i:int, mem:int) -> int =
  let blk = state & 1 in let tok_s = (state >> 1) & 65535 in let tok_l = (state >> 17) & 65535 in
  blk == 1 ? state : (
    let rb = mem + 131072 in let ds = buf_u64(mem, 960) in let dl = buf_u64(mem, 968) in
    let is_end = (i == dl) ? 1 : 0 in
    let c = is_end == 1 ? 44 : (buf_byte(rb, ds + i) & 255) in
    (c == 44 || c == 32) ? (
      tok_l <= 0 ? (0 | ((i + 1) << 1) | 0) : (
        let u_d = buf_set_u64(mem, 920, ds + tok_s) + buf_set_u64(mem, 928, tok_l) in
        let b_res = iterate(gsd_sr_dep_blocked_step, 256, 0 + (u_d & 0), mem) & 1 in
        b_res | ((i + 1) << 1) | 0
      )
    ) : (
      let next_s = tok_l == 0 ? i : tok_s in
      0 | (next_s << 1) | ((tok_l + 1) << 17)
    )
  );

/// Return 1 if depends_on slice [ds, ds+dl) contains any OPEN or IN_PROGRESS dependency id.
effect(mmap) fn gsd_sr_deps_blocked(mem:int, rl:int, ds:int, dl:int) -> int =
  let rb = mem + 131072 in
  gsd_sr_is_empty_or_dash(rb, ds, dl) == 1 ? 0 : (
    let u0 = buf_set_u64(mem, 936, rl) + buf_set_u64(mem, 960, ds) + buf_set_u64(mem, 968, dl) in
    iterate(gsd_sr_deps_check_step, dl + 1, 0 + (u0 & 0), mem) & 1
  );

/// Emit 3-part fail-closed error when atlas-roadmap.tsv has invalid column count.
effect(mmap) fn gsd_format_roadmap_err(tx:int) -> int =
  let p = 0 in
  let p = gsd_emit_w8(tx, p, 8386098841993237061) in
  let p = gsd_emit_w8(tx, p, 8097873882887713341) in
  let p = gsd_emit_w8(tx, p, 7886488383174831455) in
  let p = gsd_emit_w8(tx, p, 7078947678878458981) in
  let p = gsd_emit_w8(tx, p, 7160561158206743649) in
  let p = gsd_emit_w8(tx, p, 8676578446684353903) in
  let p = gsd_emit_w8(tx, p, 7147266894430696765) in
  let p = gsd_emit_w8(tx, p, 8314045634208296047) in
  let p = gsd_emit_w8(tx, p, 8097873882887713375) in
  gsd_emit_pack8(tx, p, 44936950879, 5);

/// Detect strict roadmap format: bit0=saw_10 (nt==9), bit1=bad_10 (nt!=9), bit2=bad_6 (nt!=5).
effect(mmap) fn gsd_sr_detect_fmt_step(state:int, i:int, mem:int) -> int =
  let bits = state & 7 in let pos = state >> 3 in let rl = buf_u64(mem, 936) in
  pos >= rl ? state : (
    let rb = mem + 131072 in let rem = rl - pos in
    let u0 = buf_set_u64(mem, 896, pos) in
    let e0 = iterate(gsd_sr_eol_step, rem, 0 + (u0 & 0), mem) in
    let llen = e0 > 0 ? e0 : rem in
    let c0 = buf_byte(rb, pos) & 255 in
    let nbits = (llen > 1 && c0 != 35 && c0 != 10 && c0 != 13) ? (
      let nt = iterate(gsd_sr_tab_step, llen, 0, mem) in
      let b0 = nt == 9 ? 1 : 0 in
      let b1 = nt != 9 ? 2 : 0 in
      let b2 = nt != 5 ? 4 : 0 in
      bits | b0 | b1 | b2
    ) : bits in
    ((pos + llen) << 3) | nbits
  );

/// Copy one roadmap line [mem[976], mem[976]+llen) into tx, capped at 3840 B.
effect(mmap) fn gsd_sr_emit_line_step(op:int, i:int, mem:int) -> int =
  let rb = mem + 131072 in let tx = mem + 4096 in let s = buf_u64(mem, 976) in
  op >= 3840 ? op : gsd_emit_b(tx, op, buf_byte(rb, s + i) & 255);

/// Scan roadmap_buf rows and emit every ready OPEN task line into tx.
effect(mmap) fn gsd_sr_scan_step(done:int, i:int, mem:int) -> int =
  done == 1 ? 1 : (
    let pos = buf_u64(mem, 992) in let rl = buf_u64(mem, 936) in
    pos >= rl ? 1 : (
      let rb = mem + 131072 in let rem = rl - pos in
      let u0 = buf_set_u64(mem, 896, pos) in
      let e0 = iterate(gsd_sr_eol_step, rem, 0 + (u0 & 0), mem) in
      let llen = e0 > 0 ? e0 : rem in
      let u_next = buf_set_u64(mem, 992, pos + llen) in
      let c0 = buf_byte(rb, pos) & 255 in
      (llen <= 1 || c0 == 35 || c0 == 10 || c0 == 13) ? (0 + (u_next & 0)) : (
        let st_len = gsd_sr_get_col(mem, pos, llen, 1) in
        let st_s = buf_u64(mem, 912) in
        let is_open = st_len > 0 ? gsd_sr_is_open_at(rb, st_s, st_len) : 0 in
        is_open == 0 ? (0 + (u_next & 0)) : (
          let fmt = buf_u64(mem, 1016) in
          let dep_len = fmt == 10 ? gsd_sr_get_col(mem, pos, llen, 8) : (0 - 1) in
          let dep_s = buf_u64(mem, 912) in
          let lock_len = fmt == 10 ? gsd_sr_get_col(mem, pos, llen, 9) : (0 - 1) in
          let lock_s = buf_u64(mem, 912) in
          let lock_ok = fmt == 10 ? (lock_len >= 0 ? gsd_sr_is_empty_or_dash(rb, lock_s, lock_len) : 0) : 1 in
          let dep_blk = fmt == 10 ? ((lock_ok == 1 && dep_len >= 0) ? gsd_sr_deps_blocked(mem, rl, dep_s, dep_len) : (dep_len < 0 ? 1 : 0)) : 0 in
          (lock_ok == 1 && dep_blk == 0) ? (
            let op = buf_u64(mem, 1000) in
            let u_s = buf_set_u64(mem, 976, pos) in
            let op2 = iterate(gsd_sr_emit_line_step, llen, op + (u_s & 0), mem) in
            let op3 = (op2 > op && (buf_byte(mem + 4096, op2 - 1) & 255) == 10) ? op2 : gsd_emit_b(mem + 4096, op2, 10) in
            let u_o = buf_set_u64(mem, 1000, op3) + buf_set_u64(mem, 1008, buf_u64(mem, 1008) + 1) in
            0 + ((u_next + u_o) & 0)
          ) : (0 + (u_next & 0))
        )
      )
    )
  );

/// Handle read-only ATLAS_SWARM_READY over roadmap_buf with native 10-col validation and strict 6-col fallback.
effect(mmap) fn gsd_atlas_swarm_ready(mem:int) -> int =
  let tx = mem + 4096 in let rl = buf_u64(mem, 568) in
  rl <= 0 ? gsd_format_atlas_empty_err(tx) : (
    let u0 = buf_set_u64(mem, 936, rl) + buf_set_u64(mem, 992, 0) + buf_set_u64(mem, 1008, 0) in
    let fbits = iterate(gsd_sr_detect_fmt_step, 256, 0 + (u0 & 0), mem) & 7 in
    let bad_10 = (fbits >> 1) & 1 in
    let bad_6 = (fbits >> 2) & 1 in
    let fmt = bad_10 == 0 ? 10 : (bad_6 == 0 ? 6 : 0) in
    fmt == 0 ? gsd_format_roadmap_err(tx) : (
      let uf = buf_set_u64(mem, 1016, fmt) in
      let p = 0 + (uf & 0) in
      let p = gsd_emit_w8(tx, p, 4995159722404435795) in
      let p = gsd_emit_w8(tx, p, 4428284619008853057) in
      let p = fmt == 10 ? gsd_emit_pack8(tx, p, 465725239345, 5) : gsd_emit_pack8(tx, p, 1819239222, 4) in
      let p = gsd_emit_b(tx, p, 10) in
      let u1 = buf_set_u64(mem, 1000, p) in
      let _sc = iterate(gsd_sr_scan_step, 256, 0 + (u1 & 0), mem) in
      let p = buf_u64(mem, 1000) + (_sc & 0) in
      let cnt = buf_u64(mem, 1008) in
      let p = gsd_emit_w8(tx, p, 5711513589437777234) in
      let p = gsd_emit_pack8(tx, p, 1028935253, 4) in
      let p = gsd_emit_u64_dec(mem, tx, p, cnt) in
      let p = gsd_emit_pack8(tx, p, 263407355424, 5) in
      let p = fmt == 10 ? gsd_emit_pack8(tx, p, 465725239345, 5) : gsd_emit_pack8(tx, p, 1819239222, 4) in
      gsd_emit_b(tx, p, 10)
    )
  );

/// Invalidate precomputed ATLAS_SWARM_READY response cache slot (mem[2032]=len, mem[2040]=roadmap_len).
effect(mmap) fn gsd_sr_cache_invalidate(mem:int) -> int =
  let u0 = buf_set_u64(mem, 2032, 0) in
  buf_set_u64(mem + (u0 & 0), 2040, 0) & 0;

/// Rebuild precomputed ATLAS_SWARM_READY response into mem+73500000 (max 61440 B, fail-closed).
effect(mmap) fn gsd_sr_cache_rebuild(mem:int) -> int =
  let rl = buf_u64(mem, 568) in
  let l = gsd_atlas_swarm_ready(mem) in
  (rl <= 0 || l <= 0 || l > 61440) ? (
    let _inv = gsd_sr_cache_invalidate(mem) in
    l + (_inv & 0)
  ) : (
    let _cp = gsd_copy_buf(mem, mem + 73500000, mem + 4096, l) in
    let _u0 = buf_set_u64(mem + (_cp & 0), 2040, rl) in
    let _u1 = buf_set_u64(mem + (_u0 & 0), 2032, l) in
    l + (_u1 & 0)
  );


// --- Evolution generation pins & structured EVO_CONFLICT IPC (GS-UNIFIED-P1A, salt 139700) ---

/// Returns 1 if byte c is valid in a pin ID [A-Za-z0-9_-].
fn gsd_evo_pid_ok_byte(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95 || c == 45) ? 1 : 0;

/// Step to measure and validate pin ID starting at rx[off..lim). Stores invalid flag at mem+800.
effect(mmap) fn gsd_evo_pid_len_step(acc:int, i:int, mem:int) -> int =
  let done = buf_u64(mem, 792) in
  done == 1 ? acc : (
    let off = buf_u64(mem, 776) in
    let lim = buf_u64(mem, 784) in
    let idx = off + i in
    idx >= lim ? (let u = buf_set_u64(mem, 792, 1) in acc + (u & 0)) : (
      let c = buf_byte(mem + 2048, idx) & 255 in
      (c == 10 || c == 13 || c == 32 || c == 0) ? (let u = buf_set_u64(mem, 792, 1) in acc + (u & 0)) : (
        gsd_evo_pid_ok_byte(c) == 1 ? (acc + 1) : (
          let u = buf_set_u64(mem, 800, 1) + buf_set_u64(mem, 792, 1) in
          acc + (u & 0)
        )
      )
    )
  );

/// Parses a validated pin ID (1..32 chars) from rx[off..n). Returns length or 0 if invalid.
effect(mmap) fn gsd_evo_parse_pid(mem:int, off:int, n:int) -> int =
  off >= n ? 0 : (
    let u0 = buf_set_u64(mem, 776, off) + buf_set_u64(mem, 784, n) + buf_set_u64(mem, 792, 0) + buf_set_u64(mem, 800, 0) in
    let maxl = (n - off) > 33 ? 33 : (n - off) in
    let plen = iterate(gsd_evo_pid_len_step, maxl, 0, mem + (u0 & 0)) in
    (buf_u64(mem, 800) == 1 || plen <= 0 || plen > 32) ? 0 : plen
  );

/// Copies pin ID bytes from rx[src..src+i] into dst.
effect(mmap) fn gsd_evo_copy_pid_step(acc:int, i:int, mem:int) -> int =
  let dst = buf_u64(mem, 808) in
  let src = buf_u64(mem, 816) in
  let c = buf_byte(mem + 2048, src + i) & 255 in
  acc + gsd_emit_b(dst, i, c) * 0;

/// Copies validated pin ID bytes into dst and returns length.
effect(mmap) fn gsd_evo_emit_pid(mem:int, dst:int, rx_off:int, plen:int) -> int =
  let u = buf_set_u64(mem, 808, dst) + buf_set_u64(mem, 816, rx_off) in
  let c = iterate(gsd_evo_copy_pid_step, plen, 0, mem + (u & 0)) in
  plen + (c & 0);

/// Parses leading decimal u64 from buf[0..lim).
effect(mmap) fn gsd_evo_parse_buf_u64_step(acc:int, i:int, ctx:int) -> int =
  let done = buf_u64(ctx, 16) in
  done == 1 ? acc : (
    let lim = buf_u64(ctx, 8) in
    i >= lim ? (let u = buf_set_u64(ctx, 16, 1) in acc + (u & 0)) : (
      let c = buf_byte(buf_u64(ctx, 0), i) & 255 in
      (c >= 48 && c <= 57) ? ((acc * 10) + (c - 48)) : (
        let u = buf_set_u64(ctx, 16, 1) in acc + (u & 0)
      )
    )
  );

/// Reads a single u64 decimal file at path (NUL-terminated) into out_val. Returns 1 if present and valid, else 0.
effect(mmap, fs_ro, read, close) fn gsd_evo_read_u64_file(mem:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? (let u = buf_set_u64(mem, 768, 0) in 0 + (u & 0)) : (
    let db = mem + 704 in
    let nr = sys_read(fd, db, 48) in
    let cl = sys_close(fd) in
    (nr <= 0) ? (let u = buf_set_u64(mem, 768, 0) in 0 + ((u + cl) & 0)) : (
      let c0 = buf_byte(db, 0) & 255 in
      (c0 < 48 || c0 > 57) ? (let u = buf_set_u64(mem, 768, 0) in 0 + ((u + cl) & 0)) : (
        let ctx = mem + 832 in
        let uc = buf_set_u64(ctx, 0, db) + buf_set_u64(ctx, 8, nr > 20 ? 20 : nr) + buf_set_u64(ctx, 16, 0) in
        let v = iterate(gsd_evo_parse_buf_u64_step, nr > 20 ? 20 : nr, 0, ctx + (uc & 0)) in
        let uv = buf_set_u64(mem, 768, v) in
        1 + ((cl + uv) & 0)
      )
    )
  );

/// Shared evolution store directory prefix emitter: primary (<gsd_state_dir>/evolution/) or fallback (<gs_repo_root>/evolution/).
effect(mmap) fn gsd_evo_write_dir(dst:int, fallback:int) -> int =
  fallback == 0 ? (
    let p = gsd_emit_w8(dst, 0, 7091318039309809199) in
    let p = gsd_emit_w8(dst, p, 8031718239685011247) in
    gsd_emit_pack8(dst, p, 13350748695065964, 7)
  ) : (
    let p = gsd_emit_w8(dst, 0, 8030604434708001583) in
    let p = gsd_emit_w8(dst, p, 8315667409883325802) in
    let p = gsd_emit_w8(dst, p, 8531277181646496557) in
    gsd_emit_w8(dst, p, 3417791665936886895)
  );

/// Writes primary (<gsd_state_dir>/evolution/gen.state) or fallback (<gs_repo_root>/evolution/gen.state) into dst.
effect(mmap) fn gsd_evo_write_gen_path(dst:int, fallback:int) -> int =
  let p = gsd_evo_write_dir(dst, fallback) in
  let p = gsd_emit_w8(dst, p, 8386112019189622119) in
  gsd_emit_pack8(dst, p, 101, 2) & 0;

/// Writes "<store>/pins/<pid>.gen\0" into dst.
effect(mmap) fn gsd_evo_write_pin_path(mem:int, dst:int, rx_off:int, plen:int, fallback:int) -> int =
  let p = gsd_evo_write_dir(dst, fallback) in
  let p = gsd_emit_pack8(dst, p, 203800078704, 5) in
  let pn = gsd_evo_emit_pid(mem, dst + p, rx_off, plen) in
  let p2 = gsd_emit_pack8(dst + p + pn, 0, 1852139310, 5) in
  (p + pn + 4) + (p2 & 0);

/// Reads current evolution generation from primary then fallback store (0 if absent).
effect(mmap, fs_ro, read, close) fn gsd_evo_read_cur_gen(mem:int) -> int =
  let pb = mem + 1408 in
  let u0 = gsd_evo_write_gen_path(pb, 0) in
  let ok0 = gsd_evo_read_u64_file(mem, pb + (u0 & 0)) in
  ok0 == 1 ? buf_u64(mem, 768) : (
    let u1 = gsd_evo_write_gen_path(pb, 1) in
    let ok1 = gsd_evo_read_u64_file(mem, pb + (u1 & 0)) in
    ok1 == 1 ? buf_u64(mem, 768) : 0
  );

/// Reads pinned generation for pid from primary then fallback store. Sets mem+768=val, returns 1 if found else 0.
effect(mmap, fs_ro, read, close) fn gsd_evo_read_pin_gen(mem:int, rx_off:int, plen:int) -> int =
  let pb = mem + 1408 in
  let u0 = gsd_evo_write_pin_path(mem, pb, rx_off, plen, 0) in
  let ok0 = gsd_evo_read_u64_file(mem, pb + (u0 & 0)) in
  ok0 == 1 ? 1 : (
    let u1 = gsd_evo_write_pin_path(mem, pb, rx_off, plen, 1) in
    gsd_evo_read_u64_file(mem, pb + (u1 & 0))
  );

/// Matcher: EVO_GEN
effect(mmap) fn gsd_is_evo_gen_cmd(rx:int, n:int) -> int =
  (n >= 7 && (buf_byte(rx, 0) & 255) == 69 && (buf_byte(rx, 1) & 255) == 86 && (buf_byte(rx, 2) & 255) == 79 && (buf_byte(rx, 3) & 255) == 95 &&
   (buf_byte(rx, 4) & 255) == 71 && (buf_byte(rx, 5) & 255) == 69 && (buf_byte(rx, 6) & 255) == 78 &&
   (n == 7 || (buf_byte(rx, 7) & 255) == 10 || (buf_byte(rx, 7) & 255) == 13 || (buf_byte(rx, 7) & 255) == 0)) ? 1 : 0;

/// Matcher: EVO_PIN <pid>
effect(mmap) fn gsd_is_evo_pin_cmd(rx:int, n:int) -> int =
  (n >= 9 && buf_u64(rx, 0) == 2327878666942371397) ? 1 : 0;

/// Matcher: EVO_CONFLICT <pid> <expected_gen>
effect(mmap) fn gsd_is_evo_conflict_cmd(rx:int, n:int) -> int =
  (n >= 16 && buf_u64(rx, 0) == 5066073781618824773 &&
   (buf_byte(rx, 8) & 255) == 76 && (buf_byte(rx, 9) & 255) == 73 && (buf_byte(rx, 10) & 255) == 67 && (buf_byte(rx, 11) & 255) == 84 && (buf_byte(rx, 12) & 255) == 32) ? 1 : 0;

/// Formats "EVO_GEN=<G>\n".
effect(mmap, fs_ro, read, close) fn gsd_format_evo_gen(mem:int, out:int) -> int =
  let g = gsd_evo_read_cur_gen(mem) in
  let p = gsd_emit_w8(out, 0, 4417544457341064773) in
  let p = gsd_emit_u64_dec(mem, out, p, g) in
  gsd_emit_b(out, p, 10);

/// Formats "EVO_PIN pid=<pid> pinned=<P|NONE> current=<G> stale=<0|1>\n".
effect(mmap, fs_ro, read, close) fn gsd_format_evo_pin(mem:int, out:int, n:int) -> int =
  let plen = gsd_evo_parse_pid(mem, 8, n) in
  plen == 0 ? gsd_format_err(out) : (
    let cur = gsd_evo_read_cur_gen(mem) in
    let has_pin = gsd_evo_read_pin_gen(mem, 8, plen) in
    let pval = buf_u64(mem, 768) in
    let stale = (has_pin == 1 && pval != cur) ? 1 : 0 in
    let p = gsd_emit_w8(out, 0, 2327878666942371397) in
    let p = gsd_emit_pack8(out, p, 1029990768, 4) in
    let p = p + gsd_evo_emit_pid(mem, out + p, 8, plen) in
    let p = gsd_emit_w8(out, p, 4423772258957881376) in
    let p = has_pin == 1 ? gsd_emit_u64_dec(mem, out, p, pval) : gsd_emit_pack8(out, p, 1162760014, 4) in
    let p = gsd_emit_w8(out, p, 8389754698058785568) in
    let p = gsd_emit_pack8(out, p, 61, 1) in
    let p = gsd_emit_u64_dec(mem, out, p, cur) in
    let p = gsd_emit_pack8(out, p, 17281489745244960, 7) in
    let p = gsd_emit_b(out, p, 48 + stale) in
    gsd_emit_b(out, p, 10)
  );

/// Formats "EVO_OK ..." or "EVO_CONFLICT pid=<pid> expected=<E> current=<G> pinned=<P|NONE> reason=GEN_MISMATCH\n".
effect(mmap, fs_ro, read, close) fn gsd_format_evo_conflict(mem:int, out:int, n:int) -> int =
  let plen = gsd_evo_parse_pid(mem, 13, n) in
  let exp_off = 13 + plen + 1 in
  (plen == 0 || exp_off >= n || (buf_byte(mem + 2048, 13 + plen) & 255) != 32) ? gsd_format_err(out) : (
    let c0 = buf_byte(mem + 2048, exp_off) & 255 in
    (c0 < 48 || c0 > 57) ? gsd_format_err(out) : (
      let exp = gsd_parse_u64(mem, exp_off, n) in
      let cur = gsd_evo_read_cur_gen(mem) in
      let has_pin = gsd_evo_read_pin_gen(mem, 13, plen) in
      let pval = buf_u64(mem, 768) in
      let is_eq = (exp == cur) ? 1 : 0 in
      let p = is_eq == 1 ? gsd_emit_pack8(out, 0, 9090003528275525, 7) : (
        let p0 = gsd_emit_w8(out, 0, 5066073781618824773) in
        gsd_emit_pack8(out, p0, 138852649292, 5)
      ) in
      let p = gsd_emit_pack8(out, p, 1029990768, 4) in
      let p = p + gsd_evo_emit_pid(mem, out + p, 13, plen) in
      let p = gsd_emit_w8(out, p, 7310577382458942752) in
      let p = gsd_emit_pack8(out, p, 15716, 2) in
      let p = gsd_emit_u64_dec(mem, out, p, exp) in
      let p = gsd_emit_w8(out, p, 8389754698058785568) in
      let p = gsd_emit_pack8(out, p, 61, 1) in
      let p = gsd_emit_u64_dec(mem, out, p, cur) in
      let p = gsd_emit_w8(out, p, 4423772258957881376) in
      let p = has_pin == 1 ? gsd_emit_u64_dec(mem, out, p, pval) : gsd_emit_pack8(out, p, 1162760014, 4) in
      let p = is_eq == 1 ? p : (
        let p1 = gsd_emit_w8(out, p, 4426598025097736736) in
        let p2 = gsd_emit_w8(out, p1, 5571877760647710023) in
        gsd_emit_pack8(out, p2, 1212372033, 4)
      ) in
      gsd_emit_b(out, p, 10)
    )
  );

/// Parses and dispatches a single client request frame already loaded in mem+2048.
effect(mmap, clock_gettime, fs_ro, fs_rw, read, write, close) fn gsd_dispatch_frame(mem:int, cfd:int, n:int) -> int =
  let rx = mem + 2048 in let tx = mem + 4096 in
  n <= 0 ? (0 - 1) :
  n < 2 ? (
    let l = gsd_format_err(tx) in let w = gsd_write_all(mem + 75497000, cfd, tx, l) in
    (w & 0) + (0 - 1)
  ) : (
    let b0 = buf_byte(rx, 0) & 255 in let b1 = buf_byte(rx, 1) & 255 in
    (n >= 10 && b0 == 65 && b1 == 84 && (buf_byte(rx, 2) & 255) == 76 && (buf_byte(rx, 5) & 255) == 95) ? (
      let _rq = gsd_inc_u64(mem, 1936) in let b6 = buf_byte(rx, 6) & 255 in
      gsd_is_claim_cmd(rx, n) == 1 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_atlas_claim_ipc(mem, n)) :
      gsd_is_resume_cmd(rx, n) == 1 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_atlas_resume_ipc(mem, n)) :
      gsd_is_renew_cmd(rx, n) == 1 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_atlas_renew_ipc(mem, n)) :
      gsd_is_confirm_cmd(rx, n) == 1 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_atlas_confirm_ipc(mem, n)) :
      gsd_is_lease_list_cmd(rx, n) == 1 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_atlas_lease_list_ipc(mem)) :
      gsd_is_accept_cmd(rx, n) == 1 ? (
        let _gc = gsd_gcra_admit(mem, 1) in
        _gc != 0 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_format_gcra_err(mem, tx, _gc)) :
        gsd_write_all(mem + 75497000, cfd, tx, gsd_atlas_accept_ipc(mem, n))
      ) :
      gsd_is_accept_list_cmd(rx, n) == 1 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_atlas_accept_list_ipc(mem)) :
      gsd_is_swarm_ready_cmd(rx, n) == 1 ? (
        let rl = buf_u64(mem, 568) in
        let clen = buf_u64(mem, 2032) in
        let crl = buf_u64(mem, 2040) in
        (rl <= 0) ? gsd_write_all(mem + 75497000, cfd, tx, gsd_format_atlas_empty_err(tx)) :
        (clen > 0 && clen <= 61440 && crl == rl) ? gsd_write_all(mem + 75497000, cfd, mem + 73500000, clen) : (
          let l = gsd_sr_cache_rebuild(mem) in
          (l > 0 && l <= 61440 && buf_u64(mem, 2032) == l) ? gsd_write_all(mem + 75497000, cfd, mem + 73500000, l) : gsd_write_all(mem + 75497000, cfd, tx, l)
        )
      ) :
      gsd_is_brief_cmd(rx, n) == 1 ? (
        let l = gsd_atlas_brief(mem, n) in
        gsd_write_all(mem + 75497000, cfd, tx, l)
      ) :
      gsd_is_boot_cmd(rx, n) == 1 ? (
        let bl = buf_u64(mem, 560) in
        bl > 0 ? gsd_write_all(mem + 75497000, cfd, mem + 65536, bl) : gsd_write_all(mem + 75497000, cfd, tx, gsd_format_atlas_empty_err(tx))
      ) :
      gsd_is_roadmap_cmd(rx, n) == 1 ? (
        let rl = buf_u64(mem, 568) in
        rl > 0 ? gsd_write_all(mem + 75497000, cfd, mem + 131072, rl) : gsd_write_all(mem + 75497000, cfd, tx, gsd_format_atlas_empty_err(tx))
      ) :
      gsd_is_debt_cmd(rx, n) == 1 ? (
        let dl = buf_u64(mem, 576) in
        dl > 0 ? gsd_write_all(mem + 75497000, cfd, mem + 196608, dl) : gsd_write_all(mem + 75497000, cfd, tx, gsd_format_atlas_empty_err(tx))
      ) :
      gsd_is_ver_cmd(rx, n) == 1 ? (
        let l = gsd_format_atlas_ver(mem, tx) in
        gsd_write_all(mem + 75497000, cfd, tx, l)
      ) :
      gsd_is_reload_cmd(rx, n) == 1 ? (
        let _gc = gsd_gcra_admit(mem, 1) in
        _gc != 0 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_format_gcra_err(mem, tx, _gc)) : (
        let _tr0 = gsd_now_ns(mem, 34603072) in let a5fp = gsd_atlas5_fp(mem) in let apfp = gsd_apl_fp(mem) in let rok = buf_u64(mem, 984) in let l5 = buf_u64(mem, 1728) in let la = buf_u64(mem, 1752) in
        let skip = (rok == 1 && a5fp == l5 && apfp == la) ? 1 : 0 in let try_delta = (skip == 0 && rok == 1 && a5fp == l5) ? 1 : 0 in
        let dok = try_delta == 1 ? gsd_apl_delta_replay(mem) : 0 in let full = (skip == 0 && dok == 0) ? 1 : 0 in
        let ok = full == 1 ? gsd_reload_atlas_atomic(mem) : 1 in let cs = (full == 1 && ok == 1 && gsd_save_needed(buf_u64(mem, 2008)) == 1) ? gsd_atlas_cache_save(mem, a5fp) : 0 in let up = (full == 1 && ok == 1) ? gsd_apl_replay(mem + (cs & 0)) : 0 in
        let sf0 = (full == 1 && ok == 1) ? buf_set_u64(mem, 1728, a5fp + (up & 0)) : 0 in let sf1 = ((full == 1 || dok == 1) && ok == 1) ? buf_set_u64(mem, 1752, apfp + (sf0 & 0)) : 0 in
        let sf2 = (full == 1 && ok == 1) ? buf_set_u64(mem, 984, 1 + (sf1 & 0)) : 0 in let sf3 = ((full == 1 || dok == 1) && ok == 1) ? gsd_meta_publish(mem + (sf2 & 0), a5fp, apfp) : 0 in
        let _st = ok == 1 ? gsd_inc_u64(mem + (sf3 & 0), 1944) : gsd_inc_u64(mem + (sf3 & 0), 1952) in let _hr = gsd_hist_rec(mem + (_st & 0), 34603168, _tr0) in
        let l = ok == 1 ? gsd_format_status(mem + ((up + _hr) & 0), tx) : gsd_format_reload_err(tx) in
        gsd_write_all(mem + 75497000, cfd, tx, l))
      ) :
      gsd_is_stats_reset_cmd(rx, n) == 1 ? (
        let l = gsd_format_atlas_stats(mem, tx) in let _zr = gsd_hist_reset_all(mem + (l & 0)) in
        gsd_write_all(mem + 75497000, cfd, tx, l + (_zr & 0))
      ) :
      gsd_is_stats_cmd(rx, n) == 1 ? (
        let l = gsd_format_atlas_stats(mem, tx) in
        gsd_write_all(mem + 75497000, cfd, tx, l)
      ) :
      gsd_is_compact_cmd(rx, n) == 1 ? (
        let _gc = gsd_gcra_admit(mem, 1) in
        _gc != 0 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_format_gcra_err(mem, tx, _gc)) : (
        let u = gsd_atlas_compact(mem) in let mp = gsd_meta_publish(mem + (u & 0), buf_u64(mem, 1728), buf_u64(mem, 1752)) in let l = gsd_format_atlas_stats(mem + (mp & 0), tx) in
        gsd_write_all(mem + 75497000, cfd, tx, l))
      ) :
      gsd_is_patch_cmd(rx, n) == 1 ? (
        let _gc = gsd_gcra_admit(mem, 1) in
        _gc != 0 ? gsd_write_all(mem + 75497000, cfd, tx, gsd_format_gcra_err(mem, tx, _gc)) : (
        let _tp0 = gsd_now_ns(mem, 34603072) in let ok = gsd_atlas_patch(mem, n) in let ap = ok == 1 ? gsd_apl_append(mem, n) : 0 in let h_p1 = (ok == 1 && ap == n) ? gsd_apl_hbuf(buf_u64(mem, 1744), mem + 1552, 16) : 0 in
        let h_p2 = (ok == 1 && ap == n) ? gsd_apl_hbuf(h_p1, mem + 2048, n) : 0 in let u_po = (ok == 1 && ap == n) ? buf_set_u64(mem, 1736, buf_u64(mem, 1736) + 16 + n) : 0 in
        let u_ph = (ok == 1 && ap == n) ? buf_set_u64(mem, 1744, h_p2 + (u_po & 0)) : 0 in let rfp = ok == 1 ? buf_set_u64(mem, 1752, gsd_apl_fp(mem + ((ap + u_ph) & 0))) : 0 in
        let mp = ok == 1 ? gsd_meta_publish(mem + (rfp & 0), buf_u64(mem, 1728), buf_u64(mem, 1752)) : 0 in let _hp = gsd_hist_rec(mem + (mp & 0), 34603232, _tp0) in
        let l = ok == 1 ? gsd_format_status(mem + (_hp & 0), tx) : gsd_format_err(tx) in
        gsd_write_all(mem + 75497000, cfd, tx, l))
      ) :
      gsd_is_query_cmd(rx, n) == 1 ? (
        let _tq0 = gsd_now_ns(mem, 34603072) in let maxq = (n - 12) > 128 ? 128 : (n - 12) in let ql = iterate(gsd_brief_arglen_step, maxq, 0, mem) in
        let want_g = gsd_q_has_graph_flag(rx, n, 12 + ql) in
        let qlen = want_g == 1 ? gsd_atlas_query_graph(mem, 12, ql) : gsd_atlas_query(mem, 12, ql) in
        let _hq = gsd_hist_rec(mem + (qlen & 0), 34603200, _tq0) in
        qlen > 0 ? gsd_write_all(mem + 75497000, cfd, tx + (_hq & 0), qlen) : gsd_write_all(mem + 75497000, cfd, tx + (_hq & 0), gsd_format_not_found(tx))
      ) :
      gsd_is_hover_cmd(rx, n) == 1 ? (
        let _th0 = gsd_now_ns(mem, 34603072) in let maxq = (n - 12) > 128 ? 128 : (n - 12) in let ql = iterate(gsd_brief_arglen_step, maxq, 0, mem) in let hlen = gsd_atlas_hover(mem, 12, ql) in
        let _hh = gsd_hist_rec(mem + (hlen & 0), 34603104, _th0) in
        hlen > 0 ? gsd_write_all(mem + 75497000, cfd, tx + (_hh & 0), hlen) : gsd_write_all(mem + 75497000, cfd, tx + (_hh & 0), gsd_format_not_found(tx))
      ) :
      gsd_is_outgoing_cmd(rx, n) == 1 ? (
        let _to0 = gsd_now_ns(mem, 34603072) in let maxq = (n - 15) > 128 ? 128 : (n - 15) in let ql = iterate(gsd_trim_qlen15_step, maxq, 0, mem) in let olen = gsd_atlas_outgoing(mem, 15, ql) in
        let _ho = gsd_hist_rec(mem + (olen & 0), 34603136, _to0) in
        olen > 0 ? gsd_write_all(mem + 75497000, cfd, tx + (_ho & 0), olen) : gsd_write_all(mem + 75497000, cfd, tx + (_ho & 0), gsd_format_err(tx))
      ) :
      gsd_is_find_cmd(rx, n) == 1 ? (
        let maxq = (n - 11) > 128 ? 128 : (n - 11) in let ql = iterate(gsd_trim_qlen_step, maxq, 0, mem) in let flen = gsd_atlas_find(mem, 11, ql) in
        flen > 0 ? gsd_write_all(mem + 75497000, cfd, tx, flen) : gsd_write_all(mem + 75497000, cfd, tx, gsd_emit_b(tx, 0, 10))
      ) : (
        let l = gsd_format_err(tx) in
        gsd_write_all(mem + 75497000, cfd, tx, l)
      )
    ) : (
      let out_len =
        gsd_is_evo_gen_cmd(rx, n) == 1 ? gsd_format_evo_gen(mem, tx) :
        gsd_is_evo_pin_cmd(rx, n) == 1 ? gsd_format_evo_pin(mem, tx, n) :
        gsd_is_evo_conflict_cmd(rx, n) == 1 ? gsd_format_evo_conflict(mem, tx, n) :
        (n >= 4 && b0 == 80 && b1 == 73 && (buf_byte(rx, 2) & 255) == 78 && (buf_byte(rx, 3) & 255) == 71) ?
          gsd_format_pong(tx) :
        (n >= 6 && b0 == 83 && b1 == 84 && (buf_byte(rx, 2) & 255) == 65 && (buf_byte(rx, 3) & 255) == 84) ?
          gsd_format_status(mem, tx) :
        (n >= 5 && b0 == 70 && b1 == 76 && (buf_byte(rx, 2) & 255) == 85 && (buf_byte(rx, 3) & 255) == 83 && (buf_byte(rx, 4) & 255) == 72) ? (
          let _gc = gsd_gcra_admit(mem, 1) in
          _gc != 0 ? gsd_format_gcra_err(mem, tx, _gc) : (
          let _tf0 = gsd_now_ns(mem, 34603072) in let nep = buf_u64(mem, 512) + 1 in let u0 = buf_set_u64(mem, 512, nep) in let w = gsd_wal_append(mem, nep, 255, buf_u64(mem, 528)) in
          let _hf = gsd_hist_rec(mem + ((u0 + w) & 0), 34603296, _tf0) in
          gsd_format_status(mem + (_hf & 0), tx))
        ) :
        (n >= 5 && b0 == 84 && b1 == 88 && (buf_byte(rx, 2) & 255) == 32) ? (
          let _gc = gsd_gcra_admit(mem, 1) in
          _gc != 0 ? gsd_format_gcra_err(mem, tx, _gc) : (
          let _tt0 = gsd_now_ns(mem, 34603072) in let sh = gsd_parse_u64(mem, 3, n) in let next_p = buf_u64(mem, 696) in
          (next_p <= 3 || sh < 0 || sh > 63) ? gsd_format_err(tx) : (
            let val = (next_p + 1 < n) ? gsd_parse_u64(mem, next_p + 1, n) : 1 in
            let ep = buf_u64(mem, 512) in let a = gsd_apply_rec(mem, ep, sh, val) in let h = gsd_recompute_head(mem + (a & 0)) in let w = gsd_wal_append(mem, ep, sh, val) in
            let _ht = gsd_hist_rec(mem + ((h + w) & 0), 34603264, _tt0) in
            gsd_format_status(mem + (_ht & 0), tx)
          ))
        ) :
          gsd_format_err(tx)
      in
      gsd_write_all(mem + 75497000, cfd, tx, out_len)
    )
  );

/// Reads and dispatches a single client request frame on the connected socket descriptor.
effect(mmap, clock_gettime, fs_ro, fs_rw, read, write, close) fn gsd_dispatch_one(mem:int, cfd:int) -> int =
  let n = gsd_read_frame(mem, cfd) in
  gsd_dispatch_frame(mem, cfd, n);

/// Performs one fold/loop step for client request in the resident daemon.
effect(mmap, clock_gettime, fs_ro, fs_rw, read, write, close) fn gsd_client_req_step(done:int, i:int, mem:int) -> int =
  done != 0 ? done : (
    let cfd = buf_u64(mem, 1816) in let w = gsd_dispatch_one(mem, cfd) in
    w <= 0 ? (1 + (i & 0)) : (let _kr = gsd_inc_u64(mem, 2024) in 0 + ((i + _kr) & 0))
  );

/// Processes all request frames for an accepted client connection and closes it cleanly.
effect(mmap, net_tcp, clock_gettime, fs_ro, fs_rw, read, write, close) fn gsd_handle_client(mem:int, cfd:int) -> int =
  // Keep-alive: 250ms SO_RCVTIMEO (SOL_SOCKET=1, SO_RCVTIMEO=20), max 256 reqs/conn.
  let ka_n = buf_u64(mem, 1960) + 1 in let uk0 = buf_set_u64(mem, 1960, ka_n) in let uk1 = gsd_max_u64(mem + (uk0 & 0), 1968, ka_n) in let uk2 = buf_set_u64(mem + (uk1 & 0), 2024, 0) in
  let tv = mem + 1920 in let ut0 = buf_set_u64(tv, 0, 0) in let ut1 = buf_set_u64(tv, 8, 250000) in let _so = sys_setsockopt(cfd, 1, 20, tv + ((uk2 + ut0 + ut1) & 0), 16) in let _so2 = sys_setsockopt(cfd, 1, 21, tv + (_so & 0), 16) in
  let ufd = buf_set_u64(mem, 1816, cfd + (_so2 & 0)) in let r = iterate(gsd_client_req_step, 256, 0 + (ufd & 0), mem) in
  let um = gsd_max_u64(mem + (r & 0), 1976, buf_u64(mem, 2024)) in let ka_d = buf_u64(mem + (um & 0), 1960) in let ud = buf_set_u64(mem, 1960, ka_d > 0 ? (ka_d - 1) : 0) in let cl = sys_close(cfd) in
  (r + ud + cl) & 0;

/// Performs one fold/loop step for accept in the resident daemon.
effect(mmap, net_tcp, clock_gettime, fs_ro, fs_rw, read, write, close) fn gsd_accept_step(acc:int, i:int, mem:int) -> int =
  let srv = buf_u64(mem, 544) in let cfd = sys_accept(srv, 0, 0) in
  cfd >= 0 ? (acc + gsd_handle_client(mem, cfd) + (i & 0)) : acc;

// --- Zero-alloc 1024-slot epoll multi-client multiplexer (eliminates 250ms keep-alive HoL blocking & 256-agent drop) ---
// Arena slots [73600000..74693823]:
//   73600000 ev_add (16 B packed struct epoll_event: u32 events @+0, u64 data @+4)
//   73600064 ev_out (1024 * 12 B = 12288 B)
//   73612352 slot_fd[1024] (0 = free, else active cfd, 8192 B)
//   73620544 slot_reqs[1024] (keep-alive requests served on slot, max 256, 8192 B)
//   73628736 slot_last_ms[1024] (last monotonic ms activity, idle sweep 250 ms rq==0 / 5000 ms keep-alive rq>0, 8192 B)
//   73636928 ep_fd, 73609352 ev_count, 73636944 sweep_now_ms, 73636952 target_fd, 73636960 last_sweep_ms
//   73636968 cur_slot, 73636976 cur_eof
//   73636992 slot_rx_len[1024] (buffered valid bytes per slot, 0..1024, 8192 B)
//   73645184 slot_copy_ctx (dst @+0, src @+8)
//   73645248 slot_rx_buf[1024] (1024 * 1024 B = 1048576 B per-slot pipelined read buffer)

/// Writes an epoll_event struct entry (event mask and fd) at the given buffer address.
effect(mmap) fn gsd_ep_put_ev(ev:int, events:int, fd:int) -> int =
  let u0 = gsd_c_put_u32_le(ev, 0, events) in
  let u1 = gsd_c_put_u32_le(ev, 4, fd & 4294967295) in
  let u2 = gsd_c_put_u32_le(ev, 8, (fd >> 32) & 4294967295) in
  (u0 + u1 + u2) & 0;

/// Reads the file descriptor field from the indexed epoll_event entry in the event array.
effect(mmap) fn gsd_ep_get_fd(ev_base:int, idx:int) -> int =
  let p = ev_base + (idx * 12) + 4 in
  (buf_byte(p, 0) & 255) | ((buf_byte(p, 1) & 255) << 8) |
  ((buf_byte(p, 2) & 255) << 16) | ((buf_byte(p, 3) & 255) << 24);

/// Returns the current monotonic timestamp in milliseconds for epoll deadline checks.
effect(mmap, clock_gettime) fn gsd_ep_now_ms(mem:int) -> int =
  gsd_now_ns(mem, 34603088) / 1000000;

/// Performs one fold/loop step for epoll find slot in the resident daemon.
effect(mmap) fn gsd_ep_find_slot_step(found:int, s:int, mem:int) -> int =
  found >= 0 ? found : (buf_u64(mem + 73612352, s * 8) == buf_u64(mem, 73636952) ? s : found);

/// Finds the epoll client tracking slot associated with the given file descriptor.
effect(mmap) fn gsd_ep_find_slot(mem:int, fd:int) -> int =
  let u = buf_set_u64(mem, 73636952, fd) in
  iterate(gsd_ep_find_slot_step, 1024, 0 - 1, mem + (u & 0));

/// Performs one fold/loop step for epoll find free in the resident daemon.
effect(mmap) fn gsd_ep_find_free_step(found:int, s:int, mem:int) -> int =
  found >= 0 ? found : (buf_u64(mem + 73612352, s * 8) == 0 ? s : found);

/// Performs one fold/loop step for epoll clear in the resident daemon.
effect(mmap) fn gsd_ep_clear_step(acc:int, s:int, mem:int) -> int =
  acc + ((buf_set_u64(mem + 73612352, s * 8, 0) +
          buf_set_u64(mem + 73620544, s * 8, 0) +
          buf_set_u64(mem + 73628736, s * 8, 0) +
          buf_set_u64(mem + 73636992, s * 8, 0)) & 0);

/// Closes the socket in an epoll tracking slot and marks the slot as free.
effect(mmap, net_tcp, close) fn gsd_ep_close_slot(mem:int, ep:int, s:int) -> int =
  let cfd = buf_u64(mem + 73612352, s * 8) in
  cfd <= 0 ? 0 : (
    let _dl = sys_epoll_ctl(ep, 2, cfd, 0) in
    let _cl = sys_close(cfd) in
    let rq = buf_u64(mem + 73620544, s * 8) in
    let um = gsd_max_u64(mem, 1976, rq) in
    let uc = buf_set_u64(mem + (um & 0), 73612352 + (s * 8), 0) +
             buf_set_u64(mem, 73620544 + (s * 8), 0) +
             buf_set_u64(mem, 73628736 + (s * 8), 0) +
             buf_set_u64(mem, 73636992 + (s * 8), 0) in
    let ka_d = buf_u64(mem, 1960) in
    let ud = buf_set_u64(mem, 1960, ka_d > 0 ? (ka_d - 1) : 0) in
    (_dl + _cl + uc + ud) & 0
  );

/// Performs one fold/loop step for epoll sweep in the resident daemon.
effect(mmap, net_tcp, close) fn gsd_ep_sweep_step(acc:int, s:int, mem:int) -> int =
  let cfd = buf_u64(mem + 73612352, s * 8) in
  cfd <= 0 ? acc : (
    let now_ms = buf_u64(mem, 73636944) in
    let last_ms = buf_u64(mem + 73628736, s * 8) in
    let rq = buf_u64(mem + 73620544, s * 8) in
    let idle_ms = rq > 0 ? 5000 : 250 in
    (now_ms > last_ms && (now_ms - last_ms) >= idle_ms) ? (
      let ep = buf_u64(mem, 73636928) in
      acc + gsd_ep_close_slot(mem, ep, s)
    ) : acc
  );

/// Accepts one incoming client connection and registers it in the epoll tracking table.
effect(mmap, net_tcp, clock_gettime, close) fn gsd_ep_accept_one(mem:int, ep:int, srv:int) -> int =
  let cfd = sys_accept(srv, 0, 0) in
  cfd < 0 ? 0 : (
    let s = iterate(gsd_ep_find_free_step, 1024, 0 - 1, mem) in
    s < 0 ? (sys_close(cfd) & 0) : (
      let tv = mem + 1920 in
      let ut = buf_set_u64(tv, 0, 0) + buf_set_u64(tv, 8, 50000) in
      let _so = sys_setsockopt(cfd, 1, 20, tv + (ut & 0), 16) in
      let _so2 = sys_setsockopt(cfd, 1, 21, tv + (_so & 0), 16) in
      let ev_add = mem + 73600000 in
      let ue = gsd_ep_put_ev(ev_add, 1, cfd) in
      let rc = sys_epoll_ctl(ep, 1, cfd, ev_add + ((_so2 + ue) & 0)) in
      rc < 0 ? (sys_close(cfd) & 0) : (
        let now_ms = gsd_ep_now_ms(mem) in
        let ka_n = buf_u64(mem, 1960) + 1 in
        let us = buf_set_u64(mem + 73612352, s * 8, cfd) +
                 buf_set_u64(mem + 73620544, s * 8, 0) +
                 buf_set_u64(mem + 73628736, s * 8, now_ms) +
                 buf_set_u64(mem + 73636992, s * 8, 0) +
                 buf_set_u64(mem, 1960, ka_n) +
                 gsd_max_u64(mem, 1968, ka_n) in
        1 + (us & 0)
      )
    )
  );

/// Finds the byte index of the first newline in a buffer, or -1 if absent.
effect(mmap) fn gsd_buf_find_nl_step(found:int, i:int, ptr:int) -> int =
  found >= 0 ? found : (((buf_byte(ptr, i) & 255) == 10) ? i : found);

/// Searches for the first newline byte within [ptr..ptr+len).
effect(mmap) fn gsd_find_nl(ptr:int, len:int) -> int =
  len <= 0 ? (0 - 1) : iterate(gsd_buf_find_nl_step, len, 0 - 1, ptr);

/// Copies one byte forward from src+i to dst+i (overlap-safe for dst <= src).
effect(mmap) fn gsd_slot_copy_step(acc:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 0) in
  let src = buf_u64(ctx, 8) in
  acc + (buf_set_byte(dst, i, buf_byte(src, i) & 255) & 0);

/// Copies len bytes forward using scratch context at mem+73645184 (overlap-safe for dst <= src).
effect(mmap) fn gsd_slot_copy(mem:int, dst:int, src:int, len:int) -> int =
  len <= 0 ? 0 : (
    let ctx = mem + 73645184 in
    let u = buf_set_u64(ctx, 0, dst) + buf_set_u64(ctx, 8, src) in
    iterate(gsd_slot_copy_step, len, 0, ctx + (u & 0))
  );

/// Drains one complete pipelined newline-delimited request from the active slot buffer.
effect(mmap, net_tcp, clock_gettime, fs_ro, fs_rw, read, write, close) fn gsd_ep_drain_step(acc:int, i:int, mem:int) -> int =
  acc != 0 ? acc : (
    let s = buf_u64(mem, 73636968) in
    let eof = buf_u64(mem, 73636976) in
    let fd = buf_u64(mem + 73612352, s * 8) in
    fd <= 0 ? (0 - 1) : (
      let sbuf = mem + 73645248 + (s * 1024) in
      let slen = buf_u64(mem + 73636992, s * 8) in
      slen <= 0 ? (eof != 0 ? (0 - 1) : 1) : (
        let nl = gsd_find_nl(sbuf, slen) in
        let flen = nl >= 0 ? (nl + 1) : (eof != 0 ? slen : (slen >= 512 ? 512 : 0)) in
        flen <= 0 ? 1 : (
          let flen_c = flen > 512 ? 512 : flen in
          let c0 = gsd_slot_copy(mem, mem + 2048, sbuf, flen_c) in
          let rem = slen - flen in
          let c1 = rem > 0 ? gsd_slot_copy(mem + (c0 & 0), sbuf, sbuf + flen, rem) : 0 in
          let ul = buf_set_u64(mem + 73636992 + (c1 & 0), s * 8, rem) in
          let is_q = gsd_is_query_cmd(mem + 2048 + (ul & 0), flen_c) in
          let w = gsd_dispatch_frame(mem + (ul & 0), fd, flen_c) in
          let rq = buf_u64(mem + 73620544, s * 8) + 1 in
          let ur = buf_set_u64(mem + 73620544, s * 8, rq) in
          (w <= 0 || rq >= 256 || (is_q == 1 && rem == 0)) ? ((0 - 1) + ((ur + i) & 0)) : (0 + ((ur + i) & 0))
        )
      )
    )
  );

/// Handles one ready epoll event entry for accept, buffered pipelined read, dispatch, or close.
effect(mmap, net_tcp, clock_gettime, fs_ro, fs_rw, read, write, close) fn gsd_ep_event_step(acc:int, idx:int, mem:int) -> int =
  let ep = buf_u64(mem, 73636928) in
  let srv = buf_u64(mem, 544) in
  let fd = gsd_ep_get_fd(mem + 73600064, idx) in
  fd == srv ? (acc + gsd_ep_accept_one(mem, ep, srv)) : (
    let s = gsd_ep_find_slot(mem, fd) in
    s < 0 ? acc : (
      let sbuf = mem + 73645248 + (s * 1024) in
      let slen0 = buf_u64(mem + 73636992, s * 8) in
      let slen = (slen0 < 0 || slen0 > 1024) ? 0 : slen0 in
      let avail = 1024 - slen in
      let nr = avail > 0 ? sys_read(fd, sbuf + slen, avail) : 0 in
      (nr <= 0 && slen <= 0) ? (acc + gsd_ep_close_slot(mem, ep, s)) : (
        let eof = nr == 0 ? 1 : 0 in
        let nslen = nr > 0 ? (slen + nr) : slen in
        let us = buf_set_u64(mem + 73636992, s * 8, nslen) +
                 buf_set_u64(mem, 73636968, s) +
                 buf_set_u64(mem, 73636976, eof) in
        let dr = iterate(gsd_ep_drain_step, 256, 0, mem + (us & 0)) in
        (dr < 0 || eof != 0) ? (acc + gsd_ep_close_slot(mem, ep, s)) : (
          let now_ms = gsd_ep_now_ms(mem) in
          let u = buf_set_u64(mem + 73628736, s * 8, now_ms) in
          acc + (u & 0)
        )
      )
    )
  );

/// Runs one iteration of the daemon epoll wait, event dispatch, and idle sweep loop.
effect(mmap, net_tcp, clock_gettime, fs_ro, fs_rw, read, write, close) fn gsd_ep_step(acc:int, i:int, mem:int) -> int =
  let ep = buf_u64(mem, 73636928) in
  let nev = sys_epoll_wait(ep, mem + 73600064, 1024, 50) in
  let d = nev > 0 ? iterate(gsd_ep_event_step, nev, 0, mem) : 0 in
  let now_ms = gsd_ep_now_ms(mem + (d & 0)) in
  let last_sw = buf_u64(mem, 73636960) in
  let sw = (last_sw == 0 || now_ms < last_sw || (now_ms - last_sw) >= 50) ? (
    let un = buf_set_u64(mem, 73636944, now_ms) + buf_set_u64(mem, 73636960, now_ms) in
    iterate(gsd_ep_sweep_step, 1024, 0, mem + (un & 0))
  ) : 0 in
  acc + ((d + sw + i) & 0);


/// Installs a SIGPIPE ignore signal handler so broken client sockets do not terminate the daemon.
effect(mmap, proc) fn gsd_ignore_sigpipe(act:int) -> int =
  let a = (buf_set_u64(act, 0, 1) + buf_set_u64(act, 8, 0) +
           buf_set_u64(act, 16, 0) + buf_set_u64(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

/// Copies remaining incomplete WAL bytes to the front of the read buffer.
effect(mmap) fn gsd_wal_copy_tail(rbuf:int, i:int, src_off:int) -> int =
  let u = buf_set_byte(rbuf, i, buf_byte(rbuf, src_off + i) & 255) in
  rbuf + (u & 0);

/// Replays one chunk of WAL records into in-memory state, carrying partial tail bytes.
effect(mmap, read) fn gsd_wal_replay_chunk(carry:int, i:int, mem:int) -> int =
  carry < 0 ? carry : (
    let rfd = buf_u64(mem, 1800) in let rbuf = mem + 4096 in let nr = sys_read(rfd, rbuf + carry, 56000 - carry) in
    nr <= 0 ? (0 - 1) : (
      let tot = carry + nr in let recs = tot / 32 in let consumed = recs * 32 in let rem = tot - consumed in
      let rm = recs > 0 ? iterate(gsd_replay_step, recs, mem, rbuf) : mem in let stopped = buf_u64(mem + (rm & 0), 1824) in
      stopped != 0 ? (0 - 1) : (
        let rt = rem > 0 ? iterate(gsd_wal_copy_tail, rem, rbuf, consumed) : rbuf in
        rem + ((rt + i) & 0)
      )
    )
  );

// --- Read-only offline --audit-wal CLI mode (GWL2 + CKP1, dual-key SHAKE256, zero writes) ---
// Arena slots:
//   [1872..1879] u64 audit_cur_ok
//   [1880..1887] u64 audit_prev_ok
//   [1888..1895] u64 audit_wal_bytes
//   [1896..1903] u64 audit_ckp_status (0=absent, 1=cur_ok, 2=prev_ok, 3=bad)
//   [1904..1911] u64 audit_wal_present (0=absent, 1=present)
//   [1912..1919] u64 audit_last_carry
/// Writes the literal /proc/self/cmdline path into the destination buffer.
effect(mmap) fn gsd_write_cmdline_path(dst:int) -> int =
  // "/proc/self/cmdline\0" (19 bytes)
  let p = gsd_emit_w8(dst, 0, 7310238724270485551) in let p = gsd_emit_w8(dst, p, 7596557092445447788) in let p = gsd_emit_pack8(dst, p, 25966, 2) in
  gsd_emit_b(dst, p, 0) & 0;

/// Checks whether the --audit-wal flag appears at offset i in the command-line buffer.
effect(mmap) fn gsd_is_audit_wal_at(buf:int, i:int) -> int =
  (buf_u64(buf, i) == 3275358709192142125 && gsd_c_get_u32_le(buf, i + 8) == 7102839) ? 1 : 0;

/// Performs one fold/loop step for command scan in the resident daemon.
effect(mmap) fn gsd_cmd_scan_step(found:int, i:int, mem:int) -> int =
  found == 1 ? 1 : (
    let buf = mem + 2048 in let n = buf_u64(mem, 1912) in
    (i + 13 > n) ? 0 : (
      (i == 0 || (buf_byte(buf, i - 1) & 255) == 0) ? gsd_is_audit_wal_at(buf, i) : 0
    )
  );

/// Reads /proc/self/cmdline and checks whether --audit-wal mode was requested.
effect(mmap, fs_ro, read, close) fn gsd_cmdline_has_audit_wal(mem:int) -> int =
  let pbuf = mem + 1408 in let u0 = gsd_write_cmdline_path(pbuf) in let fd = sys_openat(0 - 100, pbuf + (u0 & 0), 131072, 0) in
  fd < 0 ? 0 : (
    let buf = mem + 2048 in let nr = sys_read(fd, buf, 1023) in let cl = sys_close(fd) in
    nr <= 0 ? (cl & 0) : (
      let u1 = buf_set_byte(buf, nr, 0) in let u2 = buf_set_u64(mem, 1912, nr + 1 + (u1 & 0)) in let r = iterate(gsd_cmd_scan_step, nr, 0 + (u2 & 0), mem) in
      r + (cl & 0)
    )
  );

/// Performs one fold/loop step for audit WAL in the resident daemon.
effect(mmap) fn gsd_audit_wal_step(mem:int, i:int, rbuf:int) -> int =
  buf_u64(mem, 1824) != 0 ? (mem + (i & 0)) : (
    let off = i * 32 in let magic = gsd_c_get_u32_le(rbuf, off) in let ep = gsd_c_get_u32_le(rbuf, off + 4) in let sh = gsd_c_get_u32_le(rbuf, off + 8) in let resv = gsd_c_get_u32_le(rbuf, off + 12) in let val = buf_u64(rbuf, off + 16) in
    let chk = buf_u64(rbuf, off + 24) in let cur_ok = chk == gsd_wal_chk_k(mem, mem + 35717120, ep, sh, val) ? 1 : 0 in
    let prev_ok = (cur_ok == 0 && buf_u64(mem, 1840) == 1 && chk == gsd_wal_chk_k(mem, mem + 35717920, ep, sh, val)) ? 1 : 0 in
    let ok = (magic == 843863879 && resv == 0 && ep > 0 && (sh <= 63 || sh == 255) && (cur_ok == 1 || prev_ok == 1)) ? 1 : 0 in
    ok == 1 ? (
      let u = gsd_apply_rec(mem, ep, sh, val) in let rc = buf_set_u64(mem, 1848, buf_u64(mem, 1848) + 1) in
      let kc = cur_ok == 1
        ? buf_set_u64(mem, 1872, buf_u64(mem, 1872) + 1)
        : buf_set_u64(mem, 1880, buf_u64(mem, 1880) + 1) in
      mem + ((u + rc + kc) & 0)
    ) : (
      let st = buf_set_u64(mem, 1824, 1) in
      mem + (st & 0)
    )
  );

/// Validates one chunk of WAL records during offline audit, carrying partial tail bytes.
effect(mmap, read) fn gsd_wal_audit_chunk(carry:int, i:int, mem:int) -> int =
  carry < 0 ? carry : (
    let rfd = buf_u64(mem, 1800) in let rbuf = mem + 4096 in let nr = sys_read(rfd, rbuf + carry, 56000 - carry) in
    nr < 0 ? (let st = buf_set_u64(mem, 1824, 1) in (0 - 1) + (st & 0)) :
    nr == 0 ? (let uc = buf_set_u64(mem, 1912, carry) in (0 - 1) + (uc & 0)) : (
      let ub = buf_set_u64(mem, 1888, buf_u64(mem, 1888) + nr) in let tot = carry + nr + (ub & 0) in let recs = tot / 32 in let consumed = recs * 32 in
      let rem = tot - consumed in let rm = recs > 0 ? iterate(gsd_audit_wal_step, recs, mem, rbuf) : mem in let stopped = buf_u64(mem + (rm & 0), 1824) in
      stopped != 0 ? (let uc = buf_set_u64(mem, 1912, rem) in (0 - 1) + (uc & 0)) : (
        let rt = rem > 0 ? iterate(gsd_wal_copy_tail, rem, rbuf, consumed) : rbuf in
        rem + ((rt + i) & 0)
      )
    )
  );

/// Writes the structured FAIL prefix into the WAL audit output buffer.
effect(mmap) fn gsd_audit_emit_fail_prefix(out:int) -> int =
  // "AUDIT_WAL FAIL err=" (19 bytes)
  let p = gsd_emit_w8(out, 0, 4708336751050249537) in let p = gsd_emit_w8(out, p, 7286908074596900940) in let p = gsd_emit_pack8(out, p, 29298, 2) in
  gsd_emit_b(out, p, 61);

/// Formats key-value summary fields for a successful WAL audit result.
effect(mmap) fn gsd_audit_emit_ok_kv(mem:int, out:int) -> int =
  let cur_ok = buf_u64(mem, 1872) in let prev_ok = buf_u64(mem, 1880) in let mac_ok = cur_ok + prev_ok in let ckp_st = buf_u64(mem, 1896) in let wbytes = buf_u64(mem, 1888) in
  // "AUDIT_WAL OK epoch="
  let p = gsd_emit_w8(out, 0, 4708336751050249537) in let p = gsd_emit_w8(out, p, 8030029324978430028) in
  let p = gsd_emit_pack8(out, p, 4024419, 3) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 512)) in
  // " tx="
  let p = gsd_emit_pack8(out, p, 1031304224, 4) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 520)) in
  // " head="
  let p = gsd_emit_pack8(out, p, 67501340059680, 6) in let p = gsd_emit_hex16(mem, out, p, buf_u64(mem, 528)) in
  // " records="
  let p = gsd_emit_w8(out, p, 8314896634767307296) in let p = gsd_emit_pack8(out, p, 61, 1) in let p = gsd_emit_u64_dec(mem, out, p, buf_u64(mem, 1848)) in
  // " mac_ok="
  let p = gsd_emit_w8(out, p, 4425753514301549856) in let p = gsd_emit_u64_dec(mem, out, p, mac_ok) in
  // " cur_ok="
  let p = gsd_emit_w8(out, p, 4425753514554516256) in let p = gsd_emit_u64_dec(mem, out, p, cur_ok) in
  // " prev_ok="
  let p = gsd_emit_w8(out, p, 7741511246585950240) in let p = gsd_emit_pack8(out, p, 61, 1) in let p = gsd_emit_u64_dec(mem, out, p, prev_ok) in
  // " ckp_ok="
  let p = gsd_emit_w8(out, p, 4425753514520306464) in let p = gsd_emit_u64_dec(mem, out, p, ckp_st) in
  // " wal_bytes="
  let p = gsd_emit_w8(out, p, 8392847542561371936) in let p = gsd_emit_pack8(out, p, 4027237, 3) in let p = gsd_emit_u64_dec(mem, out, p, wbytes) in
  gsd_emit_b(out, p, 10);

/// Emits a structured WAL audit error message with code and rc, then exits.
effect(mmap, fs_ro, read, write, close, exit_group) fn gsd_audit_fail(out:int, code:int, rc:int) -> int =
  let p = gsd_audit_emit_fail_prefix(out) in
  // code: 1=missing_key, 2=bad_ckp, 3=bad_wal, 4=truncated_wal, 5=no_state
  let p = code == 1 ? (
    let p = gsd_emit_b(out, p, 109) in let p = gsd_emit_b(out, p, 105) in let p = gsd_emit_b(out, p, 115) in let p = gsd_emit_b(out, p, 115) in let p = gsd_emit_b(out, p, 105) in let p = gsd_emit_b(out, p, 110) in
    let p = gsd_emit_b(out, p, 103) in let p = gsd_emit_b(out, p, 95) in let p = gsd_emit_b(out, p, 107) in let p = gsd_emit_b(out, p, 101) in
    gsd_emit_b(out, p, 121)
  ) : code == 2 ? (
    let p = gsd_emit_b(out, p, 98) in let p = gsd_emit_b(out, p, 97) in let p = gsd_emit_b(out, p, 100) in let p = gsd_emit_b(out, p, 95) in let p = gsd_emit_b(out, p, 99) in let p = gsd_emit_b(out, p, 107) in
    gsd_emit_b(out, p, 112)
  ) : code == 3 ? (
    let p = gsd_emit_b(out, p, 98) in let p = gsd_emit_b(out, p, 97) in let p = gsd_emit_b(out, p, 100) in let p = gsd_emit_b(out, p, 95) in let p = gsd_emit_b(out, p, 119) in let p = gsd_emit_b(out, p, 97) in
    gsd_emit_b(out, p, 108)
  ) : code == 4 ? (
    let p = gsd_emit_b(out, p, 116) in let p = gsd_emit_b(out, p, 114) in let p = gsd_emit_b(out, p, 117) in let p = gsd_emit_b(out, p, 110) in let p = gsd_emit_b(out, p, 99) in let p = gsd_emit_b(out, p, 97) in
    let p = gsd_emit_b(out, p, 116) in let p = gsd_emit_b(out, p, 101) in let p = gsd_emit_b(out, p, 100) in let p = gsd_emit_b(out, p, 95) in let p = gsd_emit_b(out, p, 119) in let p = gsd_emit_b(out, p, 97) in
    gsd_emit_b(out, p, 108)
  ) : (
    let p = gsd_emit_b(out, p, 110) in let p = gsd_emit_b(out, p, 111) in let p = gsd_emit_b(out, p, 95) in let p = gsd_emit_b(out, p, 115) in let p = gsd_emit_b(out, p, 116) in let p = gsd_emit_b(out, p, 97) in
    let p = gsd_emit_b(out, p, 116) in gsd_emit_b(out, p, 101)
  ) in
  let p = gsd_emit_b(out, p, 10) in let w = sys_write(1, out, p) in
  sys_exit(rc + (w & 0));

/// Loads the daemon checkpoint file into memory for offline WAL audit verification.
effect(mmap, fs_ro, read, close) fn gsd_audit_load_ckp(mem:int) -> int =
  let ckp_path = mem + 35718528 in let ckp = mem + 35717952 in let fd = sys_openat(0 - 100, ckp_path, 131072, 0) in
  fd < 0 ? buf_set_u64(mem, 1896, 0) : (
    let nr = sys_read(fd, ckp, 553) in let cl = sys_close(fd) in
    nr != 552 ? buf_set_u64(mem, 1896, 3) + (cl & 0) : (
      let magic = gsd_c_get_u32_le(ckp, 0) in let ver = gsd_c_get_u32_le(ckp, 4) in let mac = buf_u64(ckp, 544) in let m_cur = gsd_ckp_mac_k(mem, mem + 35717120, ckp) in
      let prev_loaded = buf_u64(mem, 1840) in let m_prev = prev_loaded == 1 ? gsd_ckp_mac_k(mem, mem + 35717920, ckp) : 0 in
      let ckp_st = (magic == 827345731 && ver == 1) ? (
        mac == m_cur ? 1 : (prev_loaded == 1 && mac == m_prev) ? 2 : 3
      ) : 3 in
      (ckp_st == 1 || ckp_st == 2) ? (
        let u_ep = buf_set_u64(mem, 512, buf_u64(ckp, 8)) in let u_tx = buf_set_u64(mem, 520, buf_u64(ckp, 16)) in let u_hd = buf_set_u64(mem, 528, buf_u64(ckp, 24)) in
        let u_sh = iterate(gsd_ckp_copy_to, 64, mem + ((u_ep + u_tx + u_hd) & 0), ckp + 32) in
        buf_set_u64(mem + (u_sh & 0), 1896, ckp_st) + (cl & 0)
      ) : buf_set_u64(mem, 1896, 3) + (cl & 0)
    )
  );

/// Audits checkpoint and WAL integrity in offline mode and prints structured status output.
effect(mmap, fs_ro, read, write, close, exit_group) fn gsd_audit_wal_mode(mem:int) -> int =
  let out = mem + 61440 in
  let z = iterate(gsd_st_zero_step, 6, 0, mem + 1872) + buf_set_u64(mem, 1824, 0) in
  buf_u64(mem + (z & 0), 1832) == 0 ? gsd_audit_fail(out, 1, 2) : (
    let u_ck = gsd_audit_load_ckp(mem) in let ckp_st = buf_u64(mem + (u_ck & 0), 1896) in
    ckp_st == 3 ? gsd_audit_fail(out, 2, 3) : (
      let rfd = sys_openat(0 - 100, mem + 1344, 131072, 0) in
      let w_done = rfd < 0 ? buf_set_u64(mem, 1904, 0) : (
        let u_wp = buf_set_u64(mem, 1904, 1) in let u_rfd = buf_set_u64(mem, 1800, rfd + (u_wp & 0)) in let rr = iterate(gsd_wal_audit_chunk, 4096, 0, mem + (u_rfd & 0)) in let rc = sys_close(rfd) in
        (rr + rc) & 0
      ) in
      let stopped = buf_u64(mem + (w_done & 0), 1824) in let carry = buf_u64(mem, 1912) in
      stopped != 0 ? gsd_audit_fail(out, 3, 4) :
      carry != 0 ? gsd_audit_fail(out, 4, 5) :
      (ckp_st == 0 && buf_u64(mem, 1904) == 0) ? gsd_audit_fail(out, 5, 6) : (
        let h0 = gsd_recompute_head(mem) in let len = gsd_audit_emit_ok_kv(mem + (h0 & 0), out) in let w = sys_write(1, out, len) in
        sys_exit(0 + (w & 0))
      )
    )
  );


// --- Native zero-libc systemd socket activation (LISTEN_FDS=1 -> FD 3) ---
/// Writes the literal /proc/self/environ path into the destination buffer.
effect(mmap) fn gsd_write_environ_path(dst:int) -> int =
  // "/proc/self/environ\0" (19 bytes)
  let p = gsd_emit_w8(dst, 0, 7310238724270485551) in let p = gsd_emit_w8(dst, p, 8244250809394488940) in let p = gsd_emit_pack8(dst, p, 28271, 2) in
  gsd_emit_b(dst, p, 0) & 0;

/// Checks whether the LISTEN_FDS= token appears at offset i in the environment buffer.
effect(mmap) fn gsd_is_listen_fds_at(buf:int, i:int) -> int =
  (buf_u64(buf, i) == 5070857765116922188 &&
   (gsd_c_get_u32_le(buf, i + 8) & 16777215) == 4019012 &&
   (buf_byte(buf, i + 11) & 255) >= 49 &&
   (buf_byte(buf, i + 11) & 255) <= 57 &&
   (buf_byte(buf, i + 12) & 255) == 0) ? 1 : 0;

/// Performs one fold/loop step for environment scan in the resident daemon.
effect(mmap) fn gsd_env_scan_step(found:int, i:int, mem:int) -> int =
  found == 1 ? 1 : (
    let buf = mem + 4096 in let n = buf_u64(mem, 1912) in
    (i + 12 > n) ? 0 : (
      (i == 0 || (buf_byte(buf, i - 1) & 255) == 0) ? gsd_is_listen_fds_at(buf, i) : 0
    )
  );

/// Inspects /proc/self/environ for systemd socket activation LISTEN_FDS and returns the active fd.
effect(mmap, fs_ro, read, close) fn gsd_detect_listen_fd(mem:int) -> int =
  let pbuf = mem + 1408 in let u0 = gsd_write_environ_path(pbuf) in let fd = sys_openat(0 - 100, pbuf + (u0 & 0), 131072, 0) in
  fd < 0 ? (0 - 1) : (
    let buf = mem + 4096 in let nr = sys_read(fd, buf, 55999) in let cl = sys_close(fd) in
    nr <= 0 ? ((0 - 1) + (cl & 0)) : (
      let u1 = buf_set_byte(buf, nr, 0) in let u2 = buf_set_u64(mem, 1912, nr + 1 + (u1 & 0)) in let found = iterate(gsd_env_scan_step, nr, 0 + (u2 & 0), mem) in
      (found == 1 ? 3 : (0 - 1)) + (cl & 0)
    )
  );

// --- Offline zero-I/O --selftest CLI mode (GSATLS1, SHAKE256, CLOCK_MONOTONIC, 7 hists, dblbuf gen) ---
/// Checks whether the --selftest flag appears at offset i in the command-line buffer.
effect(mmap) fn gsd_is_selftest_at(buf:int, i:int) -> int =
  (buf_u64(buf, i) == 7310580710873705773 &&
   (gsd_c_get_u32_le(buf, i + 8) & 16777215) == 29811) ? 1 : 0;

/// Performs one fold/loop step for self-test scan in the resident daemon.
effect(mmap) fn gsd_st_scan_step(found:int, i:int, mem:int) -> int =
  found == 1 ? 1 : (
    let buf = mem + 2048 in let n = buf_u64(mem, 1912) in
    (i + 11 > n) ? 0 : (
      (i == 0 || (buf_byte(buf, i - 1) & 255) == 0) ? gsd_is_selftest_at(buf, i) : 0
    )
  );

/// Scans one byte offset in /proc/self/cmdline for any unrecognized argv[1..] token (flags or positional).
effect(mmap) fn gsd_unk_flag_scan_step(found:int, i:int, mem:int) -> int =
  found == 1 ? 1 : (
    let buf = mem + 2048 in let n = buf_u64(mem, 1912) in
    (i > 0 && i + 1 < n && (buf_byte(buf, i - 1) & 255) == 0) ? (
      (gsd_is_selftest_at(buf, i) == 1 || gsd_is_audit_wal_at(buf, i) == 1) ? 0 : 1
    ) : 0
  );

/// Reads /proc/self/cmdline and returns 1 if any unrecognized flag or positional argument is present.
effect(mmap, fs_ro, read, close) fn gsd_cmdline_has_unknown_flag(mem:int) -> int =
  let pbuf = mem + 1408 in let u0 = gsd_write_cmdline_path(pbuf) in let fd = sys_openat(0 - 100, pbuf + (u0 & 0), 131072, 0) in
  fd < 0 ? 0 : (
    let buf = mem + 2048 in let nr = sys_read(fd, buf, 1023) in let cl = sys_close(fd) in
    nr <= 0 ? (cl & 0) : (
      let u1 = buf_set_byte(buf, nr, 0) in let u2 = buf_set_u64(mem, 1912, nr + 1 + (u1 & 0)) in
      let r = iterate(gsd_unk_flag_scan_step, nr, 0 + (u2 & 0), mem) in
      r + (cl & 0)
    )
  );

/// Writes CLI usage to stderr and exits with code 2 without touching the live socket.
effect(write, exit_group) fn gsd_usage_exit() -> int =
  let w = sys_write(2, "ERR: usage: gsd_resident.elf [--selftest | --audit-wal]\n", 56) in
  sys_exit(2 + (w & 0));

/// Reads /proc/self/cmdline and checks whether --selftest mode was requested.
effect(mmap, fs_ro, read, close) fn gsd_cmdline_has_selftest(mem:int) -> int =
  let pbuf = mem + 1408 in let u0 = gsd_write_cmdline_path(pbuf) in let fd = sys_openat(0 - 100, pbuf + (u0 & 0), 131072, 0) in
  fd < 0 ? 0 : (
    let buf = mem + 2048 in let nr = sys_read(fd, buf, 1023) in let cl = sys_close(fd) in
    nr <= 0 ? (cl & 0) : (
      let u1 = buf_set_byte(buf, nr, 0) in let u2 = buf_set_u64(mem, 1912, nr + 1 + (u1 & 0)) in let r = iterate(gsd_st_scan_step, nr, 0 + (u2 & 0), mem) in
      r + (cl & 0)
    )
  );

/// Performs one fold/loop step for self-test zero in the resident daemon.
effect(mmap) fn gsd_st_zero_step(acc:int, i:int, base:int) -> int = acc + (buf_set_u64(base, i * 8, 0) & 0);

/// Self-test check verifying the GSATLS1 binary atlas header magic and layout.
effect(mmap) fn gsd_st_gsatls1(mem:int) -> int =
  let hdr = mem + 61440 in let z = iterate(gsd_st_zero_step, 16, 0, hdr) in let u0 = buf_set_u64(hdr + (z & 0), 0, 13883861155009351) in let u1 = buf_set_u64(hdr, 8, 4) in
  let u2 = buf_set_u64(hdr, 16, 636446989) in let u3 = buf_set_u64(hdr, 88, 10403664) in
  let us = buf_set_u64(hdr, 104, 1111111) + buf_set_u64(hdr, 112, 2222222) in
  let c0 = gsd_atlas_hdr_chk(hdr + ((u0 + u1 + u2 + u3 + us) & 0)) in let c1 = gsd_atlas_hdr_chk(hdr) in
  let u4 = buf_set_u64(hdr, 16, 636446990) in let c2 = gsd_atlas_hdr_chk(hdr + (u4 & 0)) in
  let u5 = buf_set_u64(hdr, 16, 636446989) + buf_set_u64(hdr, 104, 1111112) in let c3 = gsd_atlas_hdr_chk(hdr + (u5 & 0)) in
  let u6 = buf_set_u64(hdr, 104, 1111111) + buf_set_u64(hdr, 112, 2222223) in let c4 = gsd_atlas_hdr_chk(hdr + (u6 & 0)) in
  (c0 != 0 && c0 == c1 && c2 != c0 && c3 != c0 && c4 != c0) ? 1 : 0;

/// Self-test check verifying SHAKE256 digest computation against expected output.
effect(mmap) fn gsd_st_shake256(mem:int) -> int =
  let key = mem + 61600 in let ckp = mem + 62000 in let z0 = iterate(gsd_st_zero_step, 4, 0, key) in let u0 = buf_set_u64(key + (z0 & 0), 0, 11400714819323198485) in
  let u1 = buf_set_u64(key, 8, 14029467366897019727) in let u2 = buf_set_u64(key, 16, 1609587929392839161) in
  let u3 = buf_set_u64(key, 24, 9650029242287828579) in let m0 = gsd_wal_chk_k(mem + ((u0 + u1 + u2 + u3) & 0), key, 7, 42, 123456) in
  let m1 = gsd_wal_chk_k(mem, key, 7, 42, 123456) in let m2 = gsd_wal_chk_k(mem, key, 7, 42, 123457) in let zc = iterate(gsd_st_zero_step, 68, 0, ckp) in let uc = buf_set_u64(ckp + (zc & 0), 0, 827345731) in
  let k0 = gsd_ckp_mac_k(mem + (uc & 0), key, ckp) in let k1 = gsd_ckp_mac_k(mem, key, ckp) in let u4 = buf_set_u64(ckp, 16, 1) in let k2 = gsd_ckp_mac_k(mem + (u4 & 0), key, ckp) in
  let uk = buf_set_u64(key, 0, buf_u64(key, 0) ^ 1) in let m3 = gsd_wal_chk_k(mem + (uk & 0), key, 7, 42, 123456) in
  (m0 != 0 && m0 == m1 && m2 != m0 && m3 != m0 && k0 != 0 && k0 == k1 && k2 != k0) ? 1 : 0;

/// Self-test check verifying monotonic clock_gettime reads succeed and advance.
effect(mmap, clock_gettime) fn gsd_st_clock(mem:int) -> int =
  let t0 = gsd_now_ns(mem, 34603072) in let t1 = gsd_now_ns(mem, 34603088) in
  (t0 > 0 && t1 >= t0) ? 1 : 0;

/// Performs one fold/loop step for self-test histogram sum in the resident daemon.
effect(mmap) fn gsd_st_hist_sum_step(acc:int, i:int, base:int) -> int = acc + buf_u64(base, i * 8);

/// Performs one fold/loop step for self-test histogram fill in the resident daemon.
effect(mmap, clock_gettime) fn gsd_st_hist_fill_step(acc:int, i:int, mem:int) -> int =
  let base = 34603104 + (i * 32) in let t_now = gsd_now_ns(mem, 34603072) in let r0 = gsd_hist_rec(mem, base, t_now) in let r1 = gsd_hist_rec(mem + (r0 & 0), base, t_now - 200000) in
  let r2 = gsd_hist_rec(mem + (r1 & 0), base, t_now - 800000) in let r3 = gsd_hist_rec(mem + (r2 & 0), base, t_now - 3000000) in
  acc + (r3 & 0);

/// Self-test check verifying 7-bucket latency histogram updates and summation.
effect(mmap, clock_gettime) fn gsd_st_hist7(mem:int) -> int =
  let zr0 = gsd_hist_reset_all(mem) in let fl = iterate(gsd_st_hist_fill_step, 7, 0 + (zr0 & 0), mem) in
  let s1 = iterate(gsd_st_hist_sum_step, 28, 0 + (fl & 0), mem + 34603104) in let zr1 = gsd_hist_reset_all(mem + (s1 & 0)) in let s2 = iterate(gsd_st_hist_sum_step, 28, 0 + (zr1 & 0), mem + 34603104) in
  (s1 == 28 && s2 == 0) ? 1 : 0;

/// Self-test check verifying atomic double-buffer slot switching behavior.
effect(mmap) fn gsd_st_dblbuf(mem:int) -> int =
  let u0 = buf_set_u64(mem, 1984, 0) in let u1 = iterate(gsd_st_zero_step, 8, 0 + (u0 & 0), mem + 34603008) in let g1 = gsd_meta_publish(mem + (u1 & 0), 101, 202) in let b1 = gsd_meta_read_base(mem) in
  let ok1 = (g1 == 2 && buf_u64(b1, 0) == 2 && buf_u64(b1, 8) == gsd_ver31(101, 202)) ? 1 : 0 in let g2 = gsd_meta_publish(mem, 303, 404) in let b2 = gsd_meta_read_base(mem) in
  let ok2 = (g2 == 4 && buf_u64(b2, 0) == 4 && buf_u64(b2, 8) == gsd_ver31(303, 404)) ? 1 : 0 in let g3 = gsd_meta_publish(mem, 505, 606) in let b3 = gsd_meta_read_base(mem) in
  let ok3 = (g3 == 6 && buf_u64(b3, 0) == 6 && buf_u64(b3, 8) == gsd_ver31(505, 606)) ? 1 : 0 in let u_odd = buf_set_u64(mem, 1984, 7) in let b4 = gsd_meta_read_base(mem + (u_odd & 0)) in
  let ok4 = (buf_u64(b4, 0) == 6 && buf_u64(b4, 8) == gsd_ver31(505, 606)) ? 1 : 0 in let ur = buf_set_u64(mem, 1984, 0) in
  (ok1 + ok2 + ok3 + ok4 == 4 ? 1 : 0) + (ur & 0);

/// Checks whether two byte ranges [s1, e1) and [s2, e2) are disjoint within limit.
effect(mmap) fn gsd_st_disjoint(s1:int, e1:int, s2:int, e2:int, lim:int) -> int =
  (s1 >= 0 && s1 < e1 && e1 <= lim && s2 >= 0 && s2 < e2 && e2 <= lim && (e1 <= s2 || e2 <= s1)) ? 1 : 0;

/// Self-test check verifying all daemon arena buffer regions remain strictly disjoint.
effect(mmap) fn gsd_st_arena_guard(mem:int) -> int =
  let lim = 75644928 in
  let r0 = (gsd_st_disjoint(0, 512, 512, 2048, lim) &
            gsd_st_disjoint(512, 2048, 2048, 3072, lim) &
            gsd_st_disjoint(2048, 3072, 4096, 65536, lim) &
            gsd_st_disjoint(4096, 65536, 65536, 262144, lim) &
            gsd_st_disjoint(65536, 262144, 262144, 8388608, lim) &
            gsd_st_disjoint(262144, 8388608, 8388608, 9437184, lim) &
            gsd_st_disjoint(8388608, 9437184, 16737280, 16868352, lim) &
            gsd_st_disjoint(16737280, 16868352, 34603008, 34603072, lim) &
            gsd_st_disjoint(34603008, 34603072, 35717120, 35718720, lim)) in
  let r1 = (gsd_st_disjoint(35717120, 35718720, 35718720, 52495936, lim) &
            gsd_st_disjoint(52495936, 54593088, 54593088, 56690240, lim) &
            gsd_st_disjoint(56690240, 73467456, 73500000, 73565536, lim) & gsd_st_disjoint(73500000, 73565536, 73600000, 74693824, lim) & gsd_st_disjoint(73600000, 74693824, 75497000, 75497472, lim) & gsd_st_disjoint(75497000, 75497472, 75497472, 75513856, lim) &
            gsd_st_disjoint(75497472, 75513856, 75513856, 75530272, lim) &
            gsd_st_disjoint(75513856, 75530272, 75530272, 75530368, lim) &
            gsd_st_disjoint(75530368, 75595968, 75595968, 75628544, lim) &
            gsd_st_disjoint(75595968, 75628544, 75628544, 75632640, lim) &
            gsd_st_disjoint(75628544, 75632640, 75632640, 75644928, lim) &
            gsd_st_disjoint(75497472, 75513856, 75632640, 75644928, lim)) in
  // CLI full \0-termination fail-closed guard on scratch buffer
  let b = mem + 61440 in
  let u0 = gsd_emit_w8(b, 0, 7310580710873705773) in // "--selfte"
  let u1 = gsd_emit_pack8(b, u0, 29811, 2) in              // "st"
  let u2 = buf_set_byte(b, u1, 0) in                       // "\0"
  let ok_st1 = gsd_is_selftest_at(b + (u2 & 0), 0) in
  let u3 = buf_set_byte(b, u1, 88) in                      // "X"
  let u4 = buf_set_byte(b, u1 + 1, 0) in let ok_st0 = gsd_is_selftest_at(b + ((u3 + u4) & 0), 0) == 0 ? 1 : 0 in
  let p0 = gsd_emit_w8(b, 0, 3275358709192142125) in // "--audit-"
  let p1 = gsd_emit_pack8(b, p0, 7102839, 3) in            // "wal"
  let p2 = buf_set_byte(b, p1, 0) in let ok_aw1 = gsd_is_audit_wal_at(b + (p2 & 0), 0) in let p3 = buf_set_byte(b, p1, 88) in let p4 = buf_set_byte(b, p1 + 1, 0) in
  let ok_aw0 = gsd_is_audit_wal_at(b + ((p3 + p4) & 0), 0) == 0 ? 1 : 0 in
  let l0 = gsd_emit_w8(b, 0, 5070857765116922188) in // "LISTEN_F"
  let l1 = gsd_emit_pack8(b, l0, 826102596, 4) in          // "DS=1"
  let l2 = buf_set_byte(b, l1, 0) in let ok_lf1 = gsd_is_listen_fds_at(b + (l2 & 0), 0) in
  let l3 = buf_set_byte(b, l1, 48) in                      // "0" -> "LISTEN_FDS=10"
  let l4 = buf_set_byte(b, l1 + 1, 0) in let ok_lf0 = gsd_is_listen_fds_at(b + ((l3 + l4) & 0), 0) == 0 ? 1 : 0 in
  (r0 == 1 && r1 == 1 && ok_st1 == 1 && ok_st0 == 1 && ok_aw1 == 1 && ok_aw0 == 1 && ok_lf1 == 1 && ok_lf0 == 1) ? 1 : 0;

/// Self-test check verifying stat fingerprint caching and invalidation logic.
effect(mmap) fn gsd_st_stat_cache(mem:int) -> int =
  let ent = mem + 62800 in let st = mem + 62864 in
  let z = iterate(gsd_st_zero_step, 4, 0, ent) + iterate(gsd_st_zero_step, 18, 0, st) in
  let u0 = buf_set_u64(st + (z & 0), 48, 3678948) + buf_set_u64(st, 88, 1766784000) + buf_set_u64(st, 96, 123456789) in
  let m_empty = gsd_stat_meta_match(ent + (u0 & 0), st) in
  let u1 = buf_set_u64(ent, 0, 3678948) + buf_set_u64(ent, 8, 1766784000) + buf_set_u64(ent, 16, 123456789) + buf_set_u64(ent, 24, 999888777) in
  let m_hit = gsd_stat_meta_match(ent + (u1 & 0), st) in
  let m_sz = (buf_set_u64(st, 48, 3678949) & 0) + gsd_stat_meta_match(ent, st) in
  let m_ms = (buf_set_u64(st, 48, 3678948) & 0) + (buf_set_u64(st, 88, 1766784001) & 0) + gsd_stat_meta_match(ent, st) in
  let m_mn = (buf_set_u64(st, 88, 1766784000) & 0) + (buf_set_u64(st, 96, 123456790) & 0) + gsd_stat_meta_match(ent, st) in
  let ok_d = (gsd_save_needed(0) == 0 && gsd_save_needed(1) == 0 && gsd_save_needed(2) == 1 && gsd_save_needed(4) == 1 && gsd_save_needed(6) == 1) ? 1 : 0 in
  (m_empty == 0 && m_hit == 1 && m_sz == 0 && m_ms == 0 && m_mn == 0 && ok_d == 1) ? 1 : 0;

/// Self-test check verifying symbol delta computation and lookup invariants.
effect(mmap) fn gsd_st_sym_delta(mem:int) -> int =
  let ob = mem + 63104 in let nb = mem + 63232 in
  // old: "a\tb\n" (4 B)  new: "a\tb\nc\td\n" (8 B)
  let u0 = gsd_emit_pack8(ob, 0, 174197089, 4) in
  let u1 = gsd_emit_pack8(nb, 0, 174197089, 4) + gsd_emit_pack8(nb, 4, 174328163, 4) in
  let ok_hit = gsd_sym_is_append(mem + ((u0 + u1) & 0), ob, 4, nb, 8) in
  let ok_shrk = gsd_sym_is_append(mem, nb, 8, ob, 4) in
  let ok_nonl = gsd_sym_is_append(mem, ob, 3, nb, 8) in
  let ud = buf_set_byte(nb, 0, 120) in // mutate byte 0 -> 'x'
  let ok_div = gsd_sym_is_append(mem + (ud & 0), ob, 4, nb, 8) in
  (ok_hit == 1 && ok_shrk == 0 && ok_nonl == 0 && ok_div == 0) ? 1 : 0;

/// Self-test check verifying Unix/TCP socket protocol and buffer contract constants.
effect(mmap) fn gsd_st_sock_contract(mem:int) -> int =
  let b = mem + 63360 in let u = gsd_write_sock_path(b) in let n = 21 + (u & 0) in
  let ok = (n == 21 && (buf_byte(b, 21) & 255) == 0 && (buf_byte(b, 0) & 255) == 47 && (buf_byte(b, 20) & 255) == 107) ? 1 : 0 in
  ok;

/// Self-test check verifying trigram chunk indexing and search behavior.
effect(mmap) fn gsd_st_tri_chunk(mem:int) -> int =
  let bm = mem + 16737280 in
  let ha = gsd_tri_hash(97, 98, 99) << 3 in let hb = gsd_tri_hash(120, 121, 122) << 3 in
  let sa = buf_u64(bm, ha) in let sb = buf_u64(bm, hb) in
  let u0 = buf_set_u64(bm, ha, 1) + buf_set_u64(bm, hb, 2) in
  let ma = gsd_tri_mask(mem + (u0 & 0), 97, 98, 99) in let mb = gsd_tri_mask(mem, 120, 121, 122) in
  let ok_hit = ((ma & 1) == 1 && (mb & 2) == 2) ? 1 : 0 in
  let ok_cross = (ma & mb) == 0 ? 1 : 0 in
  let ok_cbit = (gsd_tri_cbit(0) == 1 && gsd_tri_cbit(131072) == 2) ? 1 : 0 in
  let ur = buf_set_u64(bm, ha, sa) + buf_set_u64(bm, hb, sb) in
  (ok_hit == 1 && ok_cross == 1 && ok_cbit == 1 ? 1 : 0) + (ur & 0);


/// Performs one fold/loop step for self-test check substring in the resident daemon.
effect(mmap) fn gsd_st_has_sub_step(found:int, i:int, mem:int) -> int =
  found != 0 ? found : (
    let tx = mem + 4096 in let b0 = buf_u64(mem, 864) in let b1 = buf_u64(mem, 872) in
    let b2 = buf_u64(mem, 880) in let b3 = buf_u64(mem, 888) in
    ((buf_byte(tx, i) & 255) == b0 && (buf_byte(tx, i + 1) & 255) == b1 &&
     (buf_byte(tx, i + 2) & 255) == b2 && (buf_byte(tx, i + 3) & 255) == b3) ? 1 : 0
  );

/// Checks whether the 4-byte sequence (b0, b1, b2, b3) occurs in the buffer slice.
effect(mmap) fn gsd_st_has4(mem:int, len:int, b0:int, b1:int, b2:int, b3:int) -> int =
  len < 4 ? 0 : (
    let u = buf_set_u64(mem, 864, b0) + buf_set_u64(mem, 872, b1) + buf_set_u64(mem, 880, b2) + buf_set_u64(mem, 888, b3) in
    iterate(gsd_st_has_sub_step, len - 3, 0 + (u & 0), mem)
  );

/// Performs one fold/loop step for self-test fill x in the resident daemon.
effect(mmap) fn gsd_st_fill_x_step(acc:int, i:int, ptr:int) -> int =
  acc + (buf_set_byte(ptr, i, 120) & 0);

/// Self-test check verifying atlas brief formatting and error path responses.
effect(mmap) fn gsd_st_brief(mem:int) -> int =
  let rx = mem + 2048 in
  let sav_bl = buf_u64(mem, 560) in let sav_cl = buf_u64(mem, 600) in
  let u_clr = buf_set_u64(mem, 560, 0) + buf_set_u64(mem, 600, 0) in
  let p = 0 in
  let p = gsd_emit_w8(rx, p, 5927404870755439681) in
  let p = gsd_emit_pack8(rx, p, 4605257, 3) in
  let ok_exact1 = gsd_is_brief_cmd(rx + ((u_clr + p) & 0), 11) in
  let u_x = buf_set_byte(rx, 11, 88) in
  let ok_exact0 = gsd_is_brief_cmd(rx + (u_x & 0), 12) == 0 ? 1 : 0 in
  let ok_boot_x = gsd_is_boot_cmd(rx, 12) == 0 ? 1 : 0 in
  let u_bt = buf_set_byte(rx, 7, 79) + buf_set_byte(rx, 8, 79) + buf_set_byte(rx, 9, 84) in
  let ok_boot0 = gsd_is_brief_cmd(rx + (u_bt & 0), 10) == 0 ? 1 : 0 in
  let ok_boot1 = gsd_is_boot_cmd(rx, 10) in
  let pe = 0 in
  let pe = gsd_emit_w8(rx, pe, 5927404870755439681) in
  let pe = gsd_emit_pack8(rx, pe, 172377417, 4) in
  let le = gsd_atlas_brief(mem, pe) in
  let ok_empty = (le > 20 && gsd_st_has4(mem, le, 69, 82, 82, 32) == 1 && gsd_st_has4(mem, le, 102, 105, 120, 61) == 1) ? 1 : 0 in
  let pl = 0 in
  let pl = gsd_emit_w8(rx, pl, 5927404870755439681) in
  let pl = gsd_emit_pack8(rx, pl, 541476169, 4) in
  let ul = iterate(gsd_st_fill_x_step, 129, 0, rx + pl) in
  let ll = gsd_atlas_brief(mem, pl + 129 + (ul & 0)) in
  let ok_long = (ll > 20 && gsd_st_has4(mem, ll, 69, 82, 82, 32) == 1 && gsd_st_has4(mem, ll, 108, 111, 110, 103) == 1) ? 1 : 0 in
  let pv = 0 in
  let pv = gsd_emit_w8(rx, pv, 5927404870755439681) in
  let pv = gsd_emit_w8(rx, pv, 6879946045707928905) in
  let pv = gsd_emit_pack8(rx, pv, 2935118161211246, 7) in
  let lv = gsd_atlas_brief(mem, pv) in
  let ok_val = (lv > 80 && lv <= 3584 &&
                gsd_st_has4(mem, lv, 66, 82, 73, 69) == 1 &&
                gsd_st_has4(mem, lv, 77, 65, 84, 67) == 1 &&
                gsd_st_has4(mem, lv, 80, 82, 79, 84) == 1 &&
                gsd_st_has4(mem, lv, 86, 69, 82, 73) == 1 &&
                gsd_st_has4(mem, lv, 35, 56, 32, 40) == 1) ? 1 : 0 in
  let ur = buf_set_u64(mem, 560, sav_bl) + buf_set_u64(mem, 600, sav_cl) in
  (ok_exact1 == 1 && ok_exact0 == 1 && ok_boot_x == 1 && ok_boot0 == 1 && ok_boot1 == 1 && ok_empty == 1 && ok_long == 1 && ok_val == 1 ? 1 : 0) + (ur & 0);


/// Selftest guard for strict ATLAS_* delimiters, 3-part errors, and ATLAS_SWARM_READY (10-col, strict 6-col, fail-closed malformed).
effect(mmap) fn gsd_st_swarm_ready(mem:int) -> int =
  let rx = mem + 2048 in let rb = mem + 131072 in let tx = mem + 4096 in
  let sav_rl = buf_u64(mem, 568) in
  let pr = 0 in
  let pr = gsd_emit_w8(rx, pr, 5715735688269026369) in
  let pr = gsd_emit_pack8(rx, pr, 344692966465, 5) in
  let ok_rm1 = gsd_is_roadmap_cmd(rx, 13) in
  let u_rmx = buf_set_byte(rx, 13, 88) in
  let ok_rm0 = gsd_is_roadmap_cmd(rx + (u_rmx & 0), 14) == 0 ? 1 : 0 in
  let pv = 0 in
  let pv = gsd_emit_w8(rx, pv, 4996285647796589633) in
  let pv = gsd_emit_pack8(rx, pv, 336337654610, 5) in
  let ok_v1 = gsd_is_ver_cmd(rx, 13) in
  let u_vx = buf_set_byte(rx, 13, 88) in
  let ok_v0 = gsd_is_ver_cmd(rx + (u_vx & 0), 14) == 0 ? 1 : 0 in
  let ps = 0 in
  let ps = gsd_emit_w8(rx, ps, 6292477915549160513) in
  let ps = gsd_emit_w8(rx, ps, 4918288488153829953) in
  let ps = gsd_emit_pack8(rx, ps, 89, 1) in
  let ok_sr1 = gsd_is_swarm_ready_cmd(rx, 17) in
  let u_srx = buf_set_byte(rx, 17, 88) in
  let ok_sr0 = gsd_is_swarm_ready_cmd(rx + (u_srx & 0), 18) == 0 ? 1 : 0 in
  let le = gsd_format_err(tx) in
  let ok_err = (le > 20 && gsd_st_has4(mem, le, 119, 104, 97, 116) == 1 && gsd_st_has4(mem, le, 119, 104, 121, 61) == 1 && gsd_st_has4(mem, le, 102, 105, 120, 61) == 1) ? 1 : 0 in
  let p6 = 0 in
  let p6 = gsd_emit_w8(rb, p6, 7022364203153956899) in
  let p6 = gsd_emit_w8(rb, p6, 677520645742097780) in
  let p6 = gsd_emit_w8(rb, p6, 4902503906391427444) in
  let p6 = gsd_emit_w8(rb, p6, 676113206431010383) in
  let p6 = gsd_emit_w8(rb, p6, 5695138540319672675) in
  let p6 = gsd_emit_w8(rb, p6, 676113206431597904) in
  let p6 = gsd_emit_pack8(rb, p6, 174328163, 4) in
  let u6 = buf_set_u64(mem, 568, p6) in
  let l6 = gsd_atlas_swarm_ready(mem + (u6 & 0)) in
  let ok_6col = (l6 > 20 && gsd_st_has4(mem, l6, 84, 50, 9, 79) == 1 && gsd_st_has4(mem, l6, 84, 49, 9, 68) == 0 && gsd_st_has4(mem, l6, 54, 99, 111, 108) == 1) ? 1 : 0 in
  let p10 = 0 in
  let p10 = gsd_emit_w8(rb, p10, 5715719247352105281) in
  let p10 = gsd_emit_w8(rb, p10, 680053797216932423) in
  let p10 = gsd_emit_w8(rb, p10, 680898332577761639) in
  let p10 = gsd_emit_w8(rb, p10, 667388358324717942) in
  let p10 = gsd_emit_w8(rb, p10, 7424588645967155279) in
  let p10 = gsd_emit_w8(rb, p10, 8505455855587128329) in
  let p10 = gsd_emit_w8(rb, p10, 5695158015540931849) in
  let p10 = gsd_emit_w8(rb, p10, 677520645739660624) in
  let p10 = gsd_emit_w8(rb, p10, 681742783277238644) in
  let p10 = gsd_emit_w8(rb, p10, 5786854238322493761) in
  let p10 = gsd_emit_w8(rb, p10, 8361327473422061125) in
  let p10 = gsd_emit_w8(rb, p10, 3245254789453933833) in
  let p10 = gsd_emit_pack8(rb, p10, 666889, 3) in
  let u10 = buf_set_u64(mem, 568, p10) in
  let l10 = gsd_atlas_swarm_ready(mem + (u10 & 0)) in
  let ok_10col = (l10 > 20 &&
                  gsd_st_has4(mem, l10, 69, 9, 79, 80) == 1 &&
                  gsd_st_has4(mem, l10, 67, 9, 79, 80) == 0 &&
                  gsd_st_has4(mem, l10, 68, 9, 79, 80) == 0 &&
                  gsd_st_has4(mem, l10, 49, 48, 99, 111) == 1) ? 1 : 0 in
  let pb = 0 in
  let pb = gsd_emit_w8(rb, pb, 8073069866645391681) in
  let pb = gsd_emit_w8(rb, pb, 3245244893866059529) in
  let pb = gsd_emit_pack8(rb, pb, 666889, 3) in
  let ub = buf_set_u64(mem, 568, pb) in
  let lb = gsd_atlas_swarm_ready(mem + (ub & 0)) in
  let ok_bad = (lb > 20 &&
                gsd_st_has4(mem, lb, 119, 104, 97, 116) == 1 &&
                gsd_st_has4(mem, lb, 119, 104, 121, 61) == 1 &&
                gsd_st_has4(mem, lb, 102, 105, 120, 61) == 1) ? 1 : 0 in
  let uc1 = buf_set_u64(mem, 568, p10) in
  let l_cr = gsd_sr_cache_rebuild(mem + (uc1 & 0)) in
  let ok_cr = (l_cr > 20 && l_cr <= 61440 && buf_u64(mem, 2032) == l_cr && buf_u64(mem, 2040) == p10) ? 1 : 0 in
  let ui = gsd_sr_cache_invalidate(mem) in
  let ok_ci = (buf_u64(mem + (ui & 0), 2032) == 0 && buf_u64(mem, 2040) == 0) ? 1 : 0 in
  let ur = buf_set_u64(mem, 568, sav_rl) in
  (ok_rm1 == 1 && ok_rm0 == 1 && ok_v1 == 1 && ok_v0 == 1 && ok_sr1 == 1 && ok_sr0 == 1 && ok_err == 1 && ok_6col == 1 && ok_10col == 1 && ok_bad == 1 && ok_cr == 1 && ok_ci == 1 ? 1 : 0) + (ur & 0);


// --- Minimal Fenced Lease Triad (Atlas as Universal Swarm Controller) ---
// Arena: mem[2016]=count, mem[2024]=global_epoch, mem[75497472..75513855]=64x256B slots.
// Slot layout: [0]=epoch [8]=state(0..8) [16]=expires_ns [24]=last_accepted [32]=tlen [40]=plen [48]=hlen [64..127]=task [128..223]=path [224..255]=holder.
// Lifecycle states: 0=claimed 1=received 2=running 3=submitted 4=verified 5=accepted 6=materialized 7=activated 8=actually_used.
// TTL clamped to [1, 3600]s matching tools/gs-symbol-store/gs_symstore_occ.gs (no permanent owners).

/// Clamp lease-table TTL seconds into the valid operational range.
effect(mmap) fn gsd_lt_clamp_ttl(ttl_s:int) -> int =
  ttl_s < 1 ? 1 : (ttl_s > 3600 ? 3600 : ttl_s);


/// Copy len bytes inside the lease table arena from src to dst.
effect(mmap) fn gsd_lt_copy(mem:int, dst:int, src:int, len:int) -> int =
  let ctx = mem + 75496736 in
  let u0 = buf_set_u64(ctx, 0, dst) + buf_set_u64(ctx, 8, src) in
  len <= 0 ? 0 : iterate(gsd_slot_copy_step, len, 0 + (u0 & 0), ctx);

/// Compare one byte pair for lease-table slice equality.
effect(mmap) fn gsd_lt_eq_step(eq:int, i:int, ctx:int) -> int =
  eq == 0 ? 0 : (
    let a = buf_u64(ctx, 0) in
    let b = buf_u64(ctx, 8) in
    (buf_byte(a, i) & 255) == (buf_byte(b, i) & 255) ? 1 : 0
  );

/// Return 1 when two lease-table byte slices are equal.
effect(mmap) fn gsd_lt_eq(mem:int, a:int, alen:int, b:int, blen:int) -> int =
  alen != blen ? 0 : (
    alen <= 0 ? 1 : (
      let ctx = mem + 75496736 in
      let u0 = buf_set_u64(ctx, 0, a) + buf_set_u64(ctx, 8, b) in
      iterate(gsd_lt_eq_step, alen, 1 + (u0 & 0), ctx)
    )
  );

/// Clear one lease-table slot entry in memory.
effect(mmap) fn gsd_lt_zero_slot(mem:int, slot:int) -> int =
  let base = mem + 75497472 + slot * 256 in
  iterate(gsd_st_zero_step, 32, 0, base) & 0;

/// Inspect one lease-table slot when searching by task ID.
effect(mmap) fn gsd_lt_find_task_step(found:int, i:int, mem:int) -> int =
  found >= 0 ? found : (
    let base = mem + 75497472 + i * 256 in
    let ep = buf_u64(base, 0) in
    ep == 0 ? (0 - 1) : (
      let tptr = buf_u64(mem + 75496768, 0) in
      let tlen = buf_u64(mem + 75496768, 8) in
      let slen = buf_u64(base, 32) in
      gsd_lt_eq(mem, base + 64, slen, tptr, tlen) == 1 ? i : (0 - 1)
    )
  );

/// Return the lease-table slot index matching task ID, or -1.
effect(mmap) fn gsd_lt_find_task(mem:int, tptr:int, tlen:int) -> int =
  let u = buf_set_u64(mem + 75496768, 0, tptr) + buf_set_u64(mem + 75496768, 8, tlen) in
  iterate(gsd_lt_find_task_step, 64, (0 - 1) + (u & 0), mem);

/// Check one active lease-table slot for an overlapping path lock.
effect(mmap) fn gsd_lt_path_busy_step(busy:int, i:int, mem:int) -> int =
  busy == 1 ? 1 : (
    let base = mem + 75497472 + i * 256 in
    let ep = buf_u64(base, 0) in
    ep == 0 ? 0 : (
      let st = buf_u64(base, 8) in
      let exp = buf_u64(base, 16) in
      let now_s = buf_u64(mem + 75496768, 24) in
      (st >= 8 || now_s >= exp) ? 0 : (
        let pptr = buf_u64(mem + 75496768, 0) in
        let plen = buf_u64(mem + 75496768, 8) in
        let slen = buf_u64(base, 40) in
        gsd_lt_eq(mem, base + 128, slen, pptr, plen)
      )
    )
  );

/// Return 1 when path is currently locked by an unexpired lease.
effect(mmap) fn gsd_lt_path_busy(mem:int, pptr:int, plen:int, now_s:int) -> int =
  let u = buf_set_u64(mem + 75496768, 0, pptr) + buf_set_u64(mem + 75496768, 8, plen) + buf_set_u64(mem + 75496768, 24, now_s) in
  iterate(gsd_lt_path_busy_step, 64, 0 + (u & 0), mem);

/// Inspect one lease-table slot for an empty or expired entry.
effect(mmap) fn gsd_lt_find_free_step(found:int, i:int, mem:int) -> int =
  found >= 0 ? found : (
    let base = mem + 75497472 + i * 256 in
    let ep = buf_u64(base, 0) in
    let st = buf_u64(base, 8) in
    let exp = buf_u64(base, 16) in
    let now_s = buf_u64(mem + 75496768, 24) in
    (ep == 0 || (st < 8 && now_s >= exp)) ? i : (0 - 1)
  );

/// Inspect one lease-table slot to find the oldest terminal (st>=8) tombstone by epoch.
effect(mmap) fn gsd_lt_find_oldest_tomb_step(acc:int, i:int, mem:int) -> int =
  let base = mem + 75497472 + i * 256 in
  let ep = buf_u64(base, 0) in
  let st = buf_u64(base, 8) in
  (ep <= 0 || st < 8) ? acc : (
    let best_slot = buf_u64(mem + 75496768, 32) in
    let best_ep = buf_u64(mem + 75496768, 40) in
    (best_slot < 0 || ep < best_ep) ? (
      let u = buf_set_u64(mem + 75496768, 32, i) + buf_set_u64(mem + 75496768, 40, ep) in
      i + (u & 0)
    ) : acc
  );

/// Return the oldest terminal (st>=8) tombstone slot index for GC eviction, or -1.
effect(mmap) fn gsd_lt_find_oldest_tomb(mem:int) -> int =
  let u = buf_set_u64(mem + 75496768, 32, 0 - 1) + buf_set_u64(mem + 75496768, 40, 0) in
  iterate(gsd_lt_find_oldest_tomb_step, 64, (0 - 1) + (u & 0), mem);

/// Return the first free or expired slot, falling back to oldest st>=8 tombstone only when all 64 slots are occupied.
effect(mmap) fn gsd_lt_find_free(mem:int, now_s:int) -> int =
  let u = buf_set_u64(mem + 75496768, 24, now_s) in
  let s = iterate(gsd_lt_find_free_step, 64, (0 - 1) + (u & 0), mem) in
  s >= 0 ? s : gsd_lt_find_oldest_tomb(mem);

/// Advance while scanning for an ASCII space delimiter in a slice.
effect(mmap) fn gsd_lt_find_sp_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found : (
    let base = buf_u64(ctx, 0) in
    let off = buf_u64(ctx, 16) in
    let p = off + i in
    let c = buf_byte(base, p) & 255 in
    (c == 32 || c == 9 || c == 10 || c == 13 || c == 0) ? p : (0 - 1)
  );

/// Return the offset of the next ASCII space in base[off..lim].
effect(mmap) fn gsd_lt_find_sp(mem:int, base:int, off:int, lim:int) -> int =
  off >= lim ? lim : (
    let ctx = mem + 75496736 in
    let u = buf_set_u64(ctx, 0, base) + buf_set_u64(ctx, 16, off) in
    let r = iterate(gsd_lt_find_sp_step, lim - off, (0 - 1) + (u & 0), ctx) in
    r >= 0 ? r : lim
  );

/// Claim or renew an explicit task lease with path and TTL validation.
effect(mmap) fn gsd_lt_claim_explicit(mem:int, hptr:int, tptr:int, pptr:int, abuf:int) -> int =
  let hlen = buf_u64(abuf, 0) in
  let tlen = buf_u64(abuf, 8) in
  let plen = buf_u64(abuf, 16) in
  let ttl_raw = buf_u64(abuf, 24) in
  let now_s = buf_u64(abuf, 32) in
  let ttl_s = gsd_lt_clamp_ttl(ttl_raw) in
  (hlen <= 0 || hlen > 31 || tlen <= 0 || tlen > 63 || plen <= 0 || plen > 95) ? (0 - 1) : (
    let eslot = gsd_lt_find_task(mem, tptr, tlen) in
    let ebase = eslot >= 0 ? (mem + 75497472 + eslot * 256) : 0 in
    let e_st = eslot >= 0 ? buf_u64(ebase, 8) : 0 in
    let e_exp = eslot >= 0 ? buf_u64(ebase, 16) : 0 in
    (eslot >= 0 && e_st >= 8) ? (0 - 3) : (
      (eslot >= 0 && now_s < e_exp) ? (0 - 2) : (
        gsd_lt_path_busy(mem, pptr, plen, now_s) == 1 ? (0 - 2) : (
          let slot = eslot >= 0 ? eslot : gsd_lt_find_free(mem, now_s) in
          slot < 0 ? (0 - 3) : (
            let ep = buf_u64(mem, 2024) + 1 in
            let ue = buf_set_u64(mem, 2024, ep) in
            let uz = gsd_lt_zero_slot(mem + (ue & 0), slot) in
            let base = mem + 75497472 + slot * 256 + (uz & 0) in
            let u0 = buf_set_u64(base, 0, ep) + buf_set_u64(base, 8, 0) + buf_set_u64(base, 16, now_s + (ttl_s * 1000000000)) + buf_set_u64(base, 24, 0) in
            let u1 = buf_set_u64(base, 32, tlen) + buf_set_u64(base, 40, plen) + buf_set_u64(base, 48, hlen) in
            let c0 = gsd_lt_copy(mem, base + 64, tptr, tlen) in
            let c1 = gsd_lt_copy(mem, base + 128, pptr, plen) in
            let c2 = gsd_lt_copy(mem, base + 224, hptr, hlen) in
            ep + ((u0 + u1 + c0 + c1 + c2) & 0)
          )
        )
      )
    )
  );

/// Resume an existing expired non-terminal leased task for the given holder and TTL.
effect(mmap) fn gsd_lt_resume(mem:int, hptr:int, tptr:int, lens:int, ttl_raw:int, now_s:int) -> int =
  let hlen = lens & 65535 in
  let tlen = (lens >> 16) & 65535 in
  let ttl_s = gsd_lt_clamp_ttl(ttl_raw) in
  (hlen <= 0 || hlen > 31 || tlen <= 0 || tlen > 63) ? (0 - 1) : (
    let slot = gsd_lt_find_task(mem, tptr, tlen) in
    slot < 0 ? (0 - 2) : (
      let base = mem + 75497472 + slot * 256 in
      let cur_st = buf_u64(base, 8) in
      let cur_exp = buf_u64(base, 16) in
      (cur_st >= 8 || now_s < cur_exp) ? (0 - 3) : (
        let ep = buf_u64(mem, 2024) + 1 in
        let ue = buf_set_u64(mem, 2024, ep) in
        let last_acc = buf_u64(base, 24) in
        let u0 = buf_set_u64(base, 0, ep) + buf_set_u64(base, 8, last_acc) + buf_set_u64(base, 16, now_s + (ttl_s * 1000000000)) + buf_set_u64(base, 48, hlen) in
        let c0 = gsd_lt_copy(mem + (ue & 0), base + 224, hptr, hlen) in
        ep + ((u0 + c0) & 0)
      )
    )
  );

/// Actively renew an unexpired non-terminal lease for the exact holder and epoch (sliding TTL, salt 143090).
effect(mmap) fn gsd_lt_renew(mem:int, hptr:int, tptr:int, abuf:int) -> int =
  let hlen = buf_u64(abuf, 0) in
  let tlen = buf_u64(abuf, 8) in
  let req_ep = buf_u64(abuf, 16) in
  let ttl_raw = buf_u64(abuf, 24) in
  let now_s = buf_u64(abuf, 32) in
  let ttl_s = gsd_lt_clamp_ttl(ttl_raw) in
  (hlen <= 0 || hlen > 31 || tlen <= 0 || tlen > 63 || req_ep <= 0) ? (0 - 1) : (
    let slot = gsd_lt_find_task(mem, tptr, tlen) in
    slot < 0 ? (0 - 2) : (
      let base = mem + 75497472 + slot * 256 in
      let cur_ep = buf_u64(base, 0) in
      let cur_st = buf_u64(base, 8) in
      let cur_exp = buf_u64(base, 16) in
      let cur_hlen = buf_u64(base, 48) in
      (cur_st >= 8 || now_s >= cur_exp || req_ep != cur_ep || gsd_lt_eq(mem, base + 224, cur_hlen, hptr, hlen) == 0) ? (0 - 3) : (
        let u0 = buf_set_u64(base, 16, now_s + (ttl_s * 1000000000)) in
        cur_ep + (u0 & 0)
      )
    )
  );

/// Confirm a lease epoch transition and update its task status.
effect(mmap) fn gsd_lt_confirm(mem:int, tptr:int, tlen:int, req_ep:int, new_st:int) -> int =
  (tlen <= 0 || tlen > 63 || req_ep <= 0 || new_st < 0 || new_st > 8) ? (0 - 1) : (
    let slot = gsd_lt_find_task(mem, tptr, tlen) in
    slot < 0 ? (0 - 2) : (
      let base = mem + 75497472 + slot * 256 in
      let cur_ep = buf_u64(base, 0) in
      req_ep != cur_ep ? (0 - 3) : (
        let cur_st = buf_u64(base, 8) in
        new_st <= cur_st ? (1000 + cur_st) : (
          let u0 = buf_set_u64(base, 8, new_st) in
          let u1 = new_st >= 5 ? buf_set_u64(base, 24, new_st) : 0 in
          new_st + ((u0 + u1) & 0)
        )
      )
    )
  );

/// Advance while scanning for a newline delimiter inside a buffer.
effect(mmap) fn gsd_lt_scan_nl_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found : (
    let base = buf_u64(ctx, 0) in
    let lim = buf_u64(ctx, 8) in
    let off = buf_u64(ctx, 16) in
    let p = off + i in
    p >= lim ? lim : ((buf_byte(base, p) & 255) == 10 ? p : (0 - 1))
  );

/// Advance while scanning for a tab delimiter inside a buffer.
effect(mmap) fn gsd_lt_scan_tab_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found : (
    let base = buf_u64(ctx, 0) in
    let lim = buf_u64(ctx, 8) in
    let off = buf_u64(ctx, 16) in
    let p = off + i in
    p >= lim ? lim : ((buf_byte(base, p) & 255) == 9 ? p : (0 - 1))
  );

/// Evaluate one roadmap row and claim the first ready unlocked task.
effect(mmap) fn gsd_lt_pick_ready_step(ep_out:int, row:int, mem:int) -> int =
  ep_out > 0 ? ep_out : (
    let rl = buf_u64(mem, 568) in
    let off = buf_u64(mem + 75496800, 0) in
    off >= rl ? 0 : (
      let rb = mem + 131072 in
      let ctx = mem + 75496736 in
      let u0 = buf_set_u64(ctx, 0, rb) + buf_set_u64(ctx, 8, rl) + buf_set_u64(ctx, 16, off) in
      let nl = iterate(gsd_lt_scan_nl_step, rl - off, (0 - 1) + (u0 & 0), ctx) in
      let eol = nl >= 0 ? nl : rl in
      let un = buf_set_u64(mem + 75496800, 0, eol + 1) in
      let c0 = buf_byte(rb, off) & 255 in
      (eol <= off || c0 == 35 || c0 == 13) ? (0 + (un & 0)) : (
        let t1 = iterate(gsd_lt_scan_tab_step, eol - off, (0 - 1) + (un & 0), ctx) in
        (t1 < 0 || t1 >= eol) ? 0 : (
          let u1 = buf_set_u64(ctx, 16, t1 + 1) in
          let t2 = iterate(gsd_lt_scan_tab_step, eol - (t1 + 1), (0 - 1) + (u1 & 0), ctx) in
          (t2 < 0 || t2 >= eol) ? 0 : (
            let u2 = buf_set_u64(ctx, 16, t2 + 1) in
            let t3 = iterate(gsd_lt_scan_tab_step, eol - (t2 + 1), (0 - 1) + (u2 & 0), ctx) in
            let pe = t3 >= 0 ? t3 : eol in
            let sl = t2 - (t1 + 1) in
            let is_open = (sl == 4 && (buf_byte(rb, t1 + 1) & 255) == 79 && (buf_byte(rb, t1 + 2) & 255) == 80 && (buf_byte(rb, t1 + 3) & 255) == 69 && (buf_byte(rb, t1 + 4) & 255) == 78) ? 1 : 0 in
            is_open == 0 ? 0 : (
              let tlen = t1 - off in
              let plen = pe - (t2 + 1) in
              let hptr = buf_u64(mem + 75496800, 8) in
              let hlen = buf_u64(mem + 75496800, 16) in
              let ttl_s = buf_u64(mem + 75496800, 24) in
              let now_s = buf_u64(mem + 75496800, 32) in
              let eslot = gsd_lt_find_task(mem, rb + off, tlen) in
              let done = (eslot >= 0 && buf_u64(mem + 75497472 + eslot * 256, 8) >= 8) ? 1 : 0 in
              done == 1 ? 0 : (
                let abuf = mem + 75496848 in
                let _ua = buf_set_u64(abuf, 0, hlen) + buf_set_u64(abuf, 8, tlen) + buf_set_u64(abuf, 16, plen) + buf_set_u64(abuf, 24, ttl_s) + buf_set_u64(abuf, 32, now_s) in
                let r = gsd_lt_claim_explicit(mem, hptr, rb + off, rb + t2 + 1, abuf + (_ua & 0)) in
                r > 0 ? r : 0
              )
            )
          )
        )
      )
    )
  );

/// Automatically claim the next ready task from the resident roadmap.
effect(mmap) fn gsd_lt_claim_auto(mem:int, hptr:int, hlen:int, ttl_s:int, now_s:int) -> int =
  let rl = buf_u64(mem, 568) in
  rl <= 0 ? (0 - 4) : (
    let st = mem + 75496800 in
    let u = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, hptr) + buf_set_u64(st, 16, hlen) + buf_set_u64(st, 24, ttl_s) + buf_set_u64(st, 32, now_s) in
    let ep = iterate(gsd_lt_pick_ready_step, 2048, 0 + (u & 0), mem) in
    ep > 0 ? ep : (0 - 2)
  );

/// Format a lease-table error response line into tx.
effect(mmap) fn gsd_lt_fmt_err(tx:int, code:int) -> int =
  let p = gsd_emit_pack8(tx, 0, 17262659515863621, 7) in
  let p = gsd_emit_b(tx, p, 48 + (0 - code)) in
  gsd_emit_b(tx, p, 10);

/// Format a lease-table OK response line with epoch and status into tx.
effect(mmap) fn gsd_lt_fmt_ok(mem:int, tx:int, ep:int, st:int, idem:int) -> int =
  let p = gsd_emit_pack8(tx, 0, 67552942246735, 6) in
  let p = gsd_emit_u64_dec(mem, tx, p, ep) in
  let p = gsd_emit_pack8(tx, p, 1031041824, 4) in
  let p = gsd_emit_u64_dec(mem, tx, p, st) in
  let p = idem == 1 ? gsd_emit_pack8(tx, p, 211483388192, 5) : p in
  gsd_emit_b(tx, p, 10);

/// Return 1 when the command buffer matches the CLAIM prefix.
/// Step function locating the lease slot holding the requested epoch.
effect(mmap) fn gsd_lt_find_ep_step(found:int, i:int, ctx:int) -> int =
  found >= 0 ? found : (
    let mem = buf_u64(ctx, 0) in
    let target_ep = buf_u64(ctx, 8) in
    let base = mem + 75497472 + i * 256 in
    buf_u64(base, 0) == target_ep ? i : (0 - 1)
  );

/// Returns the lease slot index matching the given epoch, or -1 if absent.
effect(mmap) fn gsd_lt_find_ep(mem:int, ep:int) -> int =
  let ctx = mem + 75496736 in
  let u = buf_set_u64(ctx, 0, mem) + buf_set_u64(ctx, 8, ep) in
  iterate(gsd_lt_find_ep_step, 64, (0 - 1) + (u & 0), ctx);

/// Formats an OK lease reply containing epoch, state, clamped TTL, and claimed task id.
effect(mmap) fn gsd_lt_fmt_lease_ok(mem:int, tx:int, ep:int, st:int, ttl_s:int, slot:int) -> int =
  let p = gsd_lt_fmt_ok(mem, tx, ep, st, 0) - 1 in
  let p = gsd_emit_b(tx, p, 32) in
  let p = gsd_emit_b(tx, p, 116) in
  let p = gsd_emit_b(tx, p, 116) in
  let p = gsd_emit_b(tx, p, 108) in
  let p = gsd_emit_b(tx, p, 61) in
  let p = gsd_emit_u64_dec(mem, tx, p, ttl_s) in
  let base = mem + 75497472 + slot * 256 in
  let tlen = slot >= 0 ? buf_u64(base, 32) : 0 in
  let p = tlen > 0 ? (
    let q = gsd_emit_b(tx, p, 32) in
    let q = gsd_emit_b(tx, q, 105) in
    let q = gsd_emit_b(tx, q, 100) in
    let q = gsd_emit_b(tx, q, 61) in
    let c = gsd_lt_copy(mem, tx + q, base + 64, tlen) in
    q + tlen + (c & 0)
  ) : p in
  gsd_emit_b(tx, p, 10);

/// Return 1 when the command buffer matches the CLAIM prefix.
effect(mmap) fn gsd_is_claim_cmd(rx:int, n:int) -> int =
  (n >= 13 && buf_u64(rx, 0) == 5495340781504582721 && (buf_byte(rx, 8) & 255) == 65 && (buf_byte(rx, 9) & 255) == 73 && (buf_byte(rx, 10) & 255) == 77 && (buf_byte(rx, 11) & 255) == 32) ? 1 : 0;

/// Return 1 when the command buffer matches the RESUME prefix.
effect(mmap) fn gsd_is_resume_cmd(rx:int, n:int) -> int =
  (n >= 14 && buf_u64(rx, 0) == 4995159747889747009 && (buf_byte(rx, 8) & 255) == 83 && (buf_byte(rx, 9) & 255) == 85 && (buf_byte(rx, 10) & 255) == 77 && (buf_byte(rx, 11) & 255) == 69 && (buf_byte(rx, 12) & 255) == 32) ? 1 : 0;

/// Return 1 when the command buffer matches the RENEW prefix (ATLAS_RENEW ).
effect(mmap) fn gsd_is_renew_cmd(rx:int, n:int) -> int =
  (n >= 13 && buf_u64(rx, 0) == 4995159747889747009 && (buf_byte(rx, 8) & 255) == 78 && (buf_byte(rx, 9) & 255) == 69 && (buf_byte(rx, 10) & 255) == 87 && (buf_byte(rx, 11) & 255) == 32) ? 1 : 0;

/// Return 1 when the command buffer matches the CONFIRM prefix.
effect(mmap) fn gsd_is_confirm_cmd(rx:int, n:int) -> int =
  (n >= 15 && buf_u64(rx, 0) == 5711513563618366529 && (buf_byte(rx, 8) & 255) == 78 && (buf_byte(rx, 9) & 255) == 70 && (buf_byte(rx, 10) & 255) == 73 && (buf_byte(rx, 11) & 255) == 82 && (buf_byte(rx, 12) & 255) == 77 && (buf_byte(rx, 13) & 255) == 32) ? 1 : 0;

/// Return 1 when the command buffer matches the ATLAS_LEASE_LIST prefix.
effect(mmap) fn gsd_is_lease_list_cmd(rx:int, n:int) -> int =
  (n >= 16 && buf_u64(rx, 0) == 4993470898029483073 && buf_u64(rx, 8) == 6076280914617652033) ? 1 : 0;

/// Count occupied lease slots (ep > 0) for ATLAS_LEASE_LIST header.
effect(mmap) fn gsd_lt_count_step(acc:int, i:int, mem:int) -> int =
  let ep = buf_u64(mem + 75497472 + i * 256, 0) in
  ep > 0 ? (acc + 1) : acc;

/// Append one occupied lease slot row to tx buffer with bounded field lengths.
effect(mmap) fn gsd_lt_list_row_step(p:int, i:int, mem:int) -> int =
  let base = mem + 75497472 + i * 256 in
  let ep = buf_u64(base, 0) in
  (ep <= 0 || p >= 60000) ? p : (
    let tx = mem + 4096 in
    let st = buf_u64(base, 8) in
    let exp = buf_u64(base, 16) in
    let tlen0 = buf_u64(base, 32) in
    let tlen = tlen0 > 63 ? 63 : tlen0 in
    let hlen0 = buf_u64(base, 48) in
    let hlen = hlen0 > 31 ? 31 : hlen0 in
    let p = gsd_emit_pack8(tx, p, 4023401, 3) in
    let ct = gsd_lt_copy(mem, tx + p, base + 64, tlen) in
    let p = p + tlen + (ct & 0) in
    let p = gsd_emit_pack8(tx, p, 1030776096, 4) in
    let p = gsd_emit_u64_dec(mem, tx, p, ep) in
    let p = gsd_emit_pack8(tx, p, 1031041824, 4) in
    let p = gsd_emit_u64_dec(mem, tx, p, st) in
    let p = gsd_emit_w8(tx, p, 4427712865648994336) in
    let ch = gsd_lt_copy(mem, tx + p, base + 224, hlen) in
    let p = p + hlen + (ch & 0) in
    let p = gsd_emit_pack8(tx, p, 263879943456, 5) in
    let p = gsd_emit_u64_dec(mem, tx, p, exp) in
    gsd_emit_b(tx, p, 10)
  );

/// IPC: ATLAS_LEASE_LIST (read-only snapshot of occupied lease slots).
effect(mmap) fn gsd_atlas_lease_list_ipc(mem:int) -> int =
  let tx = mem + 4096 in
  let cnt = iterate(gsd_lt_count_step, 64, 0, mem) in
  let p = gsd_emit_w8(tx, 0, 7310293708386093903) in
  let p = gsd_emit_pack8(tx, p, 15731, 2) in
  let p = gsd_emit_u64_dec(mem, tx, p, cnt) in
  let p = gsd_emit_b(tx, p, 10) in
  let p = iterate(gsd_lt_list_row_step, 64, p, mem) in
  gsd_emit_pack8(tx, p, 172248645, 4);

/// Return the command buffer length without trailing CR/LF bytes.
effect(mmap) fn gsd_lt_trim_len(rx:int, n:int) -> int =
  let c1 = n > 0 ? (buf_byte(rx, n - 1) & 255) : 0 in
  let n1 = (c1 == 10 || c1 == 13 || c1 == 0) ? (n - 1) : n in
  let c2 = n1 > 0 ? (buf_byte(rx, n1 - 1) & 255) : 0 in
  (c2 == 10 || c2 == 13 || c2 == 0) ? (n1 - 1) : n1;

/// Compute keyed FIPS 202 SHAKE256 MAC64 over key32 || gls[0..16407] (16440 B, tail=120).
effect(mmap) fn gsd_gls_mac_k(mem:int, key:int, gls:int) -> int =
  let kb = mem + 35717280 in let z = iterate(gwl_zero_a, 25, 0, kb) in
  let xk = gwl_p64(kb, 0, buf_u64(key, 0)) +
           gwl_p64(kb, 8, buf_u64(key, 8)) +
           gwl_p64(kb, 16, buf_u64(key, 16)) +
           gwl_p64(kb, 24, buf_u64(key, 24)) in
  let kb2 = iterate(gwl_absorb_ckp_step, 16408, kb + ((z + xk) & 0), gls) in
  let p0 = gwl_xor_byte(kb2, 120, 31) in let p1 = gwl_xor_byte(kb2, 135, 128) in
  let f = iterate(gwl_round_step, 24, 0, kb2 + ((p0 + p1) & 0)) in
  buf_u64(kb2 + (f & 0), 0);

/// Write "<gsd_state_dir>/gsd-ipc.leases[\.tmp]\0" into dst.
effect(mmap) fn gsd_write_leases_path_ex(dst:int, is_tmp:int) -> int =
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in
  let p = gsd_emit_w8(dst, p, 7238242479360927535) in
  let p = gsd_emit_w8(dst, p, 7018134540819392813) in
  let p = is_tmp == 0 ? gsd_emit_pack8(dst, p, 7562611, 4) : gsd_emit_w8(dst, p, 31645543154541939) in
  p & 0;

/// Write "<gsd_state_dir>/gsd-ipc.leases\0" (28 bytes) into dst.
effect(mmap) fn gsd_write_leases_path(dst:int) -> int = gsd_write_leases_path_ex(dst, 0);

/// Write "<gsd_state_dir>/gsd-ipc.leases.tmp\0" (32 bytes) into dst.
effect(mmap) fn gsd_write_leases_tmp_path(dst:int) -> int = gsd_write_leases_path_ex(dst, 1);

/// Persist signed GLS1 lease snapshot (epoch counter + 64x256B table) atomically via tmp+fsync+rename.
effect(mmap, fs_ro, fs_rw, write, close) fn gsd_lt_save_leases(mem:int) -> int =
  buf_u64(mem, 1832) == 0 ? 0 : (
    let gls = mem + 75513856 in
    let u0 = gsd_c_put_u32_le(gls, 0, 827542599) in
    let u1 = gsd_c_put_u32_le(gls, 4, 2) in
    let u2 = buf_set_u64(gls, 8, buf_u64(mem, 2024)) in
    let u3 = buf_set_u64(gls, 16, 1) in
    let u4 = iterate(gsd_ckp_copy_to, 2048, gls + 24 + ((u0 + u1 + u2 + u3) & 0), mem + 75497472) in
    let mac = gsd_gls_mac_k(mem + (u4 & 0), mem + 35717120, gls) in
    let u5 = buf_set_u64(gls, 16408, mac) in
    let ltmp = mem + 75530304 in let lpath = mem + 75530272 in
    let tfd = sys_openat(0 - 100, ltmp + (u5 & 0), 131649, 384) in
    tfd < 0 ? 0 : (
      let nw = sys_write(tfd, gls, 16416) in
      let fs = nw == 16416 ? sys_fsync(tfd) : (0 - 1) in
      let cl = sys_close(tfd) in
      (nw == 16416 && fs == 0 && cl == 0) ? (
        let rn = sys_rename(ltmp, lpath) in
        rn != 0 ? 0 : (
          let dfd = sys_openat(0 - 100, mem + 35718656, 131072, 0) in
          let dfs = dfd >= 0 ? (sys_fsync(dfd) + sys_close(dfd)) : 0 in
          1 + (dfs & 0)
        )
      ) : 0
    )
  );

/// Load signed GLS1 lease snapshot verifying dual-key SHAKE256 MAC (fail-closed).
effect(mmap, fs_ro, read, close) fn gsd_lt_load_leases(mem:int) -> int =
  buf_u64(mem, 1832) == 0 ? 0 : (
    let lpath = mem + 75530272 in let gls = mem + 75513856 in
    let fd = sys_openat(0 - 100, lpath, 131072, 0) in
    fd < 0 ? 0 : (
      let nr = sys_read(fd, gls, 16416) in let cl = sys_close(fd) in
      nr != 16416 ? (0 + (cl & 0)) : (
        let magic = gsd_c_get_u32_le(gls, 0) in let ver = gsd_c_get_u32_le(gls, 4) in
        let mac = buf_u64(gls, 16408) in
        let m_cur = gsd_gls_mac_k(mem, mem + 35717120, gls) in
        let m_prev = buf_u64(mem, 1840) == 1 ? gsd_gls_mac_k(mem, mem + 35717920, gls) : 0 in
        let mac_ok = (mac == m_cur || (buf_u64(mem, 1840) == 1 && mac == m_prev)) ? 1 : 0 in
        (magic == 827542599 && ver == 2 && buf_u64(gls, 16) == 1 && mac_ok == 1) ? (
          let u_ep = buf_set_u64(mem, 2024, buf_u64(gls, 8)) in
          let u_tb = iterate(gsd_ckp_copy_to, 2048, mem + 75497472 + (u_ep & 0), gls + 24) in
          1 + ((u_tb + cl) & 0)
        ) : (0 + (cl & 0))
      )
    )
  );

/// IPC: ATLAS_CLAIM <holder_id> [ttl_s] (auto-picks next disjoint OPEN task from roadmap_buf)
effect(mmap, clock_gettime, fs_ro, fs_rw, write, close) fn gsd_atlas_claim_ipc(mem:int, n:int) -> int =
  let rx = mem + 2048 in let tx = mem + 4096 in
  let lim = gsd_lt_trim_len(rx, n) in
  let now_s = gsd_wall_ns(mem, 34603072) in
  let he = gsd_lt_find_sp(mem, rx, 12, lim) in
  let hlen = he - 12 in
  let ts = he + 1 in
  let te = ts < lim ? gsd_lt_find_sp(mem, rx, ts, lim) : ts in
  let ttl_raw = te > ts ? gsd_parse_u64(mem, ts, te) : 300 in
  let ttl_ok = te > ts ? ((gsd_u64_field_ok(mem, ts, te) == 1 && ttl_raw >= 1) ? 1 : 0) : 1 in
  let ttl_s = gsd_lt_clamp_ttl(ttl_raw) in
  (hlen <= 0 || hlen > 31 || ttl_ok == 0) ? gsd_lt_fmt_err(tx, (0 - 1)) : (
    let ep = gsd_lt_claim_auto(mem, rx + 12, hlen, ttl_s, now_s) in
    ep > 0 ? (
      let sv = gsd_lt_save_leases(mem) in
      let slot = gsd_lt_find_ep(mem + (sv & 0), ep) in
      gsd_lt_fmt_lease_ok(mem, tx, ep, 0, ttl_s, slot)
    ) : gsd_lt_fmt_err(tx, ep)
  );

/// IPC: ATLAS_RESUME <holder_id> <task_id> [ttl_s]
effect(mmap, clock_gettime, fs_ro, fs_rw, write, close) fn gsd_atlas_resume_ipc(mem:int, n:int) -> int =
  let rx = mem + 2048 in let tx = mem + 4096 in
  let lim = gsd_lt_trim_len(rx, n) in
  let now_s = gsd_wall_ns(mem, 34603072) in
  let he = gsd_lt_find_sp(mem, rx, 13, lim) in
  let hlen = he - 13 in
  let ts = he + 1 in
  let te = gsd_lt_find_sp(mem, rx, ts, lim) in
  let tlen = te - ts in
  let tts = te + 1 in
  let tte = tts < lim ? gsd_lt_find_sp(mem, rx, tts, lim) : tts in
  let ttl_raw = tte > tts ? gsd_parse_u64(mem, tts, tte) : 300 in
  let ttl_ok = tte > tts ? ((gsd_u64_field_ok(mem, tts, tte) == 1 && ttl_raw >= 1) ? 1 : 0) : 1 in
  let ttl_s = gsd_lt_clamp_ttl(ttl_raw) in
  (hlen <= 0 || tlen <= 0 || ttl_ok == 0) ? gsd_lt_fmt_err(tx, (0 - 1)) : (
    let ep = gsd_lt_resume(mem, rx + 13, rx + ts, (hlen & 65535) | ((tlen & 65535) << 16), ttl_s, now_s) in
    ep > 0 ? (
      let sv = gsd_lt_save_leases(mem) in
      let slot = gsd_lt_find_task(mem + (sv & 0), rx + ts, tlen) in
      let st = slot >= 0 ? buf_u64(mem + 75497472 + slot * 256, 8) : 0 in
      gsd_lt_fmt_lease_ok(mem, tx, ep, st, ttl_s, slot)
    ) : gsd_lt_fmt_err(tx, ep)
  );

/// IPC: ATLAS_RENEW <holder_id> <task_id> <req_ep> [ttl_s]
effect(mmap, clock_gettime, fs_ro, fs_rw, write, close) fn gsd_atlas_renew_ipc(mem:int, n:int) -> int =
  let rx = mem + 2048 in let tx = mem + 4096 in
  let lim = gsd_lt_trim_len(rx, n) in
  let now_s = gsd_wall_ns(mem, 34603072) in
  let he = gsd_lt_find_sp(mem, rx, 12, lim) in
  let hlen = he - 12 in
  let ts = he + 1 in
  let te = gsd_lt_find_sp(mem, rx, ts, lim) in
  let tlen = te - ts in
  let es = te + 1 in
  let ee = gsd_lt_find_sp(mem, rx, es, lim) in
  let tts = ee + 1 in
  let tte = tts < lim ? gsd_lt_find_sp(mem, rx, tts, lim) : tts in
  let ttl_raw = tte > tts ? gsd_parse_u64(mem, tts, tte) : 300 in
  let ttl_ok = tte > tts ? ((gsd_u64_field_ok(mem, tts, tte) == 1 && ttl_raw >= 1) ? 1 : 0) : 1 in
  let ttl_s = gsd_lt_clamp_ttl(ttl_raw) in
  (hlen <= 0 || tlen <= 0 || ee <= es || ttl_ok == 0) ? gsd_lt_fmt_err(tx, (0 - 1)) : (
    let req_ep = gsd_parse_u64(mem, es, ee) in
    let ep_ok = gsd_u64_field_ok(mem, es, ee) in
    ep_ok == 0 ? gsd_lt_fmt_err(tx, (0 - 1)) : (
      let ep = (let _rnb = (mem) + 75496848 in let _rnu = buf_set_u64(_rnb, 0, hlen) + buf_set_u64(_rnb, 8, tlen) + buf_set_u64(_rnb, 16, req_ep) + buf_set_u64(_rnb, 24, ttl_s) + buf_set_u64(_rnb, 32, now_s) in gsd_lt_renew(mem, rx + 12, rx + ts, _rnb + (_rnu & 0))) in
      ep > 0 ? (
        let sv = gsd_lt_save_leases(mem) in
        let slot = gsd_lt_find_task(mem + (sv & 0), rx + ts, tlen) in
        let st = slot >= 0 ? buf_u64(mem + 75497472 + slot * 256, 8) : 0 in
        gsd_lt_fmt_lease_ok(mem, tx, ep, st, ttl_s, slot)
      ) : gsd_lt_fmt_err(tx, ep)
    )
  );

/// IPC: ATLAS_CONFIRM <task_id> <req_epoch> <new_state>
effect(mmap, fs_ro, fs_rw, write, close) fn gsd_atlas_confirm_ipc(mem:int, n:int) -> int =
  let rx = mem + 2048 in let tx = mem + 4096 in
  let lim = gsd_lt_trim_len(rx, n) in
  let te = gsd_lt_find_sp(mem, rx, 14, lim) in
  let tlen = te - 14 in
  let es = te + 1 in
  let ee = gsd_lt_find_sp(mem, rx, es, lim) in
  let ss = ee + 1 in
  let se = gsd_lt_find_sp(mem, rx, ss, lim) in
  (tlen <= 0 || ee <= es || se <= ss) ? gsd_lt_fmt_err(tx, (0 - 1)) : (
    let req_ep = gsd_parse_u64(mem, es, ee) in
    let ep_ok = gsd_u64_field_ok(mem, es, ee) in
    let new_st = gsd_parse_u64(mem + (ep_ok & 0), ss, se) in
    let st_ok = gsd_u64_field_ok(mem, ss, se) in
    (ep_ok == 0 || st_ok == 0) ? gsd_lt_fmt_err(tx, (0 - 1)) : (
    let r = gsd_lt_confirm(mem, rx + 14, tlen, req_ep, new_st) in
    r < 0 ? gsd_lt_fmt_err(tx, r) : (
      r >= 1000 ? gsd_lt_fmt_ok(mem, tx, req_ep, r - 1000, 1) : (
        let sv = gsd_lt_save_leases(mem) in
        gsd_lt_fmt_ok(mem + (sv & 0), tx, req_ep, r, 0)
      )
    )
    )
  );

/// Zero one lease-table slot during selftest cleanup.
effect(mmap) fn gsd_st_lt_clear_step(acc:int, i:int, mem:int) -> int =
  acc + (gsd_lt_zero_slot(mem, i) & 0);

/// Seed one lease-table slot as a completed tombstone (ep=i+1, st=8, exp=9999).
effect(mmap) fn gsd_st_lt_fill_tomb_step(acc:int, i:int, mem:int) -> int =
  let base = mem + 75497472 + i * 256 in
  let u = buf_set_u64(base, 0, i + 1) + buf_set_u64(base, 8, 8) + buf_set_u64(base, 16, 9999000000000) in
  acc + (u & 0);

/// Seed one lease-table slot as an active unexpired lease (ep=i+1, st=5, exp=9999).
effect(mmap) fn gsd_st_lt_fill_active_step(acc:int, i:int, mem:int) -> int =
  let base = mem + 75497472 + i * 256 in
  let u = buf_set_u64(base, 0, i + 1) + buf_set_u64(base, 8, 5) + buf_set_u64(base, 16, 9999000000000) in
  acc + (u & 0);

/// End-to-end selftest for fenced lease triad (claim -> accept -> expire -> resume -> reject stale -> parallel disjoint -> idempotent retry + TTL clamp).
effect(mmap) fn gsd_st_lease_triad(mem:int) -> int =
  let sav_rl = buf_u64(mem, 568) in
  let sav_ep = buf_u64(mem, 2024) in
  let z0 = buf_set_u64(mem, 2024, 0) + gsd_lt_zero_slot(mem, 0) + gsd_lt_zero_slot(mem, 1) in
  let rb = mem + 131072 in
  let p = 0 + (z0 & 0) in
  let p = gsd_emit_w8(rb, p, 670549605750485332) in
  let p = gsd_emit_w8(rb, p, 662684499039432289) in
  let p = gsd_emit_w8(rb, p, 7434987826942660687) in
  let p = gsd_emit_pack8(rb, p, 2675, 2) in
  let ur = buf_set_u64(mem, 568, p) in
  let ha = mem + 75496900 in let hb = mem + 75496920 in
  let t1 = mem + 75496940 in let t2 = mem + 75496960 in
  let ua = buf_set_byte(ha, 0, 65) + buf_set_byte(ha, 1, 49) in
  let ub = buf_set_byte(hb, 0, 65) + buf_set_byte(hb, 1, 50) in
  let ut1 = buf_set_byte(t1, 0, 84) + buf_set_byte(t1, 1, 49) in
  let ut2 = buf_set_byte(t2, 0, 84) + buf_set_byte(t2, 1, 50) in
  let u_all = (ur + ua + ub + ut1 + ut2) & 0 in
  let ep1 = gsd_lt_claim_auto(mem + u_all, ha, 2, 10, 100000000000) in
  let rn_ok = (let _rnb = (mem) + 75496848 in let _rnu = buf_set_u64(_rnb, 0, 2) + buf_set_u64(_rnb, 8, 2) + buf_set_u64(_rnb, 16, ep1) + buf_set_u64(_rnb, 24, 60) + buf_set_u64(_rnb, 32, 102000000000) in gsd_lt_renew(mem, ha, t1, _rnb + (_rnu & 0))) in
  let rn_exp = buf_u64(mem + 75497472, 16) in
  let rn_bad_h = (let _rnb = (mem) + 75496848 in let _rnu = buf_set_u64(_rnb, 0, 2) + buf_set_u64(_rnb, 8, 2) + buf_set_u64(_rnb, 16, ep1) + buf_set_u64(_rnb, 24, 60) + buf_set_u64(_rnb, 32, 103000000000) in gsd_lt_renew(mem, hb, t1, _rnb + (_rnu & 0))) in
  let rn_bad_ep = (let _rnb = (mem) + 75496848 in let _rnu = buf_set_u64(_rnb, 0, 2) + buf_set_u64(_rnb, 8, 2) + buf_set_u64(_rnb, 16, ep1 + 99) + buf_set_u64(_rnb, 24, 60) + buf_set_u64(_rnb, 32, 103000000000) in gsd_lt_renew(mem, ha, t1, _rnb + (_rnu & 0))) in
  let rn_expired = (let _rnb = (mem) + 75496848 in let _rnu = buf_set_u64(_rnb, 0, 2) + buf_set_u64(_rnb, 8, 2) + buf_set_u64(_rnb, 16, ep1) + buf_set_u64(_rnb, 24, 60) + buf_set_u64(_rnb, 32, 162000000000) in gsd_lt_renew(mem, ha, t1, _rnb + (_rnu & 0))) in
  let rn_bad_arg = (let _rnb = (mem) + 75496848 in let _rnu = buf_set_u64(_rnb, 0, 0) + buf_set_u64(_rnb, 8, 2) + buf_set_u64(_rnb, 16, ep1) + buf_set_u64(_rnb, 24, 60) + buf_set_u64(_rnb, 32, 102000000000) in gsd_lt_renew(mem, ha, t1, _rnb + (_rnu & 0))) in
  let rn_miss = (let _rnb = (mem) + 75496848 in let _rnu = buf_set_u64(_rnb, 0, 2) + buf_set_u64(_rnb, 8, 2) + buf_set_u64(_rnb, 16, ep1) + buf_set_u64(_rnb, 24, 60) + buf_set_u64(_rnb, 32, 102000000000) in gsd_lt_renew(mem, ha, t2, _rnb + (_rnu & 0))) in
  let rn_rst = buf_set_u64(mem + 75497472, 16, 110000000000) in
  let cf_a1 = gsd_lt_confirm(mem + (rn_rst & 0), t1, 2, ep1, 5) in
  let ep2 = gsd_lt_claim_auto(mem, hb, 2, 10, 105000000000) in
  let res_early = gsd_lt_resume(mem, hb, t1, 2 | (2 << 16), 30, 109999999999) in
  let ep_res = gsd_lt_resume(mem, hb, t1, 2 | (2 << 16), 9999, 115000000000) in
  let res_exp = buf_u64(mem + 75497472, 16) in
  let cf_stale = gsd_lt_confirm(mem, t1, 2, ep1, 6) in
  let cf_dup = gsd_lt_confirm(mem, t1, 2, ep_res, 4) in
  let cf_ok = gsd_lt_confirm(mem, t1, 2, ep_res, 6) in
  let cb = mem + 75496900 in
  let uc = buf_set_u64(cb, 0, 5711513563618366529) + buf_set_byte(cb, 8, 78) + buf_set_byte(cb, 9, 70) + buf_set_byte(cb, 10, 73) + buf_set_byte(cb, 11, 82) + buf_set_byte(cb, 12, 77) + buf_set_byte(cb, 13, 32) + buf_set_byte(cb, 14, 84) in
  let cm_ok = gsd_is_confirm_cmd(cb + (uc & 0), 15) in
  let ub = buf_set_byte(cb, 8, 70) in
  let cm_bad = gsd_is_confirm_cmd(cb + (ub & 0), 15) in
  let cf_term = gsd_lt_confirm(mem, t1, 2, ep_res, 8) in let res_term = gsd_lt_resume(mem, hb, t1, 2 | (2 << 16), 30, 9999000000000) in let rn_term = (let _rnb = (mem) + 75496848 in let _rnu = buf_set_u64(_rnb, 0, 2) + buf_set_u64(_rnb, 8, 2) + buf_set_u64(_rnb, 16, ep_res) + buf_set_u64(_rnb, 24, 60) + buf_set_u64(_rnb, 32, 120000000000) in gsd_lt_renew(mem, hb, t1, _rnb + (_rnu & 0))) in let base_ok = (ep1 == 1 && cf_a1 == 5 && ep2 == 2 && res_early == (0 - 3) && ep_res == 3 && res_exp == 3715000000000 && gsd_wall_ns(mem, 34603072) > 1700000000000000000 && cf_stale == (0 - 3) && cf_dup == 1005 && cf_ok == 6 && cf_term == 8 && res_term == (0 - 3) && cm_ok == 1 && cm_bad == 0) ? 1 : 0 in
  let zf = iterate(gsd_st_lt_fill_tomb_step, 64, 0, mem) in
  let b63 = mem + 75497472 + 63 * 256 in
  let u_live = buf_set_u64(b63, 8, 5) + (zf & 0) in
  let gc0 = gsd_lt_find_free(mem + (u_live & 0), 100000000000) in
  let u_r65 = buf_set_u64(mem + 75497472, 0, 65) + buf_set_u64(mem + 75497472, 8, 8) in
  let gc1 = gsd_lt_find_free(mem + (u_r65 & 0), 100000000000) in
  let live_ok = (buf_u64(b63, 0) == 64 && buf_u64(b63, 8) == 5) ? 1 : 0 in
  let za = iterate(gsd_st_lt_fill_active_step, 64, 0, mem) in
  let gc_full = gsd_lt_find_free(mem + (za & 0), 100000000000) in
  let gc_ok = (gc0 == 0 && gc1 == 1 && live_ok == 1 && gc_full == (0 - 1)) ? 1 : 0 in
  let ll_cmd = mem + 75496920 in
  let u_llc = buf_set_u64(ll_cmd, 0, 4993470898029483073) + buf_set_u64(ll_cmd, 8, 6076280914617652033) in
  let ll_m = gsd_is_lease_list_cmd(ll_cmd + (u_llc & 0), 16) in
  let ll_n = gsd_atlas_lease_list_ipc(mem + (gc_full & 0)) in
  let clr = iterate(gsd_st_lt_clear_step, 64, 0, mem) in
  let ll_e = gsd_atlas_lease_list_ipc(mem + (clr & 0)) in
  let ll_ok = (ll_m == 1 && ll_n > 16 && (buf_byte(mem + 4096, 0) & 255) == 79 && (buf_byte(mem + 4096, 1) & 255) == 75 && ll_e == 16) ? 1 : 0 in
  let rnb = mem + 75496900 in
  let urc = buf_set_u64(rnb, 0, 4995159747889747009) + buf_set_byte(rnb, 8, 78) + buf_set_byte(rnb, 9, 69) + buf_set_byte(rnb, 10, 87) + buf_set_byte(rnb, 11, 32) + buf_set_byte(rnb, 12, 65) in
  let rm_ok = gsd_is_renew_cmd(rnb + (urc & 0), 13) in
  let urb = buf_set_byte(rnb, 10, 88) in
  let rm_bad = gsd_is_renew_cmd(rnb + (urb & 0), 13) in
  let rn_all_ok = (rn_ok == ep1 && rn_exp == 162000000000 && rn_bad_h == (0 - 3) && rn_bad_ep == (0 - 3) && rn_expired == (0 - 3) && rn_bad_arg == (0 - 1) && rn_miss == (0 - 2) && rn_term == (0 - 3) && rm_ok == 1 && rm_bad == 0) ? 1 : 0 in
  let ok = (base_ok == 1 && gc_ok == 1 && ll_ok == 1 && rn_all_ok == 1) ? 1 : 0 in
  let rst = buf_set_u64(mem, 568, sav_rl) + buf_set_u64(mem, 2024, sav_ep) + (clr & 0) in
  ok + (rst & 0);


// --- P0 Canonical Atomic Acceptance Transaction Table (ATT, salt 142330) ---
// Arena [75563008..75628543] (+64 KiB isolated):
//   [75563008..75563071] ATT header (magic="ACT1", root_seq, acc_root, entry_count)
//   [75563072..75579455] 64 x 256B acceptance slots
//   [75579456..75595871] ACT1 signed snapshot buffer (16416 B, dual-key SHAKE256 MAC64)
//   [75595968..75596031] "<gsd_state_dir>/gsd-ipc.accept\0"
//   [75596032..75596095] "<gsd_state_dir>/gsd-ipc.accept.tmp\0"
//   [75596096..75596159] "<gsd_state_dir>/gsd-accept.log\0"
//   [75596160..75600255] scratch / history line builder

/// Initialize ATT header to ACT1 genesis root if uninitialized.
effect(mmap) fn gsd_at_init(mem:int) -> int =
  let h = mem + 75563008 in
  buf_u64(h, 0) == 827605825 ? 0 : (
    buf_set_u64(h, 0, 827605825) +
    buf_set_u64(h, 8, 0) +
    buf_set_u64(h, 16, 1469598103934806137) +
    buf_set_u64(h, 24, 0)
  );

/// Write "<gsd_state_dir>/gsd-ipc.accept\0" (28 bytes) into dst.
effect(mmap) fn gsd_write_accept_path(dst:int) -> int =
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in
  let p = gsd_emit_w8(dst, p, 7238242479360927535) in
  let p = gsd_emit_w8(dst, p, 7161674684313921837) in
  let p = gsd_emit_pack8(dst, p, 7630949, 4) in
  p & 0;

/// Write "<gsd_state_dir>/gsd-ipc.accept.tmp\0" (32 bytes) into dst.
effect(mmap) fn gsd_write_accept_tmp_path(dst:int) -> int =
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in
  let p = gsd_emit_w8(dst, p, 7238242479360927535) in
  let p = gsd_emit_w8(dst, p, 7161674684313921837) in
  let p = gsd_emit_w8(dst, p, 31645543154610277) in
  p & 0;

/// Write "<gsd_state_dir>/gsd-accept.log\0" (28 bytes) into dst.
effect(mmap) fn gsd_write_accept_log_path(dst:int) -> int =
  let p = gsd_emit_w8(dst, 0, 7091318039309809199) in
  let p = gsd_emit_w8(dst, p, 7238242479360927535) in
  let p = gsd_emit_w8(dst, p, 3347424003804586285) in
  let p = gsd_emit_pack8(dst, p, 6778732, 4) in
  p & 0;

/// Return 1 when slice is non-empty and not a placeholder ("-", "none", "TBD").
effect(mmap) fn gsd_at_present(base:int, off:int, n:int, min_n:int) -> int =
  n < min_n ? 0 :
  (n == 1 && (buf_byte(base, off) & 255) == 45) ? 0 :
  (n == 4 && (buf_byte(base, off) & 255) == 110 && (buf_byte(base, off + 1) & 255) == 111 && (buf_byte(base, off + 2) & 255) == 110 && (buf_byte(base, off + 3) & 255) == 101) ? 0 :
  (n == 3 && (buf_byte(base, off) & 255) == 84 && (buf_byte(base, off + 1) & 255) == 66 && (buf_byte(base, off + 2) & 255) == 68) ? 0 : 1;

/// Parse P0 canonical lifecycle state (PENDING=0, VERIFIED=1, ACCEPTED=2, ACTIVE=3, or digit 0..3).
effect(mmap) fn gsd_at_parse_state(base:int, off:int, n:int) -> int =
  n == 1 ? (
    let c = buf_byte(base, off) & 255 in
    (c >= 48 && c <= 51) ? (c - 48) : (0 - 1)
  ) :
  (n == 7 && (buf_byte(base, off) & 255) == 80 && (buf_byte(base, off + 1) & 255) == 69 && (buf_byte(base, off + 2) & 255) == 78 && (buf_byte(base, off + 3) & 255) == 68 && (buf_byte(base, off + 4) & 255) == 73 && (buf_byte(base, off + 5) & 255) == 78 && (buf_byte(base, off + 6) & 255) == 71) ? 0 :
  (n == 8 && (buf_byte(base, off) & 255) == 86 && (buf_byte(base, off + 1) & 255) == 69 && (buf_byte(base, off + 2) & 255) == 82 && (buf_byte(base, off + 3) & 255) == 73 && (buf_byte(base, off + 4) & 255) == 70 && (buf_byte(base, off + 5) & 255) == 73 && (buf_byte(base, off + 6) & 255) == 69 && (buf_byte(base, off + 7) & 255) == 68) ? 1 :
  (n == 8 && (buf_byte(base, off) & 255) == 65 && (buf_byte(base, off + 1) & 255) == 67 && (buf_byte(base, off + 2) & 255) == 67 && (buf_byte(base, off + 3) & 255) == 69 && (buf_byte(base, off + 4) & 255) == 80 && (buf_byte(base, off + 5) & 255) == 84 && (buf_byte(base, off + 6) & 255) == 69 && (buf_byte(base, off + 7) & 255) == 68) ? 2 :
  (n == 6 && (buf_byte(base, off) & 255) == 65 && (buf_byte(base, off + 1) & 255) == 67 && (buf_byte(base, off + 2) & 255) == 84 && (buf_byte(base, off + 3) & 255) == 73 && (buf_byte(base, off + 4) & 255) == 86 && (buf_byte(base, off + 5) & 255) == 69) ? 3 :
  (0 - 1);

/// Emit canonical P0 lifecycle state name into out at pos.
effect(mmap) fn gsd_at_emit_state(out:int, pos:int, st:int) -> int =
  st == 0 ? gsd_emit_pack8(out, pos, 20070799932015952, 7) :
  st == 1 ? gsd_emit_w8(out, pos, 4919418734198801750) :
  st == 2 ? gsd_emit_w8(out, pos, 4919430871708287809) :
  gsd_emit_pack8(out, pos, 76236899763009, 6);

/// Mix one byte into rolling FNV-1a 64-bit hash.
effect(mmap) fn gsd_at_fnv_step(h:int, i:int, p:int) -> int =
  (h ^ (buf_byte(p, i) & 255)) * 1099511628211;

/// Mix separator 0x09 and slice [p..p+n) into rolling FNV-1a hash.
effect(mmap) fn gsd_at_fnv_field(h:int, p:int, n:int) -> int =
  let h0 = (h ^ 9) * 1099511628211 in
  n <= 0 ? h0 : iterate(gsd_at_fnv_step, n, h0, p);

/// Step copying one byte slice inside ATT arena via scratch ctx.
effect(mmap) fn gsd_at_hex_step(acc:int, i:int, ctx:int) -> int =
  let acc_v = acc < 0 ? acc : (
    let base = buf_u64(ctx, 0) in let off = buf_u64(ctx, 8) in
    let c = buf_byte(base, off + i) & 255 in
    let d = (c >= 48 && c <= 57) ? (c - 48) :
            (c >= 97 && c <= 102) ? (c - 87) :
            (c >= 65 && c <= 70) ? (c - 55) : (0 - 1) in
    d < 0 ? (0 - 1) : ((acc << 4) | d)
  ) in acc_v;

/// Parse 1..16 hex chars into u64; returns 1 on success writing value to out_ptr.
effect(mmap) fn gsd_at_parse_hex(mem:int, base:int, off:int, n:int, out_ptr:int) -> int =
  (n <= 0 || n > 16) ? 0 : (
    let ctx = mem + 75596160 in
    let u = buf_set_u64(ctx, 0, base) + buf_set_u64(ctx, 8, off) in
    let v = iterate(gsd_at_hex_step, n, 0 + (u & 0), ctx) in
    v == (0 - 1) ? 0 : (let w = buf_set_u64(out_ptr, 0, v) in 1 + (w & 0))
  );

/// Find ATT slot matching task_id slice; returns slot 0..63 or -1.
effect(mmap) fn gsd_at_find_task_step(found:int, i:int, mem:int) -> int =
  found >= 0 ? found : (
    let b = mem + 75563072 + i * 256 in
    (buf_u64(b, 88) & 1) == 0 ? (0 - 1) : (
      let tlen = buf_u64(b, 48) in
      let qptr = buf_u64(mem + 75596160, 0) in
      let qlen = buf_u64(mem + 75596160, 8) in
      gsd_lt_eq(mem, b + 96, tlen, qptr, qlen) == 1 ? i : (0 - 1)
    )
  );

/// Return ATT slot index matching task_id, or -1 if absent.
effect(mmap) fn gsd_at_find_task(mem:int, tptr:int, tlen:int) -> int =
  let u = buf_set_u64(mem + 75596160, 0, tptr) + buf_set_u64(mem + 75596160, 8, tlen) in
  iterate(gsd_at_find_task_step, 64, (0 - 1) + (u & 0), mem);

/// Find free ATT slot; if all 64 occupied, evict oldest ACTIVE (state==3) slot by root_seq.
effect(mmap) fn gsd_at_find_free_step(found:int, i:int, mem:int) -> int =
  found >= 0 ? found : (
    let b = mem + 75563072 + i * 256 in
    (buf_u64(b, 88) & 1) == 0 ? i : (0 - 1)
  );

/// Find oldest ACTIVE (state==3) ATT slot for safe ring eviction.
effect(mmap) fn gsd_at_find_oldest_active_step(acc:int, i:int, mem:int) -> int =
  let b = mem + 75563072 + i * 256 in
  ((buf_u64(b, 88) & 1) == 1 && buf_u64(b, 0) == 3) ? (
    let seq = buf_u64(b, 16) in
    let best_s = buf_u64(mem + 75596160, 16) in
    (acc < 0 || seq < best_s) ? (let u = buf_set_u64(mem + 75596160, 16, seq) in i + (u & 0)) : acc
  ) : acc;

/// Return free ATT slot or oldest ACTIVE slot index, or -1 if full.
effect(mmap) fn gsd_at_find_free(mem:int) -> int =
  let f = iterate(gsd_at_find_free_step, 64, (0 - 1), mem) in
  f >= 0 ? f : (
    let u = buf_set_u64(mem + 75596160, 16, 0) in
    iterate(gsd_at_find_oldest_active_step, 64, (0 - 1) + (u & 0), mem)
  );

/// Count occupied ATT slots.
effect(mmap) fn gsd_at_count_step(acc:int, i:int, mem:int) -> int =
  (buf_u64(mem + 75563072 + i * 256, 88) & 1) == 1 ? (acc + 1) : acc;

/// Persist signed ACT1 snapshot (16416 B) atomically via tmp+fsync+rename.
effect(mmap, fs_ro, fs_rw, write, close) fn gsd_at_save(mem:int) -> int =
  buf_u64(mem, 1832) == 0 ? 0 : (
    let h = mem + 75563008 in
    let act = mem + 75579456 in
    let u0 = gsd_c_put_u32_le(act, 0, 827605825) in
    let u1 = gsd_c_put_u32_le(act, 4, 1) in
    let u2 = buf_set_u64(act, 8, buf_u64(h, 8)) in
    let u3 = buf_set_u64(act, 16, buf_u64(h, 16)) in
    let u4 = iterate(gsd_ckp_copy_to, 2048, act + 24 + ((u0 + u1 + u2 + u3) & 0), mem + 75563072) in
    let mac = gsd_gls_mac_k(mem + (u4 & 0), mem + 35717120, act) in
    let u5 = buf_set_u64(act, 16408, mac) in
    let tfd = sys_openat(0 - 100, mem + 75596032 + (u5 & 0), 131649, 384) in
    tfd < 0 ? 0 : (
      let nw = sys_write(tfd, act, 16416) in
      let fs = nw == 16416 ? sys_fsync(tfd) : (0 - 1) in
      let cl = sys_close(tfd) in
      (nw == 16416 && fs == 0 && cl == 0) ? (
        let rn = sys_rename(mem + 75596032, mem + 75595968) in
        rn != 0 ? 0 : (
          let dfd = sys_openat(0 - 100, mem + 35718656, 131072, 0) in
          let dfs = dfd >= 0 ? (sys_fsync(dfd) + sys_close(dfd)) : 0 in
          1 + (dfs & 0)
        )
      ) : 0
    )
  );

/// Abort daemon startup with diagnostic when ACT1 snapshot is corrupt/unreadable.
effect(write, exit_group) fn gsd_at_load_abort(err:int) -> int =
  let w = err == (0 - 2)
    ? sys_write(2, "ERR: gsd_resident: corrupt/truncated gsd-ipc.accept (size mismatch)\n", 68)
    : (err == (0 - 3)
      ? sys_write(2, "ERR: gsd_resident: corrupt gsd-ipc.accept (magic/ver/mac mismatch)\n", 67)
      : sys_write(2, "ERR: gsd_resident: cannot open gsd-ipc.accept\n", 46)) in
  sys_exit(1 + (w & 0));

/// Load signed ACT1 snapshot verifying dual-key SHAKE256 MAC64 (fail-closed; ENOENT -> genesis, corrupt -> <0).
effect(mmap, fs_ro, read, close) fn gsd_at_load(mem:int) -> int =
  let ui = gsd_at_init(mem) in
  buf_u64(mem + (ui & 0), 1832) == 0 ? 0 : (
    let act = mem + 75579456 in
    let fd = sys_openat(0 - 100, mem + 75595968, 131072, 0) in
    fd == (0 - 2) ? 0 : (
      fd < 0 ? (0 - 1) : (
        let nr = sys_read(fd, act, 16416) in let cl = sys_close(fd) in
        nr != 16416 ? ((0 - 2) + (cl & 0)) : (
          let magic = gsd_c_get_u32_le(act, 0) in let ver = gsd_c_get_u32_le(act, 4) in
          let mac = buf_u64(act, 16408) in
          let m_cur = gsd_gls_mac_k(mem, mem + 35717120, act) in
          let m_prev = buf_u64(mem, 1840) == 1 ? gsd_gls_mac_k(mem, mem + 35717920, act) : 0 in
          let mac_ok = (mac == m_cur || (buf_u64(mem, 1840) == 1 && mac == m_prev)) ? 1 : 0 in
          (magic == 827605825 && ver == 1 && mac_ok == 1) ? (
            let h = mem + 75563008 in
            let u_sq = buf_set_u64(h, 8, buf_u64(act, 8)) in
            let u_rt = buf_set_u64(h, 16, buf_u64(act, 16)) in
            let u_tb = iterate(gsd_ckp_copy_to, 2048, mem + 75563072 + ((u_sq + u_rt) & 0), act + 24) in
            let cnt = iterate(gsd_at_count_step, 64, 0 + (u_tb & 0), mem) in
            let u_cn = buf_set_u64(h, 24, cnt) in
            1 + ((u_cn + cl) & 0)
          ) : ((0 - 3) + (cl & 0))
        )
      )
    )
  );

/// Helper appending slice [src..src+len) into out at pos returning new pos.
effect(mmap) fn gsd_at_app_slice(mem:int, out:int, pos:int, src:int, len:int) -> int =
  let u = gsd_lt_copy(mem, out + pos, src, len) in
  pos + len + (u & 0);

/// Append the 5 tab-delimited ATT string fields from slot b into out at pos.
effect(mmap) fn gsd_at_emit_fields(mem:int, out:int, p:int, b:int) -> int =
  let p = gsd_emit_b(out, gsd_at_app_slice(mem, out, p, b + 96, buf_u64(b, 48)), 9) in
  let p = gsd_emit_b(out, gsd_at_app_slice(mem, out, p, b + 128, buf_u64(b, 56)), 9) in
  let p = gsd_emit_b(out, gsd_at_app_slice(mem, out, p, b + 160, buf_u64(b, 64)), 9) in
  let p = gsd_emit_b(out, gsd_at_app_slice(mem, out, p, b + 192, buf_u64(b, 72)), 9) in
  gsd_emit_b(out, gsd_at_app_slice(mem, out, p, b + 224, buf_u64(b, 80)), 9);

/// Append one committed acceptance history record to <gsd_state_dir>/gsd-accept.log.
effect(mmap, fs_ro, fs_rw, write, close) fn gsd_at_log_commit(mem:int, slot:int) -> int =
  let b = mem + 75563072 + slot * 256 in
  let out = mem + 75596672 in
  let p = gsd_emit_u64_dec(mem, out, 0, buf_u64(b, 16)) in
  let p = gsd_emit_b(out, p, 9) in
  let p = gsd_at_emit_state(out, p, buf_u64(b, 0)) in
  let p = gsd_emit_b(out, p, 9) in
  let p = gsd_emit_u64_dec(mem, out, p, buf_u64(b, 8)) in
  let p = gsd_emit_b(out, p, 9) in
  let p = gsd_at_emit_fields(mem, out, p, b) in
  let p = gsd_emit_hex16(mem, out, p, buf_u64(b, 24)) in
  let p = gsd_emit_b(out, p, 9) in
  let p = gsd_emit_hex16(mem, out, p, buf_u64(b, 32)) in
  let p = gsd_emit_b(out, p, 9) in
  let p = gsd_emit_hex16(mem, out, p, buf_u64(b, 40)) in
  let p = gsd_emit_b(out, p, 10) in
  let lfd = sys_openat(0 - 100, mem + 75596096, 132161, 384) in
  lfd < 0 ? 0 : (
    let nw = sys_write(lfd, out, p) in
    let fs = nw == p ? sys_fsync(lfd) : (0 - 1) in
    let cl = sys_close(lfd) in
    (nw == p && fs == 0 && cl == 0) ? 1 : 0
  );

/// Format error reply for ATLAS_ACCEPT.
effect(mmap) fn gsd_at_fmt_err(tx:int, code:int) -> int =
  let p = gsd_emit_pack8(tx, 0, 27975291499598405, 7) in
  let p = gsd_emit_pack8(tx, p, 1031041125, 4) in
  let p = code < 0 ? (let q = gsd_emit_b(tx, p, 45) in gsd_emit_b(tx, q, 48 + (0 - code))) : gsd_emit_b(tx, p, 48 + code) in
  gsd_emit_b(tx, p, 10);

/// Format OK reply for ATLAS_ACCEPT with state, seq, prev_root, root, digest, idem, applied.
effect(mmap) fn gsd_at_fmt_ok(mem:int, tx:int, sb:int, flags:int) -> int =
  let st = buf_u64(sb, 0) in
  let seq = buf_u64(sb, 16) in
  let prev_r = buf_u64(sb, 24) in
  let new_r = buf_u64(sb, 32) in
  let dig = buf_u64(sb, 40) in
  let idem = flags & 1 in
  let applied = (flags >> 1) & 1 in
  let p = gsd_emit_w8(tx, 0, 7310575247904754511) in
  let p = gsd_emit_b(tx, p, 61) in
  let p = gsd_at_emit_state(tx, p, st) in
  let p = gsd_emit_pack8(tx, p, 263895479072, 5) in
  let p = gsd_emit_u64_dec(mem, tx, p, seq) in
  let p = gsd_emit_w8(tx, p, 4427706345771397152) in
  let p = gsd_emit_hex16(mem, tx, p, prev_r) in
  let p = gsd_emit_pack8(tx, p, 67570295075360, 6) in
  let p = gsd_emit_hex16(mem, tx, p, new_r) in
  let p = gsd_emit_w8(tx, p, 4428291212975891488) in
  let p = gsd_emit_hex16(mem, tx, p, dig) in
  let p = gsd_emit_pack8(tx, p, 67540061808928, 6) in
  let p = gsd_emit_b(tx, p, 48 + idem) in
  let p = gsd_emit_w8(tx, p, 7234304290904367392) in
  let p = gsd_emit_b(tx, p, 61) in
  let p = gsd_emit_b(tx, p, 48 + applied) in
  gsd_emit_b(tx, p, 10);

/// Core atomic acceptance transaction (in-memory validate + commit).
/// Returns: >=0 = slot index (applied=1), 1000+slot = idempotent retry (applied=0), <0 = reject code.
/// Reject codes: -1 bad_arg, -2 no_lease, -3 stale_epoch, -4 backward/jump, -5 stale_src, -6 stale_root, -7 conflict, -8 full.
effect(mmap) fn gsd_at_eval_commit(mem:int, args:int) -> int =
  let ui = gsd_at_init(mem) in
  let h = mem + 75563008 + (ui & 0) in
  let tptr = buf_u64(args, 0) in let tlen = buf_u64(args, 8) in
  let req_ep = buf_u64(args, 16) in let new_st = buf_u64(args, 24) in
  let sptr = buf_u64(args, 32) in let slen = buf_u64(args, 40) in
  let rptr = buf_u64(args, 48) in let rlen = buf_u64(args, 56) in
  let pptr = buf_u64(args, 64) in let plen = buf_u64(args, 72) in
  let iptr = buf_u64(args, 80) in let ilen = buf_u64(args, 88) in
  let has_er = buf_u64(args, 96) in let exp_root = buf_u64(args, 104) in
  (tlen <= 0 || tlen > 31 || req_ep <= 0 || new_st < 0 || new_st > 3 ||
   slen < 7 || slen > 31 || rlen < 8 || rlen > 31 || plen < 1 || plen > 31 || ilen < 1 || ilen > 31 ||
   gsd_at_present(sptr, 0, slen, 7) == 0 || gsd_at_present(rptr, 0, rlen, 8) == 0 ||
   gsd_at_present(pptr, 0, plen, 1) == 0 || gsd_at_present(iptr, 0, ilen, 1) == 0) ? (0 - 1) : (
    let lslot = gsd_lt_find_task(mem, tptr, tlen) in
    lslot < 0 ? (0 - 2) : (
      let lbase = mem + 75497472 + lslot * 256 in
      let cur_ep = buf_u64(lbase, 0) in
      cur_ep != req_ep ? (0 - 3) : (
        let prev_root = buf_u64(h, 16) in
        (has_er == 1 && exp_root != prev_root) ? (0 - 6) : (
          let slot = gsd_at_find_task(mem, tptr, tlen) in
          let is_new = slot < 0 ? 1 : 0 in
          let cur_st = is_new == 1 ? (0 - 1) : buf_u64(mem + 75563072 + slot * 256, 0) in
          (is_new == 0 && new_st == cur_st) ? (
            let sb = mem + 75563072 + slot * 256 in
            let same_src = gsd_lt_eq(mem, sb + 128, buf_u64(sb, 56), sptr, slen) in
            let same_rcp = gsd_lt_eq(mem, sb + 160, buf_u64(sb, 64), rptr, rlen) in
            let same_pas = gsd_lt_eq(mem, sb + 192, buf_u64(sb, 72), pptr, plen) in
            let same_idm = gsd_lt_eq(mem, sb + 224, buf_u64(sb, 80), iptr, ilen) in
            (same_src == 1 && same_rcp == 1 && same_pas == 1 && same_idm == 1) ? (1000 + slot) : (0 - 7)
          ) :
          (is_new == 1 && new_st > 1) ? (0 - 4) :
          (is_new == 0 && new_st < cur_st) ? (0 - 4) :
          (is_new == 0 && new_st > cur_st + 1) ? (0 - 4) : (
            let sb_old = is_new == 0 ? (mem + 75563072 + slot * 256) : mem in
            let stale_src = (is_new == 0 && cur_st >= 0 && new_st > cur_st) ? (
              (gsd_lt_eq(mem, sb_old + 128, buf_u64(sb_old, 56), sptr, slen) == 0 ||
               gsd_lt_eq(mem, sb_old + 160, buf_u64(sb_old, 64), rptr, rlen) == 0) ? 1 : 0
            ) : 0 in
            stale_src == 1 ? (0 - 5) : (
              let target = is_new == 1 ? gsd_at_find_free(mem) : slot in
              target < 0 ? (0 - 8) : (
                let sb = mem + 75563072 + target * 256 in
                let next_seq = buf_u64(h, 8) + 1 in
                let d0 = ((1469598103934665603 ^ 142330) * 1099511628211) ^ new_st in
                let d1 = gsd_at_fnv_field(d0, tptr, tlen) in
                let d2 = gsd_at_fnv_field(d1, sptr, slen) in
                let d3 = gsd_at_fnv_field(d2, rptr, rlen) in
                let d4 = gsd_at_fnv_field(d3, pptr, plen) in
                let d5 = gsd_at_fnv_field(d4, iptr, ilen) in
                let dig = ((d5 ^ prev_root) * 1099511628211) ^ req_ep in
                let new_root = ((((prev_root ^ next_seq) * 1099511628211) ^ dig) * 1099511628211) ^ req_ep in
                let u_hdr = buf_set_u64(sb, 0, new_st) + buf_set_u64(sb, 8, req_ep) +
                            buf_set_u64(sb, 16, next_seq) + buf_set_u64(sb, 24, prev_root) +
                            buf_set_u64(sb, 32, new_root) + buf_set_u64(sb, 40, dig) +
                            buf_set_u64(sb, 48, tlen) + buf_set_u64(sb, 56, slen) +
                            buf_set_u64(sb, 64, rlen) + buf_set_u64(sb, 72, plen) +
                            buf_set_u64(sb, 80, ilen) + buf_set_u64(sb, 88, 1) in
                let u_str = gsd_lt_copy(mem, sb + 96, tptr, tlen) +
                            gsd_lt_copy(mem, sb + 128, sptr, slen) +
                            gsd_lt_copy(mem, sb + 160, rptr, rlen) +
                            gsd_lt_copy(mem, sb + 192, pptr, plen) +
                            gsd_lt_copy(mem, sb + 224, iptr, ilen) in
                let u_root = buf_set_u64(h, 8, next_seq) + buf_set_u64(h, 16, new_root) +
                             buf_set_u64(h, 24, iterate(gsd_at_count_step, 64, 0, mem)) in
                let lease_st = new_st + 4 in
                let u_lt = buf_set_u64(lbase, 8, lease_st) in
                target + ((u_hdr + u_str + u_root + u_lt) & 0)
              )
            )
          )
        )
      )
    )
  );

/// Return 1 when rx matches "ATLAS_ACCEPT " (13 bytes).
effect(mmap) fn gsd_is_accept_cmd(rx:int, n:int) -> int =
  (n >= 14 && buf_u64(rx, 0) == 4846259485209809985 && (buf_byte(rx, 8) & 255) == 67 && (buf_byte(rx, 9) & 255) == 69 && (buf_byte(rx, 10) & 255) == 80 && (buf_byte(rx, 11) & 255) == 84 && (buf_byte(rx, 12) & 255) == 32) ? 1 : 0;

/// Return 1 when rx matches "ATLAS_ACCEPT_LIST" (17 bytes).
effect(mmap) fn gsd_is_accept_list_cmd(rx:int, n:int) -> int =
  (n >= 17 && buf_u64(rx, 0) == 4846259485209809985 && buf_u64(rx, 8) == 6001411950768047427 && (buf_byte(rx, 16) & 255) == 84) ? 1 : 0;

/// Append one occupied ATT slot as TSV row for ATLAS_ACCEPT_LIST.
effect(mmap) fn gsd_at_list_row_step(p:int, i:int, mem:int) -> int =
  let b = mem + 75563072 + i * 256 in
  ((buf_u64(b, 88) & 1) == 0 || p > 58000) ? p : (
    let tx = mem + 4096 in
    let p = gsd_at_emit_state(tx, p, buf_u64(b, 0)) in
    let p = gsd_emit_b(tx, p, 9) in
    let p = gsd_emit_u64_dec(mem, tx, p, buf_u64(b, 8)) in
    let p = gsd_emit_b(tx, p, 9) in
    let p = gsd_emit_u64_dec(mem, tx, p, buf_u64(b, 16)) in
    let p = gsd_emit_b(tx, p, 9) in
    let p = gsd_at_emit_fields(mem, tx, p, b) in
    let p = gsd_emit_hex16(mem, tx, p, buf_u64(b, 32)) in
    let p = gsd_emit_b(tx, p, 9) in
    let p = gsd_emit_hex16(mem, tx, p, buf_u64(b, 40)) in
    gsd_emit_b(tx, p, 10)
  );

/// IPC: ATLAS_ACCEPT_LIST (read-only projection of root + occupied ATT entries).
effect(mmap) fn gsd_atlas_accept_list_ipc(mem:int) -> int =
  let ui = gsd_at_init(mem) in
  let h = mem + 75563008 + (ui & 0) in
  let tx = mem + 4096 in
  let cnt = iterate(gsd_at_count_step, 64, 0, mem) in
  let p = gsd_emit_w8(tx, 0, 6878245055348362063) in
  let p = gsd_emit_pack8(tx, p, 1030841715, 4) in
  let p = gsd_emit_u64_dec(mem, tx, p, buf_u64(h, 8)) in
  let p = gsd_emit_pack8(tx, p, 67570295075360, 6) in
  let p = gsd_emit_hex16(mem, tx, p, buf_u64(h, 16)) in
  let p = gsd_emit_pack8(tx, p, 17297991344808736, 7) in
  let p = gsd_emit_u64_dec(mem, tx, p, cnt) in
  let p = gsd_emit_b(tx, p, 10) in
  iterate(gsd_at_list_row_step, 64, p, mem);

/// IPC: ATLAS_ACCEPT <task_id> <req_epoch> <state> <src_rev> <receipt_sha> <passport_sha> <idem_key> [expected_root_hex]
effect(mmap, fs_ro, fs_rw, write, close) fn gsd_atlas_accept_ipc(mem:int, n:int) -> int =
  let rx = mem + 2048 in let tx = mem + 4096 in
  let lim = gsd_lt_trim_len(rx, n) in
  let te = gsd_lt_find_sp(mem, rx, 13, lim) in let tlen = te - 13 in
  let es = te + 1 in let ee = gsd_lt_find_sp(mem, rx, es, lim) in
  let ss = ee + 1 in let se = gsd_lt_find_sp(mem, rx, ss, lim) in let stlen = se - ss in
  let rs0 = se + 1 in let re0 = gsd_lt_find_sp(mem, rx, rs0, lim) in let srclen = re0 - rs0 in
  let cs = re0 + 1 in let ce = gsd_lt_find_sp(mem, rx, cs, lim) in let rcplen = ce - cs in
  let ps = ce + 1 in let pe = gsd_lt_find_sp(mem, rx, ps, lim) in let paslen = pe - ps in
  let is0 = pe + 1 in let ie0 = gsd_lt_find_sp(mem, rx, is0, lim) in let idmlen = ie0 - is0 in
  let xs = ie0 + 1 in let xe = xs < lim ? gsd_lt_find_sp(mem, rx, xs, lim) : xs in
  let xlen = xe > xs ? (xe - xs) : 0 in
  (tlen <= 0 || ee <= es || stlen <= 0 || srclen <= 0 || rcplen <= 0 || paslen <= 0 || idmlen <= 0) ? gsd_at_fmt_err(tx, (0 - 1)) : (
    let req_ep = gsd_parse_u64(mem, es, ee) in
    let new_st = gsd_at_parse_state(rx, ss, stlen) in
    let er_out = mem + 75596288 in
    let is_star = (xlen == 0 || (xlen == 1 && (buf_byte(rx, xs) & 255) == 42)) ? 1 : 0 in
    let er_ok = is_star == 1 ? 1 : gsd_at_parse_hex(mem, rx, xs, xlen, er_out) in
    (new_st < 0 || er_ok == 0) ? gsd_at_fmt_err(tx, (0 - 1)) : (
      let args = mem + 75596320 in
      let u = buf_set_u64(args, 0, rx + 13) + buf_set_u64(args, 8, tlen) +
              buf_set_u64(args, 16, req_ep) + buf_set_u64(args, 24, new_st) +
              buf_set_u64(args, 32, rx + rs0) + buf_set_u64(args, 40, srclen) +
              buf_set_u64(args, 48, rx + cs) + buf_set_u64(args, 56, rcplen) +
              buf_set_u64(args, 64, rx + ps) + buf_set_u64(args, 72, paslen) +
              buf_set_u64(args, 80, rx + is0) + buf_set_u64(args, 88, idmlen) +
              buf_set_u64(args, 96, is_star == 1 ? 0 : 1) +
              buf_set_u64(args, 104, is_star == 1 ? 0 : buf_u64(er_out, 0)) in
      let r = gsd_at_eval_commit(mem + (u & 0), args) in
      r < 0 ? gsd_at_fmt_err(tx, r) : (
        r >= 1000 ? (
          let sb = mem + 75563072 + (r - 1000) * 256 in
          gsd_at_fmt_ok(mem, tx, sb, 1)
        ) : (
          let sv = gsd_at_save(mem) in
          let lg = gsd_at_log_commit(mem, r) in
          let sl = gsd_lt_save_leases(mem) in
          let sb = mem + 75563072 + r * 256 in
          (buf_u64(mem, 1832) == 1 && (sv != 1 || lg != 1 || sl != 1)) ? gsd_at_fmt_err(tx, (0 - 9)) : gsd_at_fmt_ok(mem + ((sv + lg + sl) & 0), tx, sb, 2)
        )
      )
    )
  );

/// Built-in selftest for P0 atomic acceptance transaction (PENDING->VERIFIED->ACCEPTED->ACTIVE, stale src, stale epoch, stale root, idempotent retry, conflict).
effect(mmap) fn gsd_st_accept_tx(mem:int) -> int =
  let ui = gsd_at_init(mem) in
  let h = mem + 75563008 + (ui & 0) in
  let sav_rl = buf_u64(mem, 568) in let sav_ep = buf_u64(mem, 2024) in
  let sav_sq = buf_u64(h, 8) in let sav_rt = buf_u64(h, 16) in
  let sav_cn = buf_u64(h, 24) in
  let u_rst = buf_set_u64(h, 8, 0) + buf_set_u64(h, 16, 1469598103934806137) + buf_set_u64(h, 24, 0) + buf_set_u64(mem, 2024, 0) in
  let u_clr_l = iterate(gsd_st_lt_clear_step, 64, 0 + (u_rst & 0), mem) in
  let u_clr_a = buf_set_u64(mem + 75563072, 88, 0) + buf_set_u64(mem + 75563072 + 256, 88, 0) in
  let s = mem + 75596480 in
  let u_s = gsd_emit_pack8(s, 0, 12628, 2) + gsd_emit_pack8(s, 8, 12609, 2) +
            gsd_emit_pack8(s, 16, 14692989458932321, 7) + gsd_emit_w8(s, 24, 3761405301772804978) +
            gsd_emit_pack8(s, 32, 212390338928, 5) + gsd_emit_pack8(s, 40, 3236969, 3) +
            gsd_emit_pack8(s, 48, 15823304659461476, 7) + gsd_emit_pack8(s, 56, 3302505, 3) +
            gsd_emit_pack8(s, 64, 3368041, 3) + gsd_emit_pack8(s, 72, 3433577, 3) +
            gsd_emit_pack8(s, 80, 1936141936, 4) in
  let _ua1 = buf_set_u64(mem + 75496848, 0, 2) + buf_set_u64(mem + 75496848, 8, 2) + buf_set_u64(mem + 75496848, 16, 4) + buf_set_u64(mem + 75496848, 24, 30) + buf_set_u64(mem + 75496848, 32, 100) in
  let ep1 = gsd_lt_claim_explicit(mem + ((u_clr_l + u_clr_a + u_s + _ua1) & 0), s + 8, s, s + 80, mem + 75496848) in
  let args = mem + 75596320 in
  let u0 = buf_set_u64(args, 0, s) + buf_set_u64(args, 8, 2) + buf_set_u64(args, 16, ep1) + buf_set_u64(args, 24, 0) +
           buf_set_u64(args, 32, s + 16) + buf_set_u64(args, 40, 7) + buf_set_u64(args, 48, s + 24) + buf_set_u64(args, 56, 8) +
           buf_set_u64(args, 64, s + 32) + buf_set_u64(args, 72, 5) + buf_set_u64(args, 80, s + 40) + buf_set_u64(args, 88, 3) +
           buf_set_u64(args, 96, 0) + buf_set_u64(args, 104, 0) in
  let r_pend = gsd_at_eval_commit(mem + (u0 & 0), args) in
  let r_dup = gsd_at_eval_commit(mem, args) in
  let u_c = buf_set_u64(args, 80, s + 56) in
  let r_conf = gsd_at_eval_commit(mem + (u_c & 0), args) in
  let u_j = buf_set_u64(args, 24, 2) + buf_set_u64(args, 80, s + 64) in
  let r_jump = gsd_at_eval_commit(mem + (u_j & 0), args) in
  let u_v = buf_set_u64(args, 24, 1) + buf_set_u64(args, 80, s + 56) in
  let u_vps = buf_set_u64(args, 24, 1) + buf_set_u64(args, 32, s + 48) + buf_set_u64(args, 80, s + 64) in
  let r_p_stale_src = gsd_at_eval_commit(mem + (u_vps & 0), args) in
  let u_vr = buf_set_u64(args, 32, s + 16) + buf_set_u64(args, 80, s + 64) in
  let r_ver = gsd_at_eval_commit(mem + (u_v & 0) + (r_p_stale_src & 0) + (u_vr & 0), args) in
  let u_st = buf_set_u64(args, 24, 2) + buf_set_u64(args, 32, s + 48) + buf_set_u64(args, 80, s + 64) in
  let r_stale_src = gsd_at_eval_commit(mem + (u_st & 0), args) in
  let u_epb = buf_set_u64(args, 16, ep1 + 9) + buf_set_u64(args, 32, s + 16) in
  let r_stale_ep = gsd_at_eval_commit(mem + (u_epb & 0), args) in
  let u_rb = buf_set_u64(args, 16, ep1) + buf_set_u64(args, 96, 1) + buf_set_u64(args, 104, 12345) in
  let r_stale_rt = gsd_at_eval_commit(mem + (u_rb & 0), args) in
  let u_a = buf_set_u64(args, 96, 0) + buf_set_u64(args, 24, 2) + buf_set_u64(args, 80, s + 64) in
  let r_acc = gsd_at_eval_commit(mem + (u_a & 0), args) in
  let u_act = buf_set_u64(args, 24, 3) + buf_set_u64(args, 80, s + 72) in
  let r_act = gsd_at_eval_commit(mem + (u_act & 0), args) in
  let seq_end = buf_u64(h, 8) in
  let ok = (ep1 == 1 && r_pend == 0 && r_dup == 1000 && r_conf == (0 - 7) && r_jump == (0 - 4) &&
            r_p_stale_src == (0 - 5) && r_ver == 0 && r_stale_src == (0 - 5) && r_stale_ep == (0 - 3) && r_stale_rt == (0 - 6) &&
            r_acc == 0 && r_act == 0 && seq_end == 4) ? 1 : 0 in
  let u_end = buf_set_u64(mem, 568, sav_rl) + buf_set_u64(mem, 2024, sav_ep) +
              buf_set_u64(h, 8, sav_sq) + buf_set_u64(h, 16, sav_rt) + buf_set_u64(h, 24, sav_cn) +
              buf_set_u64(mem + 75563072, 88, 0) + iterate(gsd_st_lt_clear_step, 64, 0, mem) in
  ok + (u_end & 0);

/// Selftest verifying strict numeric argument parsing rejects non-digits, partial digits, negatives, empty, and >18-digit overflow.
effect(mmap) fn gsd_st_num_args(mem:int) -> int =
  let rx = mem + 2048 in
  let w0 = buf_set_byte(rx, 0, 57) + buf_set_byte(rx, 1, 48) in // "90"
  let v0 = gsd_parse_u64(mem + (w0 & 0), 0, 2) in let ok0 = gsd_u64_field_ok(mem, 0, 2) in
  let w1 = buf_set_byte(rx, 0, 48) in // "0"
  let v1 = gsd_parse_u64(mem + (w1 & 0), 0, 1) in let ok1 = gsd_u64_field_ok(mem, 0, 1) in
  let w2 = buf_set_byte(rx, 0, 97) + buf_set_byte(rx, 1, 98) + buf_set_byte(rx, 2, 99) in // "abc"
  let v2 = gsd_parse_u64(mem + (w2 & 0), 0, 3) in let ok2 = gsd_u64_field_ok(mem, 0, 3) in
  let w3 = buf_set_byte(rx, 0, 49) + buf_set_byte(rx, 1, 50) + buf_set_byte(rx, 2, 97) in // "12a"
  let v3 = gsd_parse_u64(mem + (w3 & 0), 0, 3) in let ok3 = gsd_u64_field_ok(mem, 0, 3) in
  let w4 = buf_set_byte(rx, 0, 45) + buf_set_byte(rx, 1, 53) in // "-5"
  let v4 = gsd_parse_u64(mem + (w4 & 0), 0, 2) in let ok4 = gsd_u64_field_ok(mem, 0, 2) in
  let ok5 = gsd_u64_field_ok(mem, 0, 0) in // empty
  let ok6 = gsd_u64_field_ok(mem, 0, 19) in // >18 digits
  ((v0 == 90 && ok0 == 1 && v1 == 0 && ok1 == 1 && ok2 == 0 && ok3 == 0 && ok4 == 0 && ok5 == 0 && ok6 == 0) ? 1 : 0) + ((v2 + v3 + v4) & 0);

/// Deterministic fail-closed pre-swap readiness check for an ACT1 acceptance slot (1=ready, 0=reject).
effect(mmap) fn gsd_at_preswap_ready(mem:int, slot:int) -> int =
  (slot < 0 || slot >= 64) ? 0 : (
    let h = mem + 75563008 in
    let sb = mem + 75563072 + slot * 256 in
    let st = buf_u64(sb, 0) in
    let ep = buf_u64(sb, 8) in
    let sq = buf_u64(sb, 16) in
    let hsq = buf_u64(h, 8) in
    let pr = buf_u64(sb, 24) in
    let nr = buf_u64(sb, 32) in
    let dg = buf_u64(sb, 40) in
    let tl = buf_u64(sb, 48) in
    let sl = buf_u64(sb, 56) in
    let rl = buf_u64(sb, 64) in
    let pl = buf_u64(sb, 72) in
    let il = buf_u64(sb, 80) in
    ((st == 2 || st == 3) && ep > 0 && sq > 0 && sq <= hsq &&
     pr != 0 && nr != 0 && dg != 0 &&
     tl >= 1 && tl <= 31 && sl >= 7 && sl <= 31 &&
     rl >= 8 && rl <= 31 && pl >= 1 && pl <= 31 && il >= 1 && il <= 31) ? 1 : 0
  );

/// Built-in selftest verifying deterministic pre-swap readiness gating (valid ACCEPTED/ACTIVE vs bad bounds/fields).
effect(mmap) fn gsd_st_preswap_ready(mem:int) -> int =
  let ui = gsd_at_init(mem) in
  let h = mem + 75563008 + (ui & 0) in
  let sb = mem + 75563072 in
  let s_hsq = buf_u64(h, 8) in
  let s0 = buf_u64(sb, 0) in let s1 = buf_u64(sb, 8) in let s2 = buf_u64(sb, 16) in
  let s3 = buf_u64(sb, 24) in let s4 = buf_u64(sb, 32) in let s5 = buf_u64(sb, 40) in
  let s6 = buf_u64(sb, 48) in let s7 = buf_u64(sb, 56) in let s8 = buf_u64(sb, 64) in
  let s9 = buf_u64(sb, 72) in let s10 = buf_u64(sb, 80) in
  let u_oob = gsd_at_preswap_ready(mem, 0 - 1) + gsd_at_preswap_ready(mem, 64) in
  let u0 = buf_set_u64(h, 8, 5) +
           buf_set_u64(sb, 0, 2) + buf_set_u64(sb, 8, 1) + buf_set_u64(sb, 16, 5) +
           buf_set_u64(sb, 24, 11) + buf_set_u64(sb, 32, 22) + buf_set_u64(sb, 40, 33) +
           buf_set_u64(sb, 48, 2) + buf_set_u64(sb, 56, 7) + buf_set_u64(sb, 64, 8) +
           buf_set_u64(sb, 72, 5) + buf_set_u64(sb, 80, 3) in
  let ok_acc = gsd_at_preswap_ready(mem + (u0 & 0), 0) in
  let u_act = buf_set_u64(sb, 0, 3) in
  let ok_act = gsd_at_preswap_ready(mem + (u_act & 0), 0) in
  let u_pnd = buf_set_u64(sb, 0, 0) in
  let rej_pnd = gsd_at_preswap_ready(mem + (u_pnd & 0), 0) in
  let u_ver = buf_set_u64(sb, 0, 1) in
  let rej_ver = gsd_at_preswap_ready(mem + (u_ver & 0), 0) in
  let u_seq = buf_set_u64(sb, 0, 2) + buf_set_u64(sb, 16, 6) in
  let rej_seq = gsd_at_preswap_ready(mem + (u_seq & 0), 0) in
  let u_dig = buf_set_u64(sb, 16, 5) + buf_set_u64(sb, 40, 0) in
  let rej_dig = gsd_at_preswap_ready(mem + (u_dig & 0), 0) in
  let u_src = buf_set_u64(sb, 40, 33) + buf_set_u64(sb, 56, 6) in
  let rej_src = gsd_at_preswap_ready(mem + (u_src & 0), 0) in
  let u_ep = buf_set_u64(sb, 56, 7) + buf_set_u64(sb, 8, 0) in
  let rej_ep = gsd_at_preswap_ready(mem + (u_ep & 0), 0) in
  let u_rst = buf_set_u64(h, 8, s_hsq) +
              buf_set_u64(sb, 0, s0) + buf_set_u64(sb, 8, s1) + buf_set_u64(sb, 16, s2) +
              buf_set_u64(sb, 24, s3) + buf_set_u64(sb, 32, s4) + buf_set_u64(sb, 40, s5) +
              buf_set_u64(sb, 48, s6) + buf_set_u64(sb, 56, s7) + buf_set_u64(sb, 64, s8) +
              buf_set_u64(sb, 72, s9) + buf_set_u64(sb, 80, s10) in
  ((u_oob == 0 && ok_acc == 1 && ok_act == 1 && rej_pnd == 0 && rej_ver == 0 &&
    rej_seq == 0 && rej_dig == 0 && rej_src == 0 && rej_ep == 0) ? 1 : 0) + (u_rst & 0);

/// Executes the built-in self-test suite across daemon subsystems and exits with pass/fail status.
effect(mmap, clock_gettime, write, exit_group) fn gsd_selftest_mode(mem:int) -> int =
  let c1 = gsd_st_gsatls1(mem) in let c2 = gsd_st_shake256(mem) in let c3 = gsd_st_clock(mem) in let c4 = gsd_st_hist7(mem) in let c5 = gsd_st_dblbuf(mem) in let c6 = gsd_st_arena_guard(mem) in let c7 = gsd_st_stat_cache(mem) in let c8 = gsd_st_sym_delta(mem) in let c9 = gsd_st_sock_contract(mem) in let c10 = gsd_st_tri_chunk(mem) in let c11 = gsd_st_brief(mem) in let c12 = gsd_st_swarm_ready(mem) in let c13 = gsd_st_lease_triad(mem) in let c14 = gsd_st_accept_tx(mem) in let c15 = gsd_st_num_args(mem) in let c16 = gsd_st_gcra(mem) in let c17 = gsd_st_preswap_ready(mem) in
  let ok = (c1 == 1 && c2 == 1 && c3 == 1 && c4 == 1 && c5 == 1 && c6 == 1 && c7 == 1 && c8 == 1 && c9 == 1 && c10 == 1 && c11 == 1 && c12 == 1 && c13 == 1 && c14 == 1 && c15 == 1 && c16 == 1 && c17 == 1) ? 1 : 0 in let out = mem + 61440 in
  let p = gsd_emit_w8(out, 0, 6076276550511904083) in // "SELFTEST"
  let p = ok == 1 ? gsd_emit_pack8(out, p, 541806368, 4) : gsd_emit_pack8(out, p, 138820076832, 5) in // " OK " / " ERR "
  let p = gsd_emit_w8(out, p, 4409432419818632039) in // "gsatls1="
  let p = gsd_emit_b(out, p, 48 + c1) in
  let p = gsd_emit_w8(out, p, 3833237744715854624) in // " shake25"
  let p = gsd_emit_pack8(out, p, 15670, 2) in // "6="
  let p = gsd_emit_b(out, p, 48 + c2) in
  let p = gsd_emit_pack8(out, p, 17288048394658592, 7) in // " clock="
  let p = gsd_emit_b(out, p, 48 + c3) in
  let p = gsd_emit_pack8(out, p, 17230946871371808, 7) in // " hist7="
  let p = gsd_emit_b(out, p, 48 + c4) in
  let p = gsd_emit_w8(out, p, 4424352749523723296) in // " dblbuf="
  let p = gsd_emit_b(out, p, 48 + c5) in
  let p = gsd_emit_pack8(out, p, 17277100355641632, 7) in // " arena="
  let p = gsd_emit_b(out, p, 48 + c6) in let p = gsd_emit_b(out, p, 10) in let w = sys_write(1, out, p) in
  sys_exit((ok == 1 ? 0 : 1) + (w & 0));

/// Entry point for gsd_resident daemon handling selftest, WAL audit, socket activation, and epoll event loop.
effect(mmap, net_tcp, proc, clock_gettime, read, write, close, fs_ro, fs_rw, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(75644928) in let u_sig = gsd_ignore_sigpipe(mem + 1024) in let u_gc = gsd_gcra_init(mem) in let u_ep = buf_set_u64(mem, 512, 1 + ((u_sig + u_gc) & 0)) in let u_tx = buf_set_u64(mem, 520, 0) in
  let u_sp = gsd_write_sock_path(mem + 1280) in let u_wp = gsd_write_wal_path(mem + 1344) in let u_ap = gsd_write_apl_path(mem + 1600) in let u_rc = gwl_keccak_init_rc(mem + 35717280) in
  let _uf = gsd_cmdline_has_unknown_flag(mem + (u_rc & 0)) == 1 ? gsd_usage_exit() : 0 in
  let _st = gsd_cmdline_has_selftest(mem + (_uf & 0)) == 1 ? gsd_selftest_mode(mem) : 0 in let u_cp = gsd_write_ckp_path(mem + 35718528) in
  let u_ct = gsd_write_ckp_tmp_path(mem + 35718592) in let u_cd = gsd_write_ckp_dir_path(mem + 35718656) in let u_wk = gsd_load_wal_key(mem + ((u_rc + u_cp + u_ct + u_cd) & 0)) in
  let u_wc = buf_set_u64(mem + (u_wk & 0), 1848, 0) + buf_set_u64(mem, 1856, 0) + buf_set_u64(mem, 1864, 0) in
  let _aw = gsd_cmdline_has_audit_wal(mem + (u_wc & 0)) == 1 ? gsd_audit_wal_mode(mem) : 0 in let u_lp = gsd_write_leases_path(mem + 75530272) + gsd_write_leases_tmp_path(mem + 75530304) + gsd_write_accept_path(mem + 75595968) + gsd_write_accept_tmp_path(mem + 75596032) + gsd_write_accept_log_path(mem + 75596096) in let u_ck = gsd_load_ckp(mem + ((u_wc + u_lp) & 0)) in let u_ll = gsd_lt_load_leases(mem + (u_ck & 0)) in let u_al = gsd_at_load(mem + (u_ll & 0)) in let _af = u_al < 0 ? gsd_at_load_abort(u_al) : 0 in let u_ck = u_ck + ((u_ll + u_al + _af) & 0) in
  let u_ws = buf_set_u64(mem + (u_ck & 0), 1824, 0) in let rfd = sys_openat(0 - 100, mem + 1344 + (u_ws & 0), 131072, 0) in
  let r_done = rfd >= 0 ? (
    let u_rfd = buf_set_u64(mem, 1800, rfd) in let rr = iterate(gsd_wal_replay_chunk, 4096, 0, mem + (u_rfd & 0)) in let rc = sys_close(rfd) in
    (rr + rc) & 0
  ) : 0 in
  let h0 = gsd_recompute_head(mem + ((u_ep + u_tx + u_sp + u_wp + u_ap + r_done) & 0)) in let a5_0 = gsd_atlas5_fp(mem + (h0 & 0)) in let c_ok = gsd_atlas_cache_load(mem + (a5_0 & 0), a5_0) in
  let a0 = c_ok == 1 ? 1 : (
    let r0 = gsd_reload_atlas_atomic(mem) in let cs0 = r0 == 1 ? gsd_atlas_cache_save(mem, a5_0) : 0 in
    r0 + (cs0 & 0)
  ) in
  let ap0 = gsd_apl_replay(mem + (a0 & 0)) in let ap_0 = gsd_apl_fp(mem + (ap0 & 0)) in let sfp0 = buf_set_u64(mem, 1728, a5_0) in let sfpa = buf_set_u64(mem, 1752, ap_0 + (sfp0 & 0)) in
  let sfp1 = buf_set_u64(mem, 984, (a0 == 1 ? 1 : 0) + (sfpa & 0)) in let _mp0 = gsd_meta_publish(mem + (sfp1 & 0), a5_0, ap_0) in
  let wfd = sys_openat(0 - 100, mem + 1344 + ((sfp1 + _mp0) & 0), 132161, 384) in let u_wfd = buf_set_u64(mem, 536, wfd) in let afd = sys_openat(0 - 100, mem + 1600, 132161, 384) in let u_afd = buf_set_u64(mem, 960, afd) in
  let listen_fd = gsd_detect_listen_fd(mem + ((ap0 + u_wfd + u_afd) & 0)) in
  let srv = listen_fd >= 3 ? listen_fd : (
    let ul = sys_unlinkat(0 - 100, mem + 1280, 0) in let sa = mem + 1024 in let u_af = buf_set_byte(sa, 0, 1) + buf_set_byte(sa, 1, 0) in let u_sa = gsd_write_sock_path(sa + 2) in let s = sys_socket(1, 1, 0) in
    s < 0 ? sys_exit(10 + ((ul + u_af + u_sa) & 0)) : (
      let rb = sys_bind(s, sa, 24) in
      rb != 0 ? (let c = sys_close(s) in sys_exit(11 + (c & 0))) : (
        let rl = sys_listen(s, 4096) in
        rl != 0 ? (let c = sys_close(s) in sys_exit(12 + (c & 0))) : s
      )
    )
  ) in
  let u_s = buf_set_u64(mem, 544, srv) in
  let u_clr = iterate(gsd_ep_clear_step, 1024, 0, mem + (u_s & 0)) in
  let ep = sys_epoll_create1(0) in
  let ev_add = mem + 73600000 in
  let ep_ok = ep >= 0 ? (let ue = gsd_ep_put_ev(ev_add, 1, srv) in sys_epoll_ctl(ep, 1, srv, ev_add + ((u_clr + ue) & 0)) >= 0 ? 1 : 0) : 0 in
  let lp = ep_ok == 1 ? (let u_epfd = buf_set_u64(mem, 73636928, ep) + buf_set_u64(mem, 73636960, 0) in iterate(gsd_ep_step, 1000000000, 0, mem + (u_epfd & 0))) : iterate(gsd_accept_step, 1000000000, 0, mem) in
  let cep = ep >= 0 ? sys_close(ep) : 0 in
  let cs = sys_close(srv) + (cep & 0) in let cw = wfd >= 0 ? sys_close(wfd) : 0 in let ca = afd >= 0 ? sys_close(afd) : 0 in
  sys_exit((lp + cs + cw + ca) & 0);
