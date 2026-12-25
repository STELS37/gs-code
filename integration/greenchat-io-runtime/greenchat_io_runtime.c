#include "gc_io_common.h"

/* Unified pure-GS zero-libc green_chat/server I/O runtime (32 deterministic subcommands + in-process SHA-256 gate) */
#define BYTES_PER_MB (1024ULL * 1024ULL)
#define BATCH_CAP 65536
static u8 g_sums[65536];
static u8 g_filebuf[1048576];
static u8 g_io_in[BATCH_CAP];
static u8 g_io_out[BATCH_CAP];

static int verify_one(const char *expected_hex64, const char *path) {
    if (!gc_is_hex64_lower(expected_hex64)) return 0;
    i64 fd = gs_sys_openat(AT_FDCWD, path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) return 0;
    u64 total = 0;
    for (;;) {
        if (total >= sizeof(g_filebuf)) { (void)gs_sys_close(fd); return 0; }
        i64 n = gs_sys_read(fd, g_filebuf + total, sizeof(g_filebuf) - total);
        if (n < 0) { (void)gs_sys_close(fd); return 0; }
        if (n == 0) break;
        total += (u64)n;
    }
    (void)gs_sys_close(fd);
    u8 dig[32]; char hex[65];
    gs_sha256(g_filebuf, total, dig);
    gs_hex_encode(dig, 32, hex);
    hex[64] = '\0';
    return gc_streq(hex, expected_hex64);
}

static int cmd_verify_sums(const char *sums_path) {
    i64 fd = gs_sys_openat(AT_FDCWD, sums_path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC, 0);
    if (fd < 0) { gc_puts(2, "GATE_FAIL open_sums\n"); return 2; }
    u64 slen = 0;
    for (;;) {
        if (slen >= sizeof(g_sums) - 1) break;
        i64 n = gs_sys_read(fd, g_sums + slen, sizeof(g_sums) - 1 - slen);
        if (n <= 0) break;
        slen += (u64)n;
    }
    (void)gs_sys_close(fd);
    g_sums[slen] = '\0';
    u64 ok = 0, fail = 0, pos = 0;
    while (pos < slen) {
        while (pos < slen && (g_sums[pos] == '\n' || g_sums[pos] == '\r')) pos++;
        if (pos >= slen) break;
        u64 ls = pos;
        while (pos < slen && g_sums[pos] != '\n' && g_sums[pos] != '\r') pos++;
        u64 le = pos;
        if (pos < slen) pos++;
        g_sums[le] = '\0';
        const char *line = (const char *)(g_sums + ls);
        if (le - ls < 67 || line[64] != ' ' || line[65] != ' ') { fail++; continue; }
        g_sums[ls + 64] = '\0';
        if (verify_one(line, line + 66)) ok++;
        else { gc_puts(2, "FAIL "); gc_puts(2, line + 66); gc_puts(2, "\n"); fail++; }
    }
    gc_puts(1, fail == 0 && ok > 0 ? "GATE_PASS " : "GATE_FAIL ");
    gc_put_u64(1, ok); gc_puts(1, "/"); gc_put_u64(1, ok + fail); gc_puts(1, "\n");
    return (fail == 0 && ok > 0) ? 0 : 1;
}

static int is_safe_rel_path(const char *p) {
    if (!p || !*p || p[0] == '/') return 0;
    const char *s = p;
    while (*s) {
        u8 c = (u8)*s;
        if (c < 0x20 || c == 0x7f || c == '\\') return 0;
        if (s[0] == '.' && s[1] == '.' && (s[2] == '/' || s[2] == '\0') && (s == p || s[-1] == '/')) return 0;
        s++;
    }
    return 1;
}

static int parent_dir(const char *path, char *out, u64 cap) {
    u64 n = gc_strlen(path);
    if (n == 0 || n >= cap) return 0;
    i64 slash = -1;
    for (u64 i = 0; i < n; i++) {
        if (path[i] == '/') slash = (i64)i;
    }
    if (slash < 0) { out[0] = '.'; out[1] = '\0'; return 1; }
    if (slash == 0) { out[0] = '/'; out[1] = '\0'; return 1; }
    for (i64 i = 0; i < slash; i++) out[i] = path[i];
    out[slash] = '\0';
    return 1;
}

static int gc_main(int argc, char **argv) {
    if (argc < 2) { gc_puts(2, "USAGE: greenchat_io_runtime.elf <cmd> [args...] | --selftest | --verify <SHA256SUMS> | --list\n"); return 2; }
    const char *cmd = argv[1];

    if (gc_streq(cmd, "--selftest")) {
        u8 dig[32]; char hex[65];
        gs_sha256((const u8 *)"", 0, dig); gs_hex_encode(dig, 32, hex); hex[64] = '\0';
        if (!gc_streq(hex, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")) return 10;
        if (!is_safe_rel_path("a/b/c.bin") || is_safe_rel_path("../etc/passwd") || is_safe_rel_path("/abs")) return 11;
        gc_puts(1, "OK selftest=greenchat_io_runtime cmds=32\n");
        return 0;
    }
    if (gc_streq(cmd, "--list")) {
        gc_puts(1,
            "quota disk freeze-create blob-shard blob-hash chunk-frame gc-eval wal-policy jsonl-batch "
            "freeze-statx-cache wal-pragma session-hash attach-allow msg-env search-norm lru-evict fsync-coalesce "
            "auth-expiry member-perm unread-delta media-magic upload-next rate-limit receipt-ack sync-cursor "
            "retry-backoff ws-frame-check push-ttl path-safe audit-rot conn-pool backup-slot\n");
        return 0;
    }
    if (gc_streq(cmd, "--verify") && argc == 3) return cmd_verify_sums(argv[2]);

    /* 1. quota <used> <inc> <quota_mb> */
    if (gc_streq(cmd, "quota") && argc == 5) {
        u64 u, i, q; if (!gc_parse_u64(argv[2], &u) || !gc_parse_u64(argv[3], &i) || !gc_parse_u64(argv[4], &q)) return 2;
        if (u > 0xffffffffffffffffULL - i || q > 0xffffffffffffffffULL / BYTES_PER_MB) return 3;
        u64 qb = q * BYTES_PER_MB; int ex = (q > 0 && u + i > qb) ? 1 : 0;
        gc_puts(1, ex ? "EXCEEDED " : "OK "); gc_put_u64(1, u + i); gc_puts(1, " "); gc_put_u64(1, qb); gc_puts(1, "\n");
        return ex;
    }
    /* 2. disk <free> <res> <inc> <min_mb> */
    if (gc_streq(cmd, "disk") && argc == 6) {
        u64 f, r, i, m; if (!gc_parse_u64(argv[2], &f) || !gc_parse_u64(argv[3], &r) || !gc_parse_u64(argv[4], &i) || !gc_parse_u64(argv[5], &m)) return 2;
        if (m > 0xffffffffffffffffULL / BYTES_PER_MB) return 3;
        u64 fl = m * BYTES_PER_MB;
        if (r > 0xffffffffffffffffULL - i || f < r + i) { gc_puts(1, "DENY 0\n"); return 1; }
        u64 rem = f - (r + i); int ad = (rem >= fl) ? 1 : 0;
        gc_puts(1, ad ? "ADMIT " : "DENY "); gc_put_u64(1, rem); gc_puts(1, "\n"); return ad ? 0 : 1;
    }
    /* 3. freeze-create <path> <text> (O_EXCL|O_NOFOLLOW durable marker write) */
    if (gc_streq(cmd, "freeze-create") && argc == 4) {
        const char *path = argv[2];
        const char *text = argv[3];
        if (!path[0]) { gc_puts(2, "write-failed:EINVAL\n"); return 2; }
        i64 fd = gs_sys_openat_safe_create(AT_FDCWD, path, 0600);
        if (fd < 0) {
            i64 err = -fd;
            if (err == 17 /* EEXIST */ || err == 40 /* ELOOP */) {
                gc_puts(1, "preexisting-entry\n");
                return 3;
            }
            gc_puts(2, "write-failed:"); gc_put_u64(2, (u64)err); gc_puts(2, "\n");
            return 2;
        }
        if (gs_sys_write_all(fd, text, gc_strlen(text)) < 0) {
            (void)gs_sys_close(fd); gc_puts(2, "write-failed:WRITE\n"); return 2;
        }
        if (gs_sys_fsync(fd) < 0) {
            (void)gs_sys_close(fd); gc_puts(2, "write-failed:FSYNC\n"); return 2;
        }
        (void)gs_sys_close(fd);
        char dirbuf[512];
        if (parent_dir(path, dirbuf, sizeof(dirbuf))) {
            i64 dfd = gs_sys_openat(AT_FDCWD, dirbuf, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC, 0);
            if (dfd >= 0) { (void)gs_sys_fsync(dfd); (void)gs_sys_close(dfd); }
        }
        gc_puts(1, "created\n");
        return 0;
    }
    /* 4. blob-shard <hex64> */
    if (gc_streq(cmd, "blob-shard") && argc == 3) {
        if (!gc_is_hex64_lower(argv[2])) { gc_puts(2, "ERR invalid_sha256_hex\n"); return 2; }
        char p[72]; p[0]=argv[2][0]; p[1]=argv[2][1]; p[2]='/'; p[3]=argv[2][2]; p[4]=argv[2][3]; p[5]='/';
        for (int k=0;k<64;k++) p[6+k]=argv[2][k]; p[70]='\0';
        gc_puts(1, p); gc_puts(1, "\n"); return 0;
    }
    /* 4. blob-hash <text> */
    if (gc_streq(cmd, "blob-hash") && argc == 3) {
        u8 d[32]; char h[65]; gs_sha256((const u8 *)argv[2], gc_strlen(argv[2]), d); gs_hex_encode(d, 32, h); h[64]='\0';
        gc_puts(1, h); gc_puts(1, "\n"); return 0;
    }
    /* 5. chunk-frame <idx> <chunk_size> <len> <total> */
    if (gc_streq(cmd, "chunk-frame") && argc == 6) {
        u64 idx, cs, len, tot; if (!gc_parse_u64(argv[2], &idx)||!gc_parse_u64(argv[3], &cs)||!gc_parse_u64(argv[4], &len)||!gc_parse_u64(argv[5], &tot)) return 2;
        if (!cs||!len||!tot||len>cs||idx>0xffffffffffffffffULL/cs) return 3;
        u64 off=idx*cs; if (off>=tot||len>tot-off) return 3;
        gc_put_u64(1, idx); gc_puts(1,","); gc_put_u64(1, off); gc_puts(1,","); gc_put_u64(1, len); gc_puts(1,","); gc_put_u64(1, tot); gc_puts(1,(off+len==tot)?",1\n":",0\n");
        return 0;
    }
    /* 6. gc-eval <age> <grace> <refs> <pinned> <size> */
    if (gc_streq(cmd, "gc-eval") && argc == 7) {
        u64 a,g,r,p,s; if (!gc_parse_u64(argv[2],&a)||!gc_parse_u64(argv[3],&g)||!gc_parse_u64(argv[4],&r)||!gc_parse_u64(argv[5],&p)||!gc_parse_u64(argv[6],&s)) return 2;
        const char *d = p ? "KEEP_PINNED" : (r ? "KEEP_REFERENCED" : (a < g ? "KEEP_GRACE" : "DELETE"));
        gc_puts(1, d); gc_puts(1, " "); gc_put_u64(1, gc_streq(d,"DELETE")?s:0); gc_puts(1,"\n"); return 0;
    }
    /* 7. wal-policy <wal_b> <busy> <readers> <soft_mb> <hard_mb> */
    if (gc_streq(cmd, "wal-policy") && argc == 7) {
        u64 w,b,r,s,h; if (!gc_parse_u64(argv[2],&w)||!gc_parse_u64(argv[3],&b)||!gc_parse_u64(argv[4],&r)||!gc_parse_u64(argv[5],&s)||!gc_parse_u64(argv[6],&h)||h<s) return 3;
        u64 sb=s*BYTES_PER_MB, hb=h*BYTES_PER_MB;
        gc_puts(1, w>=hb ? ((r==0&&b==0)?"TRUNCATE\n":"RESTART\n") : (w>=sb ? (r==0?"PASSIVE\n":"PASSIVE_DEFERRED\n") : "NONE\n"));
        return 0;
    }
    /* 8. jsonl-batch (stdin -> batched 64 KiB stdout writes) */
    if (gc_streq(cmd, "jsonl-batch") && argc == 2) {
        u64 op = 0;
        for (;;) {
            i64 n = gs_sys_read(0, g_io_in, BATCH_CAP);
            if (n < 0) return 2;
            if (n == 0) break;
            for (i64 i=0; i<n; i++) {
                u8 c = g_io_in[i]; if (c == '\r') continue;
                g_io_out[op++] = c;
                if (op == BATCH_CAP) { if (gs_sys_write_all(1, g_io_out, op) < 0) return 2; op = 0; }
            }
        }
        if (op > 0 && gs_sys_write_all(1, g_io_out, op) < 0) return 2;
        return 0;
    }
    /* 9. freeze-statx-cache <now_ms> <last_ms> <ttl_ms> <last_exists> */
    if (gc_streq(cmd, "freeze-statx-cache") && argc == 6) {
        u64 n,l,t,e; if (!gc_parse_u64(argv[2],&n)||!gc_parse_u64(argv[3],&l)||!gc_parse_u64(argv[4],&t)||!gc_parse_u64(argv[5],&e)) return 2;
        gc_puts(1, e ? "FROZEN_BYPASS_CACHE\n" : ((n>=l && n-l<t) ? "CACHE_HIT_MISS\n" : "STATX_NEEDED\n"));
        return 0;
    }
    /* 10. wal-pragma <ram_mb> <strict> */
    if (gc_streq(cmd, "wal-pragma") && argc == 4) {
        u64 ram,st; if (!gc_parse_u64(argv[2],&ram)||!gc_parse_u64(argv[3],&st)||!ram) return 2;
        u64 ck = ram<1024 ? 16384 : (ram>=8192 ? 131072 : 65536);
        gc_puts(1, st?"FULL":"NORMAL"); gc_puts(1,",2000,67108864,-"); gc_put_u64(1,ck); gc_puts(1,",MEMORY\n"); return 0;
    }
    /* 11. session-hash <token> */
    if (gc_streq(cmd, "session-hash") && argc == 3) {
        u64 len = gc_strlen(argv[2]); if (len<16||len>256) return 2;
        u8 d[32]; char h[65]; gs_sha256((const u8 *)argv[2], len, d); gs_hex_encode(d,32,h); h[64]='\0';
        gc_puts(1, h); gc_puts(1,"\n"); return 0;
    }
    /* 12. attach-allow <ext> <size> <max> */
    if (gc_streq(cmd, "attach-allow") && argc == 5) {
        u64 sz, mx; if (!gc_parse_u64(argv[3],&sz)||!gc_parse_u64(argv[4],&mx)||!mx) return 2;
        const char *e = argv[2];
        int ok = gc_streq(e,"png")||gc_streq(e,"jpg")||gc_streq(e,"jpeg")||gc_streq(e,"webp")||gc_streq(e,"pdf")||gc_streq(e,"mp4")||gc_streq(e,"ogg")||gc_streq(e,"txt")||gc_streq(e,"zip");
        if (!ok) { gc_puts(1,"DENY_EXT\n"); return 1; }
        if (!sz) { gc_puts(1,"DENY_EMPTY\n"); return 1; }
        if (sz>mx) { gc_puts(1,"DENY_SIZE\n"); return 1; }
        gc_puts(1,"ALLOW\n"); return 0;
    }
    /* 13. msg-env <room_len> <body_b> <max_b> <att> <max_att> <prev_seq> <cur_seq> */
    if (gc_streq(cmd, "msg-env") && argc == 9) {
        u64 a[7]; for (int i=0;i<7;i++) if (!gc_parse_u64(argv[2+i],&a[i])) return 2;
        const char *r = (!a[0]||a[0]>128)?"ERR_ROOM_ID":((!a[1]&&!a[3])?"ERR_EMPTY":(a[1]>a[2]?"ERR_BODY_SIZE":(a[3]>a[4]?"ERR_ATTACH_COUNT":(a[6]<=a[5]?"ERR_SEQ_REPLAY":"OK"))));
        gc_puts(1,r); gc_puts(1,"\n"); return gc_streq(r,"OK")?0:1;
    }
    /* 14. search-norm <query> */
    if (gc_streq(cmd, "search-norm") && argc == 3) {
        char b[1024]; u64 n=0; int sp=1;
        for (u64 i=0; argv[2][i]&&n+1<sizeof(b); i++) {
            u8 c=(u8)argv[2][i];
            if (c==' '||c=='\t'||c=='\r'||c=='\n') { if (!sp){b[n++]=' ';sp=1;} continue; }
            if (c>='A'&&c<='Z') c=(u8)(c+32);
            b[n++]=(char)c; sp=0;
        }
        while (n>0&&b[n-1]==' ') n--; b[n]='\0';
        u8 d[32]; char h[65]; gs_sha256((const u8 *)b,n,d); gs_hex_encode(d,32,h); h[64]='\0';
        gc_puts(1,h); gc_puts(1," "); gc_puts(1,b); gc_puts(1,"\n"); return 0;
    }
    /* 15. lru-evict <used> <entry> <max> */
    if (gc_streq(cmd, "lru-evict") && argc == 5) {
        u64 u,e,m; if (!gc_parse_u64(argv[2],&u)||!gc_parse_u64(argv[3],&e)||!gc_parse_u64(argv[4],&m)||!m) return 2;
        if (e>m) { gc_puts(1,"SKIP_TOO_LARGE 0\n"); return 0; }
        if (u<=m-e) { gc_puts(1,"INSERT 0\n"); return 0; }
        gc_puts(1,"EVICT "); gc_put_u64(1,e-(m-u)); gc_puts(1,"\n"); return 0;
    }
    /* 16. fsync-coalesce <pend_b> <pend_ops> <age_ms> <max_b> <max_ops> <max_ms> */
    if (gc_streq(cmd, "fsync-coalesce") && argc == 8) {
        u64 a[6]; for (int i=0;i<6;i++) if (!gc_parse_u64(argv[2+i],&a[i])) return 2;
        gc_puts(1, (!a[0]&&!a[1])?"DEFER\n":(a[0]>=a[3]?"FLUSH_BYTES\n":(a[1]>=a[4]?"FLUSH_OPS\n":(a[2]>=a[5]?"FLUSH_AGE\n":"DEFER\n"))));
        return 0;
    }
    /* 17. auth-expiry <now> <exp> <iat> <skew> <revoked> */
    if (gc_streq(cmd, "auth-expiry") && argc == 7) {
        u64 a[5]; for (int i=0;i<5;i++) if (!gc_parse_u64(argv[2+i],&a[i])) return 2;
        const char *r = a[4]?"REVOKED":(a[1]<a[2]?"INVALID_WINDOW":((a[2]>a[0]&&a[2]-a[0]>a[3])?"NOT_YET_VALID":((a[0]>=a[1]&&a[0]-a[1]>=a[3])?"EXPIRED":"VALID")));
        gc_puts(1,r); gc_puts(1,"\n"); return gc_streq(r,"VALID")?0:1;
    }
    /* 18. member-perm <role> <req> <banned> <muted> <is_write> */
    if (gc_streq(cmd, "member-perm") && argc == 7) {
        u64 a[5]; for (int i=0;i<5;i++) if (!gc_parse_u64(argv[2+i],&a[i])) return 2;
        const char *r = a[2]?"DENY_BANNED":((a[4]&&a[3])?"DENY_MUTED":(a[0]<a[1]?"DENY_ROLE":"ALLOW"));
        gc_puts(1,r); gc_puts(1,"\n"); return gc_streq(r,"ALLOW")?0:1;
    }
    /* 19. unread-delta <prev> <last_read> <new_seq> <is_self> <muted> */
    if (gc_streq(cmd, "unread-delta") && argc == 7) {
        u64 a[5]; for (int i=0;i<5;i++) if (!gc_parse_u64(argv[2+i],&a[i])) return 2;
        u64 un=a[0], nt=0; if (!a[3]&&a[2]>a[1]){un++; nt=a[4]?0:1;}
        gc_put_u64(1,un); gc_puts(1,nt?" 1\n":" 0\n"); return 0;
    }
    /* 20. media-magic <hex_prefix> */
    if (gc_streq(cmd, "media-magic") && argc == 3) {
        const char *h=argv[2];
        const char *m=gc_starts_with(h,"89504e470d0a1a0a")?"PNG":(gc_starts_with(h,"ffd8ff")?"JPEG":(gc_starts_with(h,"255044462d")?"PDF":(gc_starts_with(h,"504b0304")?"ZIP":(gc_starts_with(h,"52494646")?"RIFF":"UNKNOWN"))));
        gc_puts(1,m); gc_puts(1,"\n"); return gc_streq(m,"UNKNOWN")?1:0;
    }
    /* 21. upload-next <total> <chunk_size> <got_chunks> */
    if (gc_streq(cmd, "upload-next") && argc == 5) {
        u64 t,c,g; if (!gc_parse_u64(argv[2],&t)||!gc_parse_u64(argv[3],&c)||!gc_parse_u64(argv[4],&g)||!c) return 2;
        if (g>0xffffffffffffffffULL/c) return 3;
        u64 off=g*c; if (off>=t) { gc_puts(1,"COMPLETE "); gc_put_u64(1,t); gc_puts(1,"\n"); return 0; }
        u64 nd=(t-off<c)?(t-off):c; gc_puts(1,"NEXT "); gc_put_u64(1,off); gc_puts(1," "); gc_put_u64(1,nd); gc_puts(1,"\n"); return 0;
    }
    /* 22. rate-limit <tokens> <cap> <refill> <elapsed> <cost> */
    if (gc_streq(cmd, "rate-limit") && argc == 7) {
        u64 a[5]; for (int i=0;i<5;i++) if (!gc_parse_u64(argv[2+i],&a[i])) return 2;
        if (!a[1]) return 2;
        u64 add=(a[3]&&a[2]&&a[3]>0xffffffffffffffffULL/a[2])?a[1]:(a[2]*a[3]);
        u64 av=(a[0]>a[1]-(add>a[1]?a[1]:add))?a[1]:(a[0]+add);
        if (av>=a[4]) { gc_puts(1,"ALLOW "); gc_put_u64(1,av-a[4]); gc_puts(1,"\n"); return 0; }
        u64 ws=a[2]?((a[4]-av+a[2]-1)/a[2]):999999; gc_puts(1,"THROTTLE "); gc_put_u64(1,ws); gc_puts(1,"\n"); return 1;
    }
    /* 23. receipt-ack <cur> <inc> <max_seq> */
    if (gc_streq(cmd, "receipt-ack") && argc == 5) {
        u64 c,i,m; if (!gc_parse_u64(argv[2],&c)||!gc_parse_u64(argv[3],&i)||!gc_parse_u64(argv[4],&m)) return 2;
        if (i>m) { gc_puts(1,"ERR_OUT_OF_RANGE\n"); return 1; }
        gc_puts(1,i<=c?"NOOP ":"ADVANCED "); gc_put_u64(1,i<=c?c:i); gc_puts(1,"\n"); return 0;
    }
    /* 24. sync-cursor <client> <head> <max_batch> */
    if (gc_streq(cmd, "sync-cursor") && argc == 5) {
        u64 c,h,m; if (!gc_parse_u64(argv[2],&c)||!gc_parse_u64(argv[3],&h)||!gc_parse_u64(argv[4],&m)||!m) return 2;
        if (c>h) { gc_puts(1,"RESYNC "); gc_put_u64(1,h); gc_puts(1,"\n"); return 0; }
        if (c==h) { gc_puts(1,"UP_TO_DATE "); gc_put_u64(1,h); gc_puts(1,"\n"); return 0; }
        u64 tk=(h-c>m)?m:(h-c); gc_puts(1,"PULL "); gc_put_u64(1,tk); gc_puts(1," "); gc_put_u64(1,c+tk); gc_puts(1,"\n"); return 0;
    }
    /* 25. retry-backoff <base_ms> <attempt> <max_ms> */
    if (gc_streq(cmd, "retry-backoff") && argc == 5) {
        u64 base,att,mx; if (!gc_parse_u64(argv[2],&base)||!gc_parse_u64(argv[3],&att)||!gc_parse_u64(argv[4],&mx)) return 2;
        u64 d=base; for (u64 k=0; k<att && d<mx; k++) d=(d>mx/2)?mx:(d*2);
        if (d>mx) d=mx; gc_put_u64(1,d); gc_puts(1,"\n"); return 0;
    }
    /* 26. ws-frame-check <opcode> <payload_len> <max_len> <is_masked> */
    if (gc_streq(cmd, "ws-frame-check") && argc == 6) {
        u64 op,len,mx,msk; if (!gc_parse_u64(argv[2],&op)||!gc_parse_u64(argv[3],&len)||!gc_parse_u64(argv[4],&mx)||!gc_parse_u64(argv[5],&msk)) return 2;
        if (!msk) { gc_puts(1,"DENY_UNMASKED\n"); return 1; }
        if (op!=1&&op!=2&&op!=8&&op!=9&&op!=10) { gc_puts(1,"DENY_OPCODE\n"); return 1; }
        if (len>mx) { gc_puts(1,"DENY_TOO_LARGE\n"); return 1; }
        gc_puts(1,"ALLOW\n"); return 0;
    }
    /* 27. push-ttl <now_s> <created_s> <ttl_s> <priority> */
    if (gc_streq(cmd, "push-ttl") && argc == 6) {
        u64 now,cr,ttl,pr; if (!gc_parse_u64(argv[2],&now)||!gc_parse_u64(argv[3],&cr)||!gc_parse_u64(argv[4],&ttl)||!gc_parse_u64(argv[5],&pr)) return 2;
        if (now>=cr && now-cr>=ttl) { gc_puts(1,"DROP_EXPIRED\n"); return 1; }
        gc_puts(1, pr>=2 ? "SEND_IMMEDIATE\n" : "BATCH\n"); return 0;
    }
    /* 28. path-safe <rel_path> */
    if (gc_streq(cmd, "path-safe") && argc == 3) {
        if (!is_safe_rel_path(argv[2])) { gc_puts(1,"DENY_UNSAFE\n"); return 1; }
        gc_puts(1,"SAFE\n"); return 0;
    }
    /* 29. audit-rot <size_b> <max_b> <age_s> <max_age_s> */
    if (gc_streq(cmd, "audit-rot") && argc == 6) {
        u64 sz,ms,ag,ma; if (!gc_parse_u64(argv[2],&sz)||!gc_parse_u64(argv[3],&ms)||!gc_parse_u64(argv[4],&ag)||!gc_parse_u64(argv[5],&ma)) return 2;
        gc_puts(1, (sz>=ms||ag>=ma) ? "ROTATE\n" : "KEEP\n"); return 0;
    }
    /* 30. conn-pool <active> <max_conn> <queued> <max_queue> */
    if (gc_streq(cmd, "conn-pool") && argc == 6) {
        u64 a,m,q,mq; if (!gc_parse_u64(argv[2],&a)||!gc_parse_u64(argv[3],&m)||!gc_parse_u64(argv[4],&q)||!gc_parse_u64(argv[5],&mq)) return 2;
        gc_puts(1, a<m ? "ACQUIRE\n" : (q<mq ? "QUEUE\n" : "REJECT_BUSY\n"));
        return (a<m||q<mq)?0:1;
    }
    /* 31. backup-slot <idx> <keep_daily> <keep_weekly> */
    if (gc_streq(cmd, "backup-slot") && argc == 5) {
        u64 idx,kd,kw; if (!gc_parse_u64(argv[2],&idx)||!gc_parse_u64(argv[3],&kd)||!gc_parse_u64(argv[4],&kw)) return 2;
        gc_puts(1, (idx<kd||(idx%7==0 && idx/7<kw)) ? "KEEP\n" : "PRUNE\n"); return 0;
    }

    gc_puts(2, "ERR unknown_cmd_or_argc\n");
    return 2;
}

GC_DEFINE_START(gc_main)
