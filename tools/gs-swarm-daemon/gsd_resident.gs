// tools/gs-swarm-daemon/gsd_resident.gs
// Live Resident Zero-Libc Pure-GS Swarm & RAM Atlas Daemon (gsd-ipc.service)
// Socket: /run/gsd/gsd-ipc.sock (AF_UNIX, SOCK_STREAM; conflict-free from gsd.service --xnode)
// WAL:    /var/lib/gsd/gsd.wal (16-byte fixed records: epoch_u32, shard_u32, val_u64)
// Commands (ASCII line protocol over persistent AF_UNIX socket):
//   PING                  -> PONG gsd-v2\n
//   STATUS                -> OK epoch=<E> tx=<T> head=<H> atlas_syms=<S>\n
//   TX <shard> <val>      -> OCC 64-shard update + WAL append + TREE_HEAD -> OK ...\n
//   FLUSH                 -> advance epoch + WAL marker -> OK ...\n
//   ATLAS_BOOT            -> stream cached evolution/atlas-boot.txt from RAM (<1ms)\n
//   ATLAS_ROADMAP         -> stream cached evolution/atlas-roadmap.tsv from RAM (<1ms)\n
//   ATLAS_DEBT            -> stream cached evolution/atlas-debt.tsv from RAM (<1ms)\n
//   ATLAS_FIND <query>    -> RAM substring search across all indexed functions (max 50 lines)\n
//   ATLAS_RELOAD          -> reload evolution/atlas-* into RAM -> OK reloaded boot=<B> syms=<S>\n
//   <invalid>             -> ERR bad_cmd\n

// Memory layout in 8 MiB mmap arena (base = mem):
//   [0..511]        64 x u64 shard state hashes
//   [512..519]      u64 epoch (starts at 1)
//   [520..527]      u64 tx_count
//   [528..535]      u64 tree_head (62-bit FNV-1a over 64 shards)
//   [536..543]      u64 wal_fd
//   [544..551]      u64 srv_fd
//   [552..559]      u64 err_count
//   [560..567]      u64 boot_len
//   [568..575]      u64 roadmap_len
//   [576..583]      u64 debt_len
//   [584..591]      u64 syms_len
//   [704..799]      scratch for file read & RAM search
//   [1024..1151]    sockaddr_un (sun_family=1 + "/run/gsd/gsd-ipc.sock\0", len=24)
//   [1280..1343]    sock_path "/run/gsd/gsd-ipc.sock\0" (22 bytes)
//   [1344..1407]    wal_path  "/var/lib/gsd/gsd.wal\0" (21 bytes)
//   [1408..1535]    atlas_path scratch (128 bytes)
//   [1536..1599]    wal_rec (16 bytes)
//   [2048..3071]    rx_buf (1024 bytes)
//   [4096..65535]   tx_buf (61440 bytes)
//   [65536..131071] boot_buf (64 KiB)
//   [131072..196607] roadmap_buf (64 KiB)
//   [196608..262143] debt_buf (64 KiB)
//   [262144..8388607] syms_buf (~7.75 MiB)

effect(mmap) fn gsd_put_u32(b:int, off:int, v:int) -> int =
  let a = buf_set_byte(b, off, v & 255) in
  let c = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let d = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let e = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  (a + c + d + e) & 0;

effect(mmap) fn gsd_get_u32(b:int, off:int) -> int =
  (buf_byte(b, off) & 255) |
  ((buf_byte(b, off + 1) & 255) << 8) |
  ((buf_byte(b, off + 2) & 255) << 16) |
  ((buf_byte(b, off + 3) & 255) << 24);

effect(mmap) fn gsd_put_u64(b:int, off:int, v:int) -> int =
  let lo = gsd_put_u32(b, off, v & 4294967295) in
  let hi = gsd_put_u32(b, off + 4, (v >> 32) & 4294967295) in
  (lo + hi) & 0;

effect(mmap) fn gsd_get_u64(b:int, off:int) -> int =
  (gsd_get_u32(b, off) & 4294967295) |
  ((gsd_get_u32(b, off + 4) & 4294967295) << 32);

effect(mmap) fn gsd_mix62(h:int, v:int) -> int =
  let x = ((h ^ (v & 4611686018427387903)) * 1099511628211) & 4611686018427387903 in
  x == 0 ? 1 : x;

effect(mmap) fn gsd_head_step(h:int, i:int, mem:int) -> int =
  gsd_mix62(h, gsd_get_u64(mem, i * 8));

effect(mmap) fn gsd_recompute_head(mem:int) -> int =
  let h = iterate(gsd_head_step, 64, 1469598103934665603, mem) in
  let u = gsd_put_u64(mem, 528, h) in
  h + (u & 0);

effect(mmap) fn gsd_apply_rec(mem:int, ep:int, sh:int, val:int) -> int =
  let s = sh & 63 in
  let u_ep = ep > gsd_get_u64(mem, 512) ? gsd_put_u64(mem, 512, ep) : 0 in
  sh == 255 ? (u_ep & 0) : (
    let prev = gsd_get_u64(mem, s * 8) in
    let nxt = gsd_mix62(prev == 0 ? (1000003 + s) : prev, val) in
    let u0 = gsd_put_u64(mem, s * 8, nxt) in
    let u1 = gsd_put_u64(mem, 520, gsd_get_u64(mem, 520) + 1) in
    (u_ep + u0 + u1) & 0
  );

effect(mmap) fn gsd_replay_step(mem:int, i:int, rbuf:int) -> int =
  let off = i * 16 in
  let ep = gsd_get_u32(rbuf, off) in
  let sh = gsd_get_u32(rbuf, off + 4) in
  let val = gsd_get_u64(rbuf, off + 8) in
  let u = ep > 0 ? gsd_apply_rec(mem, ep, sh, val) : 0 in
  mem + (u & 0);

effect(mmap) fn gsd_emit_b(out:int, pos:int, c:int) -> int =
  let u = buf_set_byte(out, pos, c & 255) in pos + 1 + (u & 0);

effect(mmap) fn gsd_write_sock_path(dst:int) -> int =
  // "/run/gsd/gsd-ipc.sock\0" (22 bytes)
  let p = gsd_emit_b(dst, 0, 47) in
  let p = gsd_emit_b(dst, p, 114) in
  let p = gsd_emit_b(dst, p, 117) in
  let p = gsd_emit_b(dst, p, 110) in
  let p = gsd_emit_b(dst, p, 47) in
  let p = gsd_emit_b(dst, p, 103) in
  let p = gsd_emit_b(dst, p, 115) in
  let p = gsd_emit_b(dst, p, 100) in
  let p = gsd_emit_b(dst, p, 47) in
  let p = gsd_emit_b(dst, p, 103) in
  let p = gsd_emit_b(dst, p, 115) in
  let p = gsd_emit_b(dst, p, 100) in
  let p = gsd_emit_b(dst, p, 45) in
  let p = gsd_emit_b(dst, p, 105) in
  let p = gsd_emit_b(dst, p, 112) in
  let p = gsd_emit_b(dst, p, 99) in
  let p = gsd_emit_b(dst, p, 46) in
  let p = gsd_emit_b(dst, p, 115) in
  let p = gsd_emit_b(dst, p, 111) in
  let p = gsd_emit_b(dst, p, 99) in
  let p = gsd_emit_b(dst, p, 107) in
  let p = gsd_emit_b(dst, p, 0) in
  p & 0;

effect(mmap) fn gsd_write_wal_path(dst:int) -> int =
  // "/var/lib/gsd/gsd.wal\0" (21 bytes)
  let p = gsd_emit_b(dst, 0, 47) in
  let p = gsd_emit_b(dst, p, 118) in
  let p = gsd_emit_b(dst, p, 97) in
  let p = gsd_emit_b(dst, p, 114) in
  let p = gsd_emit_b(dst, p, 47) in
  let p = gsd_emit_b(dst, p, 108) in
  let p = gsd_emit_b(dst, p, 105) in
  let p = gsd_emit_b(dst, p, 98) in
  let p = gsd_emit_b(dst, p, 47) in
  let p = gsd_emit_b(dst, p, 103) in
  let p = gsd_emit_b(dst, p, 115) in
  let p = gsd_emit_b(dst, p, 100) in
  let p = gsd_emit_b(dst, p, 47) in
  let p = gsd_emit_b(dst, p, 103) in
  let p = gsd_emit_b(dst, p, 115) in
  let p = gsd_emit_b(dst, p, 100) in
  let p = gsd_emit_b(dst, p, 46) in
  let p = gsd_emit_b(dst, p, 119) in
  let p = gsd_emit_b(dst, p, 97) in
  let p = gsd_emit_b(dst, p, 108) in
  let p = gsd_emit_b(dst, p, 0) in
  p & 0;

effect(mmap) fn gsd_write_atlas_prefix(dst:int) -> int =
  // "/srv/projects/gs-code/evolution/atlas-" (38 bytes)
  let p = gsd_emit_b(dst, 0, 47) in
  let p = gsd_emit_b(dst, p, 115) in
  let p = gsd_emit_b(dst, p, 114) in
  let p = gsd_emit_b(dst, p, 118) in
  let p = gsd_emit_b(dst, p, 47) in
  let p = gsd_emit_b(dst, p, 112) in
  let p = gsd_emit_b(dst, p, 114) in
  let p = gsd_emit_b(dst, p, 111) in
  let p = gsd_emit_b(dst, p, 106) in
  let p = gsd_emit_b(dst, p, 101) in
  let p = gsd_emit_b(dst, p, 99) in
  let p = gsd_emit_b(dst, p, 116) in
  let p = gsd_emit_b(dst, p, 115) in
  let p = gsd_emit_b(dst, p, 47) in
  let p = gsd_emit_b(dst, p, 103) in
  let p = gsd_emit_b(dst, p, 115) in
  let p = gsd_emit_b(dst, p, 45) in
  let p = gsd_emit_b(dst, p, 99) in
  let p = gsd_emit_b(dst, p, 111) in
  let p = gsd_emit_b(dst, p, 100) in
  let p = gsd_emit_b(dst, p, 101) in
  let p = gsd_emit_b(dst, p, 47) in
  let p = gsd_emit_b(dst, p, 101) in
  let p = gsd_emit_b(dst, p, 118) in
  let p = gsd_emit_b(dst, p, 111) in
  let p = gsd_emit_b(dst, p, 108) in
  let p = gsd_emit_b(dst, p, 117) in
  let p = gsd_emit_b(dst, p, 116) in
  let p = gsd_emit_b(dst, p, 105) in
  let p = gsd_emit_b(dst, p, 111) in
  let p = gsd_emit_b(dst, p, 110) in
  let p = gsd_emit_b(dst, p, 47) in
  let p = gsd_emit_b(dst, p, 97) in
  let p = gsd_emit_b(dst, p, 116) in
  let p = gsd_emit_b(dst, p, 108) in
  let p = gsd_emit_b(dst, p, 97) in
  let p = gsd_emit_b(dst, p, 115) in
  gsd_emit_b(dst, p, 45);

effect(mmap) fn gsd_write_atlas_path(dst:int, kind:int) -> int =
  let p = gsd_write_atlas_prefix(dst) in
  // kind 0: boot.txt
  kind == 0 ? (
    let p = gsd_emit_b(dst, p, 98) in
    let p = gsd_emit_b(dst, p, 111) in
    let p = gsd_emit_b(dst, p, 111) in
    let p = gsd_emit_b(dst, p, 116) in
    let p = gsd_emit_b(dst, p, 46) in
    let p = gsd_emit_b(dst, p, 116) in
    let p = gsd_emit_b(dst, p, 120) in
    let p = gsd_emit_b(dst, p, 116) in
    gsd_emit_b(dst, p, 0) & 0
  ) :
  // kind 1: roadmap.tsv
  kind == 1 ? (
    let p = gsd_emit_b(dst, p, 114) in
    let p = gsd_emit_b(dst, p, 111) in
    let p = gsd_emit_b(dst, p, 97) in
    let p = gsd_emit_b(dst, p, 100) in
    let p = gsd_emit_b(dst, p, 109) in
    let p = gsd_emit_b(dst, p, 97) in
    let p = gsd_emit_b(dst, p, 112) in
    let p = gsd_emit_b(dst, p, 46) in
    let p = gsd_emit_b(dst, p, 116) in
    let p = gsd_emit_b(dst, p, 115) in
    let p = gsd_emit_b(dst, p, 118) in
    gsd_emit_b(dst, p, 0) & 0
  ) :
  // kind 2: debt.tsv
  kind == 2 ? (
    let p = gsd_emit_b(dst, p, 100) in
    let p = gsd_emit_b(dst, p, 101) in
    let p = gsd_emit_b(dst, p, 98) in
    let p = gsd_emit_b(dst, p, 116) in
    let p = gsd_emit_b(dst, p, 46) in
    let p = gsd_emit_b(dst, p, 116) in
    let p = gsd_emit_b(dst, p, 115) in
    let p = gsd_emit_b(dst, p, 118) in
    gsd_emit_b(dst, p, 0) & 0
  ) : (
    // kind 3: symbols.tsv
    let p = gsd_emit_b(dst, p, 115) in
    let p = gsd_emit_b(dst, p, 121) in
    let p = gsd_emit_b(dst, p, 109) in
    let p = gsd_emit_b(dst, p, 98) in
    let p = gsd_emit_b(dst, p, 111) in
    let p = gsd_emit_b(dst, p, 108) in
    let p = gsd_emit_b(dst, p, 115) in
    let p = gsd_emit_b(dst, p, 46) in
    let p = gsd_emit_b(dst, p, 116) in
    let p = gsd_emit_b(dst, p, 115) in
    let p = gsd_emit_b(dst, p, 118) in
    gsd_emit_b(dst, p, 0) & 0
  );

effect(mmap, read) fn gsd_read_loop_step(tot:int, i:int, mem:int) -> int =
  let fd = gsd_get_u64(mem, 704) in
  let dst = gsd_get_u64(mem, 712) in
  let maxl = gsd_get_u64(mem, 720) in
  let done = gsd_get_u64(mem, 728) in
  (done == 1 || tot >= maxl) ? tot : (
    let rem = maxl - tot in
    let n = sys_read(fd, dst + tot, rem) in
    n <= 0 ? (let u = gsd_put_u64(mem, 728, 1) in tot + ((u + i) & 0)) : (tot + n + (i & 0))
  );

effect(mmap, fs_ro, read, close) fn gsd_load_atlas_file(mem:int, kind:int, dst:int, maxl:int) -> int =
  let pbuf = mem + 1408 in
  let u0 = gsd_write_atlas_path(pbuf, kind) in
  let fd = sys_openat(0 - 100, pbuf + (u0 & 0), 0, 0) in
  fd < 0 ? 0 : (
    let u1 = gsd_put_u64(mem, 704, fd) in
    let u2 = gsd_put_u64(mem, 712, dst) in
    let u3 = gsd_put_u64(mem, 720, maxl) in
    let u4 = gsd_put_u64(mem, 728, 0) in
    let tot = iterate(gsd_read_loop_step, 16, 0, mem + ((u1 + u2 + u3 + u4) & 0)) in
    let cl = sys_close(fd) in
    tot + (cl & 0)
  );

/// Load all 4 Living Atlas artifacts into resident RAM cache.
effect(mmap, fs_ro, read, close) fn gsd_reload_atlas(mem:int) -> int =
  let b0 = gsd_load_atlas_file(mem, 0, mem + 65536, 65535) in
  let u0 = gsd_put_u64(mem, 560, b0) in
  let b1 = gsd_load_atlas_file(mem, 1, mem + 131072, 65535) in
  let u1 = gsd_put_u64(mem, 568, b1) in
  let b2 = gsd_load_atlas_file(mem, 2, mem + 196608, 65535) in
  let u2 = gsd_put_u64(mem, 576, b2) in
  let b3 = gsd_load_atlas_file(mem, 3, mem + 262144, 8126000) in
  let u3 = gsd_put_u64(mem, 584, b3) in
  (u0 + u1 + u2 + u3) & 0;

effect(mmap) fn gsd_emit_hex_nib(out:int, pos:int, nib:int) -> int =
  let n = nib & 15 in
  gsd_emit_b(out, pos, n < 10 ? (48 + n) : (87 + n));

effect(mmap) fn gsd_emit_hex16_step(pos:int, i:int, ctx:int) -> int =
  let out = gsd_get_u64(ctx, 0) in
  let val = gsd_get_u64(ctx, 8) in
  let shift = (15 - i) * 4 in
  gsd_emit_hex_nib(out, pos, (val >> shift) & 15);

effect(mmap) fn gsd_emit_hex16(mem:int, out:int, pos:int, val:int) -> int =
  let u0 = gsd_put_u64(mem, 600, out) in
  let u1 = gsd_put_u64(mem, 608, val) in
  iterate(gsd_emit_hex16_step, 16, pos + ((u0 + u1) & 0), mem + 600);

effect(mmap) fn gsd_emit_dec_rev_step(st:int, i:int, mem:int) -> int =
  let n = gsd_get_u64(mem, 624) in
  let cnt = gsd_get_u64(mem, 632) in
  (n == 0 && cnt > 0) ? st : (
    let d = n - ((n / 10) * 10) in
    let u0 = buf_set_byte(mem + 640, cnt, 48 + d) in
    let u1 = gsd_put_u64(mem, 624, n / 10) in
    let u2 = gsd_put_u64(mem, 632, cnt + 1) in
    st + ((u0 + u1 + u2 + i) & 0)
  );

effect(mmap) fn gsd_emit_dec_copy_step(pos:int, i:int, mem:int) -> int =
  let cnt = gsd_get_u64(mem, 632) in
  let out = gsd_get_u64(mem, 616) in
  gsd_emit_b(out, pos, buf_byte(mem + 640, (cnt - 1) - i));

effect(mmap) fn gsd_emit_u64_dec(mem:int, out:int, pos:int, val:int) -> int =
  let u0 = gsd_put_u64(mem, 616, out) in
  let u1 = gsd_put_u64(mem, 624, val < 0 ? 0 : val) in
  let u2 = gsd_put_u64(mem, 632, 0) in
  let r0 = iterate(gsd_emit_dec_rev_step, 20, 0, mem + ((u0 + u1 + u2) & 0)) in
  let cnt = gsd_get_u64(mem, 632) in
  iterate(gsd_emit_dec_copy_step, cnt, pos + (r0 & 0), mem);

effect(mmap) fn gsd_format_status(mem:int, out:int) -> int =
  // "OK epoch=<E> tx=<T> head=<H16> atlas_syms=<S>\n"
  let p = gsd_emit_b(out, 0, 79) in
  let p = gsd_emit_b(out, p, 75) in
  let p = gsd_emit_b(out, p, 32) in
  let p = gsd_emit_b(out, p, 101) in
  let p = gsd_emit_b(out, p, 112) in
  let p = gsd_emit_b(out, p, 111) in
  let p = gsd_emit_b(out, p, 99) in
  let p = gsd_emit_b(out, p, 104) in
  let p = gsd_emit_b(out, p, 61) in
  let p = gsd_emit_u64_dec(mem, out, p, gsd_get_u64(mem, 512)) in
  let p = gsd_emit_b(out, p, 32) in
  let p = gsd_emit_b(out, p, 116) in
  let p = gsd_emit_b(out, p, 120) in
  let p = gsd_emit_b(out, p, 61) in
  let p = gsd_emit_u64_dec(mem, out, p, gsd_get_u64(mem, 520)) in
  let p = gsd_emit_b(out, p, 32) in
  let p = gsd_emit_b(out, p, 104) in
  let p = gsd_emit_b(out, p, 101) in
  let p = gsd_emit_b(out, p, 97) in
  let p = gsd_emit_b(out, p, 100) in
  let p = gsd_emit_b(out, p, 61) in
  let p = gsd_emit_hex16(mem, out, p, gsd_get_u64(mem, 528)) in
  let p = gsd_emit_b(out, p, 32) in
  let p = gsd_emit_b(out, p, 97) in
  let p = gsd_emit_b(out, p, 116) in
  let p = gsd_emit_b(out, p, 108) in
  let p = gsd_emit_b(out, p, 97) in
  let p = gsd_emit_b(out, p, 115) in
  let p = gsd_emit_b(out, p, 95) in
  let p = gsd_emit_b(out, p, 115) in
  let p = gsd_emit_b(out, p, 121) in
  let p = gsd_emit_b(out, p, 109) in
  let p = gsd_emit_b(out, p, 115) in
  let p = gsd_emit_b(out, p, 61) in
  let p = gsd_emit_u64_dec(mem, out, p, gsd_get_u64(mem, 584)) in
  gsd_emit_b(out, p, 10);

effect(mmap) fn gsd_format_pong(out:int) -> int =
  // "PONG gsd-v2\n" (12 bytes)
  let p = gsd_emit_b(out, 0, 80) in
  let p = gsd_emit_b(out, p, 79) in
  let p = gsd_emit_b(out, p, 78) in
  let p = gsd_emit_b(out, p, 71) in
  let p = gsd_emit_b(out, p, 32) in
  let p = gsd_emit_b(out, p, 103) in
  let p = gsd_emit_b(out, p, 115) in
  let p = gsd_emit_b(out, p, 100) in
  let p = gsd_emit_b(out, p, 45) in
  let p = gsd_emit_b(out, p, 118) in
  let p = gsd_emit_b(out, p, 50) in
  gsd_emit_b(out, p, 10);

effect(mmap) fn gsd_format_err(out:int) -> int =
  // "ERR bad_cmd\n" (12 bytes)
  let p = gsd_emit_b(out, 0, 69) in
  let p = gsd_emit_b(out, p, 82) in
  let p = gsd_emit_b(out, p, 82) in
  let p = gsd_emit_b(out, p, 32) in
  let p = gsd_emit_b(out, p, 98) in
  let p = gsd_emit_b(out, p, 97) in
  let p = gsd_emit_b(out, p, 100) in
  let p = gsd_emit_b(out, p, 95) in
  let p = gsd_emit_b(out, p, 99) in
  let p = gsd_emit_b(out, p, 109) in
  let p = gsd_emit_b(out, p, 100) in
  gsd_emit_b(out, p, 10);

effect(mmap) fn gsd_parse_u64_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in
  let pos = gsd_get_u64(mem, 672) in
  let lim = gsd_get_u64(mem, 680) in
  let done = gsd_get_u64(mem, 688) in
  let idx = pos + i in
  (done == 1 || idx >= lim) ? acc : (
    let c = buf_byte(rx, idx) in
    (c >= 48 && c <= 57) ? (
      let u = gsd_put_u64(mem, 696, idx + 1) in
      (acc * 10) + (c - 48) + (u & 0)
    ) : (
      let u = gsd_put_u64(mem, 688, 1) in
      acc + (u & 0)
    )
  );

effect(mmap) fn gsd_parse_u64(mem:int, start:int, lim:int) -> int =
  let u0 = gsd_put_u64(mem, 672, start) in
  let u1 = gsd_put_u64(mem, 680, lim) in
  let u2 = gsd_put_u64(mem, 688, 0) in
  let u3 = gsd_put_u64(mem, 696, start) in
  iterate(gsd_parse_u64_step, 20, 0, mem + ((u0 + u1 + u2 + u3) & 0));

effect(mmap, write) fn gsd_wal_append(mem:int, ep:int, sh:int, val:int) -> int =
  let rec = mem + 1536 in
  let u0 = gsd_put_u32(rec, 0, ep) in
  let u1 = gsd_put_u32(rec, 4, sh) in
  let u2 = gsd_put_u64(rec, 8, val) in
  let wfd = gsd_get_u64(mem, 536) in
  wfd >= 0 ? sys_write(wfd, rec + ((u0 + u1 + u2) & 0), 16) : 0;

// --- Fast O(N) RAM substring search across atlas-symbols.tsv ---
effect(mmap) fn gsd_match_at_step(ok:int, j:int, mem:int) -> int =
  ok == 0 ? 0 : (
    let syms = mem + 262144 in
    let rx = mem + 2048 in
    let pos = gsd_get_u64(mem, 760) in
    let q_start = gsd_get_u64(mem, 704) in
    (buf_byte(syms, pos + j) & 255) == (buf_byte(rx, q_start + j) & 255) ? 1 : 0
  );

effect(mmap) fn gsd_copy_line_step(op:int, j:int, mem:int) -> int =
  let syms = mem + 262144 in
  let tx = mem + 4096 in
  let ls = gsd_get_u64(mem, 768) in
  op >= 60000 ? op : gsd_emit_b(tx, op, buf_byte(syms, ls + j) & 255);

effect(mmap) fn gsd_find_byte_step(st:int, i:int, mem:int) -> int =
  // st packs: bits[0..23] = line_start, bit[24] = matched, bits[25..31] = hits
  let hits = (st >> 25) & 127 in
  hits >= 50 ? st : (
    let syms = mem + 262144 in
    let c = buf_byte(syms, i) & 255 in
    let ls = st & 16777215 in
    let matched = (st >> 24) & 1 in
    c == 10 ? (
      matched == 1 ? (
        let llen = (i - ls) + 1 in
        let op = gsd_get_u64(mem, 744) in
        let u0 = gsd_put_u64(mem, 768, ls) in
        let op2 = (llen > 0 && llen < 1024 && op + llen < 60000) ?
          iterate(gsd_copy_line_step, llen, op + (u0 & 0), mem) : op in
        let u1 = gsd_put_u64(mem, 744, op2) in
        ((i + 1) & 16777215) | (((hits + 1) & 127) << 25) | (u1 & 0)
      ) : (
        ((i + 1) & 16777215) | ((hits & 127) << 25)
      )
    ) : (
      matched == 1 ? st : (
        let q0 = gsd_get_u64(mem, 720) in
        c != q0 ? st : (
          let qlen = gsd_get_u64(mem, 712) in
          let slen = gsd_get_u64(mem, 584) in
          (i + qlen > slen) ? st : (
            let u2 = gsd_put_u64(mem, 760, i) in
            let ok = iterate(gsd_match_at_step, qlen, 1 + (u2 & 0), mem) in
            ok == 1 ? (ls | (1 << 24) | ((hits & 127) << 25)) : st
          )
        )
      )
    )
  );

/// Search resident RAM symbols buffer in O(N) single pass; writes up to 50 lines into tx_buf.
effect(mmap) fn gsd_atlas_find(mem:int, q_start:int, q_len:int) -> int =
  let slen = gsd_get_u64(mem, 584) in
  (q_len <= 0 || slen <= 0) ? 0 : (
    let rx = mem + 2048 in
    let q0 = buf_byte(rx, q_start) & 255 in
    let u0 = gsd_put_u64(mem, 704, q_start) in
    let u1 = gsd_put_u64(mem, 712, q_len) in
    let u2 = gsd_put_u64(mem, 720, q0) in
    let u3 = gsd_put_u64(mem, 744, 0) in
    let r = iterate(gsd_find_byte_step, slen, 0, mem + ((u0 + u1 + u2 + u3) & 0)) in
    gsd_get_u64(mem, 744) + (r & 0)
  );

effect(mmap) fn gsd_trim_qlen_step(acc:int, i:int, mem:int) -> int =
  let rx = mem + 2048 in
  let c = buf_byte(rx, 11 + i) & 255 in
  (acc == i && c != 10 && c != 13 && c != 0 && c != 32) ? (acc + 1) : acc;

effect(mmap, fs_ro, read, write, close) fn gsd_handle_client(mem:int, cfd:int) -> int =
  let rx = mem + 2048 in
  let tx = mem + 4096 in
  let n = sys_read(cfd, rx, 512) in
  n < 2 ? (
    let l = gsd_format_err(tx) in
    let w = sys_write(cfd, tx, l) in
    let cl = sys_close(cfd) in (w + cl) & 0
  ) : (
    let b0 = buf_byte(rx, 0) & 255 in
    let b1 = buf_byte(rx, 1) & 255 in
    // ATLAS_* commands (starts with 'A','T','L','A','S','_')
    (n >= 10 && b0 == 65 && b1 == 84 && (buf_byte(rx, 2) & 255) == 76 && (buf_byte(rx, 5) & 255) == 95) ? (
      let b6 = buf_byte(rx, 6) & 255 in
      // ATLAS_BOOT (b6=='B'=66)
      b6 == 66 ? (
        let bl = gsd_get_u64(mem, 560) in
        let w = bl > 0 ? sys_write(cfd, mem + 65536, bl) : sys_write(cfd, tx, gsd_format_err(tx)) in
        let cl = sys_close(cfd) in (w + cl) & 0
      ) :
      // ATLAS_ROADMAP (b6=='R'=82, b7=='O'=79)
      (b6 == 82 && (buf_byte(rx, 7) & 255) == 79) ? (
        let rl = gsd_get_u64(mem, 568) in
        let w = rl > 0 ? sys_write(cfd, mem + 131072, rl) : sys_write(cfd, tx, gsd_format_err(tx)) in
        let cl = sys_close(cfd) in (w + cl) & 0
      ) :
      // ATLAS_DEBT (b6=='D'=68)
      b6 == 68 ? (
        let dl = gsd_get_u64(mem, 576) in
        let w = dl > 0 ? sys_write(cfd, mem + 196608, dl) : sys_write(cfd, tx, gsd_format_err(tx)) in
        let cl = sys_close(cfd) in (w + cl) & 0
      ) :
      // ATLAS_RELOAD (b6=='R'=82, b7=='E'=69)
      (b6 == 82 && (buf_byte(rx, 7) & 255) == 69) ? (
        let u = gsd_reload_atlas(mem) in
        let l = gsd_format_status(mem + (u & 0), tx) in
        let w = sys_write(cfd, tx, l) in
        let cl = sys_close(cfd) in (w + cl) & 0
      ) :
      // ATLAS_FIND <query> (b6=='F'=70, n >= 12)
      (b6 == 70 && n >= 12) ? (
        let maxq = (n - 11) > 128 ? 128 : (n - 11) in
        let ql = iterate(gsd_trim_qlen_step, maxq, 0, mem) in
        let flen = gsd_atlas_find(mem, 11, ql) in
        let w = flen > 0 ? sys_write(cfd, tx, flen) : sys_write(cfd, tx, gsd_emit_b(tx, 0, 10)) in
        let cl = sys_close(cfd) in (w + cl) & 0
      ) : (
        let l = gsd_format_err(tx) in
        let w = sys_write(cfd, tx, l) in
        let cl = sys_close(cfd) in (w + cl) & 0
      )
    ) : (
      let out_len =
        // PING
        (n >= 4 && b0 == 80 && b1 == 73 && (buf_byte(rx, 2) & 255) == 78 && (buf_byte(rx, 3) & 255) == 71) ?
          gsd_format_pong(tx) :
        // STATUS
        (n >= 6 && b0 == 83 && b1 == 84 && (buf_byte(rx, 2) & 255) == 65 && (buf_byte(rx, 3) & 255) == 84) ?
          gsd_format_status(mem, tx) :
        // FLUSH
        (n >= 5 && b0 == 70 && b1 == 76 && (buf_byte(rx, 2) & 255) == 85 && (buf_byte(rx, 3) & 255) == 83 && (buf_byte(rx, 4) & 255) == 72) ? (
          let nep = gsd_get_u64(mem, 512) + 1 in
          let u0 = gsd_put_u64(mem, 512, nep) in
          let w = gsd_wal_append(mem, nep, 255, gsd_get_u64(mem, 528)) in
          gsd_format_status(mem + ((u0 + w) & 0), tx)
        ) :
        // TX <shard> <val>
        (n >= 5 && b0 == 84 && b1 == 88 && (buf_byte(rx, 2) & 255) == 32) ? (
          let sh = gsd_parse_u64(mem, 3, n) in
          let next_p = gsd_get_u64(mem, 696) in
          let val = (next_p + 1 < n) ? gsd_parse_u64(mem, next_p + 1, n) : 1 in
          let ep = gsd_get_u64(mem, 512) in
          let a = gsd_apply_rec(mem, ep, sh & 63, val) in
          let h = gsd_recompute_head(mem + (a & 0)) in
          let w = gsd_wal_append(mem, ep, sh & 63, val) in
          gsd_format_status(mem + ((h + w) & 0), tx)
        ) :
          gsd_format_err(tx)
      in
      let wr = sys_write(cfd, tx, out_len) in
      let cl = sys_close(cfd) in
      (wr + cl) & 0
    )
  );

effect(mmap, net_tcp, fs_ro, read, write, close) fn gsd_accept_step(acc:int, i:int, mem:int) -> int =
  let srv = gsd_get_u64(mem, 544) in
  let cfd = sys_accept(srv, 0, 0) in
  cfd >= 0 ? (acc + gsd_handle_client(mem, cfd) + (i & 0)) : acc;

effect(mmap, net_tcp, read, write, close, fs_ro, fs_rw, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(8388608) in
  let u_ep = gsd_put_u64(mem, 512, 1) in
  let u_tx = gsd_put_u64(mem, 520, 0) in
  let u_sp = gsd_write_sock_path(mem + 1280) in
  let u_wp = gsd_write_wal_path(mem + 1344) in
  // Replay existing WAL if present
  let rfd = sys_openat(0 - 100, mem + 1344, 0, 0) in
  let r_done = rfd >= 0 ? (
    let rn = sys_read(rfd, mem + 4096, 56000) in
    let recs = rn >= 16 ? (rn / 16) : 0 in
    let rm = recs > 0 ? iterate(gsd_replay_step, recs, mem, mem + 4096) : mem in
    let rc = sys_close(rfd) in
    (rm + rc) & 0
  ) : 0 in
  let h0 = gsd_recompute_head(mem + ((u_ep + u_tx + u_sp + u_wp + r_done) & 0)) in
  // Preload Living Atlas into RAM cache at startup
  let a0 = gsd_reload_atlas(mem + (h0 & 0)) in
  // Open WAL for append (O_WRONLY=1 | O_CREAT=64 | O_APPEND=1024 = 1089, mode 0600=384)
  let wfd = sys_openat(0 - 100, mem + 1344, 1089, 384) in
  let u_wfd = gsd_put_u64(mem, 536, wfd) in
  // Unlink stale socket path & prepare sockaddr_un (AF_UNIX=1)
  let ul = sys_unlinkat(0 - 100, mem + 1280, 0) in
  let sa = mem + 1024 in
  let u_af = buf_set_byte(sa, 0, 1) + buf_set_byte(sa, 1, 0) in
  let u_sa = gsd_write_sock_path(sa + 2) in
  let srv = sys_socket(1, 1, 0) in
  srv < 0 ? sys_exit(10) : (
    let rb = sys_bind(srv, sa, 24) in
    rb != 0 ? (let c = sys_close(srv) in sys_exit(11 + (c & 0))) : (
      let rl = sys_listen(srv, 128) in
      rl != 0 ? (let c = sys_close(srv) in sys_exit(12 + (c & 0))) : (
        let u_s = gsd_put_u64(mem, 544, srv) in
        let lp = iterate(gsd_accept_step, 1000000000, 0, mem + ((a0 + u_wfd + ul + u_af + u_sa + u_s) & 0)) in
        let cs = sys_close(srv) in
        let cw = wfd >= 0 ? sys_close(wfd) : 0 in
        sys_exit((lp + cs + cw) & 0)
      )
    )
  );
