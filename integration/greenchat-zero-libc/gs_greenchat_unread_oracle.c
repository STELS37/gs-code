/* Standalone zero-libc GreenChat unread/mentions/badge verifier.
 * Implements exact SQL parity with GreenChat:
 *   - server/src/modules/messages.ts (unread count, album dedup, missed call service msg)
 *   - server/src/modules/settings.ts (badge eligible_chats, total_unread, unread_chats, mentions)
 *   - server/src/modules/chats.ts (chat list unread)
 * No libc, no dynamic linking, deterministic output, fail-closed input validation.
 */

typedef unsigned long  u64;
typedef long           i64;
typedef unsigned int   u32;
typedef unsigned char  u8;

/* Minimal Linux x86-64 syscalls */
static inline i64 sys_read(int fd, void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall"
        : "=a"(ret)
        : "0"(0), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory");
    return ret;
}

static inline i64 sys_write(int fd, const void *buf, u64 len) {
    i64 ret;
    __asm__ volatile("syscall"
        : "=a"(ret)
        : "0"(1), "D"(fd), "S"(buf), "d"(len)
        : "rcx", "r11", "memory");
    return ret;
}

static inline int sys_open(const char *path, int flags, int mode) {
    i64 ret;
    __asm__ volatile("syscall"
        : "=a"(ret)
        : "0"(2), "D"(path), "S"(flags), "d"(mode)
        : "rcx", "r11", "memory");
    return (int)ret;
}

static inline int sys_close(int fd) {
    i64 ret;
    __asm__ volatile("syscall"
        : "=a"(ret)
        : "0"(3), "D"(fd)
        : "rcx", "r11", "memory");
    return (int)ret;
}

__attribute__((noreturn))
static inline void sys_exit(int code) {
    __asm__ volatile("syscall"
        :
        : "a"(60), "D"(code)
        : "rcx", "r11", "memory");
    __builtin_unreachable();
}

static u64 slen(const char *s) {
    u64 n = 0;
    while (s[n]) n++;
    return n;
}

static int seq(const char *a, const char *b) {
    while (*a && *b) {
        if (*a != *b) return 0;
        a++; b++;
    }
    return *a == *b;
}

static void write_str(int fd, const char *s) {
    (void)sys_write(fd, s, slen(s));
}

static void write_i64(int fd, i64 v) {
    char buf[32];
    int i = 0;
    u64 uv;
    if (v < 0) {
        buf[i++] = '-';
        uv = (u64)(-(v + 1)) + 1ULL;
    } else {
        uv = (u64)v;
    }
    char rev[24];
    int r = 0;
    if (uv == 0) rev[r++] = '0';
    while (uv > 0) {
        rev[r++] = (char)('0' + (uv % 10));
        uv /= 10;
    }
    while (r > 0) buf[i++] = rev[--r];
    (void)sys_write(fd, buf, (u64)i);
}

static void fail(const char *msg) {
    write_str(2, "ERROR:");
    write_str(2, msg);
    write_str(2, "\n");
    sys_exit(2);
}

/* Data model (bounded static storage, zero malloc) */
#define MAX_CHATS    128
#define MAX_MEMBERS  512
#define MAX_MSGS     1024
#define MAX_MENTIONS 1024
#define MAX_CLOCKS   128
#define MAX_INPUT    131072

typedef struct { i64 id; int deleted; } Chat;
typedef struct {
    i64 chat_id;
    i64 user_id;
    int state;         /* 1 = active, 0 = invited */
    int marked_unread; /* 0/1 */
    int archived;      /* 0/1 */
    i64 muted_until;   /* >= 0 */
    i64 last_read;     /* >= 0 */
} Member;
typedef struct {
    i64 id;
    i64 chat_id;
    i64 sender_id;
    int is_service;
    int is_missed;
    int deleted;
    int scheduled;
    int silent;
    i64 album_id;      /* 0 means NULL (standalone) */
} Message;
typedef struct {
    i64 msg_id;
    i64 user_id;
    i64 chat_id;
} Mention;
typedef struct {
    i64 user_id;
    i64 now;
} Clock;

static Chat    g_chats[MAX_CHATS];       static int g_nchats;
static Member  g_members[MAX_MEMBERS];   static int g_nmembers;
static Message g_msgs[MAX_MSGS];         static int g_nmsgs;
static Mention g_mentions[MAX_MENTIONS]; static int g_nmentions;
static Clock   g_clocks[MAX_CLOCKS];     static int g_nclocks;
static char    g_inbuf[MAX_INPUT + 1];

static void reset_db(void) {
    g_nchats = 0;
    g_nmembers = 0;
    g_nmsgs = 0;
    g_nmentions = 0;
    g_nclocks = 0;
}

static int find_chat(i64 id) {
    for (int i = 0; i < g_nchats; i++) if (g_chats[i].id == id) return i;
    return -1;
}

static int find_member(i64 chat_id, i64 user_id) {
    for (int i = 0; i < g_nmembers; i++)
        if (g_members[i].chat_id == chat_id && g_members[i].user_id == user_id) return i;
    return -1;
}

static int find_msg(i64 id) {
    for (int i = 0; i < g_nmsgs; i++) if (g_msgs[i].id == id) return i;
    return -1;
}

static int find_clock(i64 user_id) {
    for (int i = 0; i < g_nclocks; i++) if (g_clocks[i].user_id == user_id) return i;
    return -1;
}

/* Exact GreenChat unread count for (chat_id, user_id, last_read) */
static i64 calc_chat_unread(i64 chat_id, i64 user_id, i64 last_read) {
    i64 seen_albums[MAX_MSGS];
    int n_albums = 0;
    i64 count = 0;
    for (int i = 0; i < g_nmsgs; i++) {
        const Message *m = &g_msgs[i];
        if (m->chat_id != chat_id) continue;
        if (m->id <= last_read) continue;
        if (m->sender_id == user_id) continue;
        if (m->is_service && !m->is_missed) continue;
        if (m->deleted || m->scheduled || m->silent) continue;
        if (m->album_id == 0) {
            count++;
        } else {
            int dup = 0;
            for (int j = 0; j < n_albums; j++) {
                if (seen_albums[j] == m->album_id) { dup = 1; break; }
            }
            if (!dup) {
                seen_albums[n_albums++] = m->album_id;
                count++;
            }
        }
    }
    return count;
}

/* Exact GreenChat chat mentions unread count (matches settings.ts:107) */
static i64 calc_chat_mentions(i64 chat_id, i64 user_id, i64 last_read) {
    i64 count = 0;
    for (int i = 0; i < g_nmentions; i++) {
        const Mention *mn = &g_mentions[i];
        if (mn->chat_id != chat_id || mn->user_id != user_id) continue;
        if (mn->msg_id <= last_read) continue;
        int mi = find_msg(mn->msg_id);
        if (mi < 0) continue;
        const Message *m = &g_msgs[mi];
        if (m->sender_id == user_id) continue;
        if (m->deleted || m->scheduled) continue;
        count++;
    }
    return count;
}

typedef struct {
    i64 total_unread;
    i64 unread_chats;
    i64 mentions;
} BadgeResult;

/* Exact GreenChat badge aggregation (matches settings.ts:137-185) */
static int calc_badge(i64 user_id, BadgeResult *out) {
    int ci = find_clock(user_id);
    if (ci < 0) return -1;
    i64 now = g_clocks[ci].now;
    out->total_unread = 0;
    out->unread_chats = 0;
    out->mentions = 0;

    for (int i = 0; i < g_nmembers; i++) {
        const Member *cm = &g_members[i];
        if (cm->user_id != user_id || cm->state != 1) continue;
        int ch = find_chat(cm->chat_id);
        if (ch < 0 || g_chats[ch].deleted) continue;

        /* Eligible chats for unread totals (not archived, not muted) */
        if (cm->archived == 0 && cm->muted_until <= now) {
            i64 u = calc_chat_unread(cm->chat_id, user_id, cm->last_read);
            out->total_unread += u;
            if (u > 0 || cm->marked_unread != 0) out->unread_chats++;
        }

        /* Mentions break through archive & mute; require m.chat_id == mn.chat_id */
        for (int k = 0; k < g_nmentions; k++) {
            const Mention *mn = &g_mentions[k];
            if (mn->chat_id != cm->chat_id || mn->user_id != user_id) continue;
            if (mn->msg_id <= cm->last_read) continue;
            int mi = find_msg(mn->msg_id);
            if (mi < 0) continue;
            const Message *m = &g_msgs[mi];
            if (m->chat_id != mn->chat_id) continue;
            if (m->sender_id == user_id) continue;
            if (m->deleted || m->scheduled) continue;
            out->mentions++;
        }
    }
    return 0;
}

/* Parsing helpers */
static int is_space(char c) { return c == ' ' || c == '\t' || c == '\r'; }

static int parse_i64(const char *s, i64 *out) {
    if (!*s) return -1;
    u64 v = 0;
    int neg = 0;
    if (*s == '-') { neg = 1; s++; if (!*s) return -1; }
    while (*s) {
        if (*s < '0' || *s > '9') return -1;
        u64 d = (u64)(*s - '0');
        if (v > (9223372036854775807ULL - d) / 10ULL) return -1;
        v = v * 10ULL + d;
        s++;
    }
    if (neg) {
        if (v > 9223372036854775807ULL) return -1;
        *out = -(i64)v;
    } else {
        *out = (i64)v;
    }
    return 0;
}

static int tokenize(char *line, char *toks[], int max_toks) {
    int n = 0;
    char *p = line;
    while (*p) {
        while (*p && is_space(*p)) p++;
        if (!*p) break;
        if (n >= max_toks) return -1;
        toks[n++] = p;
        while (*p && !is_space(*p)) p++;
        if (*p) *p++ = '\0';
    }
    return n;
}

static int need_bool(const char *s, int *out) {
    if (seq(s, "0")) { *out = 0; return 0; }
    if (seq(s, "1")) { *out = 1; return 0; }
    return -1;
}

static int need_nn(const char *s, i64 *out) {
    if (parse_i64(s, out) != 0 || *out < 0) return -1;
    return 0;
}

static int need_pos(const char *s, i64 *out) {
    if (parse_i64(s, out) != 0 || *out <= 0) return -1;
    return 0;
}

static void eval_stream(const char *data, u64 len) {
    reset_db();
    u64 pos = 0;
    while (pos < len) {
        u64 start = pos;
        while (pos < len && data[pos] != '\n') pos++;
        u64 end = pos;
        if (pos < len && data[pos] == '\n') pos++;
        if (end > start && data[end - 1] == '\r') end--;
        if (end == start) continue;

        char line[512];
        u64 llen = end - start;
        if (llen >= sizeof(line)) fail("line_too_long");
        for (u64 i = 0; i < llen; i++) line[i] = data[start + i];
        line[llen] = '\0';
        if (line[0] == '#') continue;

        char *tok[12];
        int nt = tokenize(line, tok, 12);
        if (nt <= 0) continue;

        if (seq(tok[0], "C")) {
            if (nt != 3) fail("bad_C");
            i64 id; int del;
            if (need_pos(tok[1], &id) || need_bool(tok[2], &del)) fail("bad_C_arg");
            if (find_chat(id) >= 0) fail("dup_C");
            if (g_nchats >= MAX_CHATS) fail("overflow_C");
            g_chats[g_nchats].id = id;
            g_chats[g_nchats].deleted = del;
            g_nchats++;
        } else if (seq(tok[0], "M")) {
            if (nt != 8) fail("bad_M");
            Member m;
            if (need_pos(tok[1], &m.chat_id) || need_pos(tok[2], &m.user_id) ||
                need_bool(tok[3], &m.state) || need_bool(tok[4], &m.marked_unread) ||
                need_bool(tok[5], &m.archived) || need_nn(tok[6], &m.muted_until) ||
                need_nn(tok[7], &m.last_read)) fail("bad_M_arg");
            if (find_member(m.chat_id, m.user_id) >= 0) fail("dup_M");
            if (g_nmembers >= MAX_MEMBERS) fail("overflow_M");
            g_members[g_nmembers++] = m;
        } else if (seq(tok[0], "G")) {
            if (nt != 10) fail("bad_G");
            Message g;
            if (need_pos(tok[1], &g.id) || need_pos(tok[2], &g.chat_id) ||
                need_pos(tok[3], &g.sender_id) || need_bool(tok[4], &g.is_service) ||
                need_bool(tok[5], &g.is_missed) || need_bool(tok[6], &g.deleted) ||
                need_bool(tok[7], &g.scheduled) || need_bool(tok[8], &g.silent) ||
                need_nn(tok[9], &g.album_id)) fail("bad_G_arg");
            if (find_msg(g.id) >= 0) fail("dup_G");
            if (g_nmsgs >= MAX_MSGS) fail("overflow_G");
            g_msgs[g_nmsgs++] = g;
        } else if (seq(tok[0], "N")) {
            if (nt != 4) fail("bad_N");
            Mention mn;
            if (need_pos(tok[1], &mn.msg_id) || need_pos(tok[2], &mn.user_id) ||
                need_pos(tok[3], &mn.chat_id)) fail("bad_N_arg");
            if (g_nmentions >= MAX_MENTIONS) fail("overflow_N");
            for (int i = 0; i < g_nmentions; i++) {
                if (g_mentions[i].msg_id == mn.msg_id && g_mentions[i].user_id == mn.user_id)
                    fail("dup_N");
            }
            g_mentions[g_nmentions++] = mn;
        } else if (seq(tok[0], "T")) {
            if (nt != 3) fail("bad_T");
            i64 uid, now;
            if (need_pos(tok[1], &uid) || need_nn(tok[2], &now)) fail("bad_T_arg");
            int ci = find_clock(uid);
            if (ci >= 0) {
                g_clocks[ci].now = now;
            } else {
                if (g_nclocks >= MAX_CLOCKS) fail("overflow_T");
                g_clocks[g_nclocks].user_id = uid;
                g_clocks[g_nclocks].now = now;
                g_nclocks++;
            }
        } else if (seq(tok[0], "QCHAT")) {
            if (nt != 3) fail("bad_QCHAT");
            i64 cid, uid;
            if (need_pos(tok[1], &cid) || need_pos(tok[2], &uid)) fail("bad_QCHAT_arg");
            int mi = find_member(cid, uid);
            i64 lr = (mi >= 0) ? g_members[mi].last_read : 0;
            i64 u = calc_chat_unread(cid, uid, lr);
            i64 mn = calc_chat_mentions(cid, uid, lr);
            write_str(1, "CHAT "); write_i64(1, cid); write_str(1, " ");
            write_i64(1, uid); write_str(1, " "); write_i64(1, u);
            write_str(1, " "); write_i64(1, mn); write_str(1, "\n");
        } else if (seq(tok[0], "QBADGE")) {
            if (nt != 2) fail("bad_QBADGE");
            i64 uid;
            if (need_pos(tok[1], &uid)) fail("bad_QBADGE_arg");
            BadgeResult br;
            if (calc_badge(uid, &br) != 0) fail("missing_clock");
            write_str(1, "BADGE "); write_i64(1, uid); write_str(1, " ");
            write_i64(1, br.total_unread); write_str(1, " ");
            write_i64(1, br.unread_chats); write_str(1, " ");
            write_i64(1, br.mentions); write_str(1, "\n");
        } else {
            fail("unknown_record");
        }
    }
}

static int run_selftest(void) {
    int passed = 0;
    reset_db();

    /* 1: empty db */
    g_clocks[g_nclocks++] = (Clock){1, 100};
    BadgeResult br;
    if (calc_badge(1, &br) == 0 && br.total_unread == 0 && br.unread_chats == 0 && br.mentions == 0) passed++;

    /* 2: active chat, standalone unread */
    g_chats[g_nchats++] = (Chat){10, 0};
    g_members[g_nmembers++] = (Member){10, 1, 1, 0, 0, 0, 0};
    g_msgs[g_nmsgs++] = (Message){1, 10, 2, 0, 0, 0, 0, 0, 0};
    if (calc_chat_unread(10, 1, 0) == 1) passed++;

    /* 3: self-sent message excluded */
    g_msgs[g_nmsgs++] = (Message){2, 10, 1, 0, 0, 0, 0, 0, 0};
    if (calc_chat_unread(10, 1, 0) == 1) passed++;

    /* 4: album dedup counts N messages sharing album_id as 1 */
    g_msgs[g_nmsgs++] = (Message){3, 10, 2, 0, 0, 0, 0, 0, 77};
    g_msgs[g_nmsgs++] = (Message){4, 10, 2, 0, 0, 0, 0, 0, 77};
    g_msgs[g_nmsgs++] = (Message){5, 10, 2, 0, 0, 0, 0, 0, 77};
    if (calc_chat_unread(10, 1, 0) == 2) passed++;

    /* 5: regular service msg excluded */
    g_msgs[g_nmsgs++] = (Message){6, 10, 2, 1, 0, 0, 0, 0, 0};
    if (calc_chat_unread(10, 1, 0) == 2) passed++;

    /* 6: missed call service msg counted */
    g_msgs[g_nmsgs++] = (Message){7, 10, 2, 1, 1, 0, 0, 0, 0};
    if (calc_chat_unread(10, 1, 0) == 3) passed++;

    /* 7: deleted / scheduled / silent excluded from unread */
    g_msgs[g_nmsgs++] = (Message){8, 10, 2, 0, 0, 1, 0, 0, 0};
    g_msgs[g_nmsgs++] = (Message){9, 10, 2, 0, 0, 0, 1, 0, 0};
    g_msgs[g_nmsgs++] = (Message){10, 10, 2, 0, 0, 0, 0, 1, 0};
    if (calc_chat_unread(10, 1, 0) == 3) passed++;

    /* 8: read mark boundary id > last_read */
    if (calc_chat_unread(10, 1, 4) == 2) passed++; /* album 77 still has msg 5 + missed call 7 */
    /* 9: read mark past all */
    if (calc_chat_unread(10, 1, 7) == 0) passed++;

    /* 10: mention breaks through muted_until & archived in badge */
    g_chats[g_nchats++] = (Chat){20, 0};
    g_members[g_nmembers++] = (Member){20, 1, 1, 0, 1, 500, 0}; /* archived + muted */
    g_msgs[g_nmsgs++] = (Message){20, 20, 2, 0, 0, 0, 0, 1, 0}; /* silent */
    g_mentions[g_nmentions++] = (Mention){20, 1, 20};
    if (calc_badge(1, &br) == 0 && br.total_unread == 3 && br.unread_chats == 1 && br.mentions == 1) passed++;

    /* 11: muted_until == now is ELIGIBLE (<= now) */
    g_chats[g_nchats++] = (Chat){30, 0};
    g_members[g_nmembers++] = (Member){30, 1, 1, 1, 0, 100, 0}; /* marked_unread=1, muted_until=now */
    if (calc_badge(1, &br) == 0 && br.total_unread == 3 && br.unread_chats == 2 && br.mentions == 1) passed++;

    /* 12: invited chat excluded from badge */
    g_chats[g_nchats++] = (Chat){40, 0};
    g_members[g_nmembers++] = (Member){40, 1, 0, 1, 0, 0, 0};
    g_msgs[g_nmsgs++] = (Message){40, 40, 2, 0, 0, 0, 0, 0, 0};
    g_mentions[g_nmentions++] = (Mention){40, 1, 40};
    if (calc_badge(1, &br) == 0 && br.total_unread == 3 && br.unread_chats == 2 && br.mentions == 1) passed++;

    /* 13: deleted chat excluded from badge */
    g_chats[g_nchats++] = (Chat){50, 1};
    g_members[g_nmembers++] = (Member){50, 1, 1, 1, 0, 0, 0};
    g_msgs[g_nmsgs++] = (Message){50, 50, 2, 0, 0, 0, 0, 0, 0};
    g_mentions[g_nmentions++] = (Mention){50, 1, 50};
    if (calc_badge(1, &br) == 0 && br.total_unread == 3 && br.unread_chats == 2 && br.mentions == 1) passed++;

    /* 14: missing clock fails closed */
    if (calc_badge(999, &br) == -1) passed++;

    if (passed != 14) {
        write_str(2, "{\"ok\":false,\"selftest\":");
        write_i64(2, passed);
        write_str(2, "}\n");
        return 1;
    }
    write_str(1, "{\"ok\":true,\"selftest\":14}\n");
    return 0;
}

__attribute__((used))
void gs_main(int argc, char **argv) {
    if (argc == 2 && seq(argv[1], "--selftest")) {
        sys_exit(run_selftest());
    }
    if (argc == 3 && seq(argv[1], "--eval")) {
        int fd = 0;
        if (!seq(argv[2], "-")) {
            fd = sys_open(argv[2], 0 /* O_RDONLY */, 0);
            if (fd < 0) fail("open_failed");
        }
        u64 total = 0;
        for (;;) {
            if (total >= MAX_INPUT) {
                if (fd != 0) sys_close(fd);
                fail("input_too_large");
            }
            i64 r = sys_read(fd, g_inbuf + total, MAX_INPUT - total);
            if (r < 0) {
                if (fd != 0) sys_close(fd);
                fail("read_failed");
            }
            if (r == 0) break;
            total += (u64)r;
        }
        if (fd != 0) sys_close(fd);
        g_inbuf[total] = '\0';
        eval_stream(g_inbuf, total);
        sys_exit(0);
    }
    write_str(2, "usage: gs_greenchat_unread_oracle.elf --selftest | --eval <file|->\n");
    sys_exit(2);
}

/* Raw _start entry (x86-64 System V ABI) */
__attribute__((naked))
void _start(void) {
    __asm__ volatile(
        "xor %%rbp, %%rbp\n"
        "mov (%%rsp), %%rdi\n"
        "lea 8(%%rsp), %%rsi\n"
        "and $-16, %%rsp\n"
        "call gs_main\n"
        "ud2\n"
        ::: "memory"
    );
}
