/*
 * gs_raster_png_decode.c — Full zero-libc ELF64 PNG pixel decoder
 * Port of src/native-raster-png-decode.mjs:
 *   - PNG signature & chunk CRC-32 verification (IEEE 802.3)
 *   - Strict chunk ordering (IHDR, PLTE, tRNS, contiguous IDAT, IEND, no trailing bytes)
 *   - RFC 1950 zlib wrapper + Adler-32 verification
 *   - RFC 1951 DEFLATE inflate (BTYPE=0 stored, BTYPE=1 fixed, BTYPE=2 dynamic Huffman)
 *   - All 5 PNG scanline filters (None, Sub, Up, Average, Paeth)
 *   - Adam7 deinterlacing (7 passes)
 *   - Color types 0/2/3/4/6, bit depths 1/2/4/8/16, PLTE+tRNS
 *   - Output depth 8-bit or 16-bit RGBA
 *   - Zero libc, zero libgcc, zero malloc (static BSS arenas), O_NOFOLLOW
 */

#include <stdint.h>

typedef uint8_t  u8;
typedef uint16_t u16;
typedef uint32_t u32;
typedef uint64_t u64;
typedef int64_t  i64;

#include "gs_core_runtime.h"

extern i64 gs_sys_openat(i64 dirfd, const char *path, u64 flags, u64 mode);
extern i64 gs_sys_fstat(i64 fd, void *statbuf);
extern i64 gs_sys_read(i64 fd, void *buf, u64 count);
extern i64 gs_sys_write(i64 fd, const void *buf, u64 count);
extern i64 gs_sys_close(i64 fd);
extern u64 gs_cstr_len(const char *s);

#define AT_FDCWD_V   (-100L)
#define O_RDONLY_V   0ULL
#define O_NOFOLLOW_V 0400000ULL

#define MAX_PNG_BYTES    (2 * 1024 * 1024)
#define MAX_IDAT_BYTES   (2 * 1024 * 1024)
#define MAX_INFL_BYTES   (4 * 1024 * 1024)
#define MAX_RGBA_BYTES   (4 * 1024 * 1024)
#define MAX_DIM          4096U

static u8 g_png[MAX_PNG_BYTES];
static u8 g_idat[MAX_IDAT_BYTES];
static u8 g_infl[MAX_INFL_BYTES];
static u8 g_rgba[MAX_RGBA_BYTES];
static u8 g_prev_row[MAX_DIM * 8 + 16];
static u8 g_cur_row[MAX_DIM * 8 + 16];
static u32 g_crc_tab[256];
static int g_crc_ready = 0;

static int c_eq(const char *a, const char *b) {
    u64 i = 0;
    while (a[i] && b[i]) {
        if (a[i] != b[i]) return 0;
        i++;
    }
    return a[i] == b[i];
}

static u32 rd32be(const u8 *p) {
    return ((u32)p[0] << 24) | ((u32)p[1] << 16) | ((u32)p[2] << 8) | (u32)p[3];
}
static u16 rd16be(const u8 *p) {
    return (u16)(((u32)p[0] << 8) | (u32)p[1]);
}
static u16 rd16le(const u8 *p) {
    return (u16)((u32)p[0] | ((u32)p[1] << 8));
}
static u32 rd32le(const u8 *p) {
    return (u32)p[0] | ((u32)p[1] << 8) | ((u32)p[2] << 16) | ((u32)p[3] << 24);
}
static u64 rd64le(const u8 *p) {
    return (u64)rd32le(p) | ((u64)rd32le(p + 4) << 32);
}

static void zero_mem(u8 *dst, u64 n) {
    for (u64 i = 0; i < n; i++) dst[i] = 0;
}

static void init_crc(void) {
    if (g_crc_ready) return;
    for (u32 i = 0; i < 256; i++) {
        u32 c = i;
        for (int k = 0; k < 8; k++) {
            c = (c & 1U) ? (0xEDB88320U ^ (c >> 1)) : (c >> 1);
        }
        g_crc_tab[i] = c;
    }
    g_crc_ready = 1;
}

static u32 crc32_calc(const u8 *buf, u64 len) {
    init_crc();
    u32 c = 0xFFFFFFFFU;
    for (u64 i = 0; i < len; i++) {
        c = g_crc_tab[(c ^ buf[i]) & 0xFFU] ^ (c >> 8);
    }
    return c ^ 0xFFFFFFFFU;
}

static u32 adler32_calc(const u8 *buf, u64 len) {
    u32 a = 1U, b = 0U;
    for (u64 i = 0; i < len; i++) {
        a = (a + buf[i]) % 65521U;
        b = (b + a) % 65521U;
    }
    return (b << 16) | a;
}

static int write_all(int fd, const u8 *buf, u64 len) {
    u64 off = 0;
    while (off < len) {
        i64 w = gs_sys_write(fd, buf + off, len - off);
        if (w <= 0) return 0;
        off += (u64)w;
    }
    return 1;
}

static void out_hex(const u8 *buf, u64 len) {
    static const char hx[16] = "0123456789abcdef";
    char tmp[1024];
    u64 off = 0;
    while (off < len) {
        u64 chunk = len - off;
        if (chunk > 512) chunk = 512;
        for (u64 i = 0; i < chunk; i++) {
            tmp[2 * i]     = hx[(buf[off + i] >> 4) & 0xFU];
            tmp[2 * i + 1] = hx[buf[off + i] & 0xFU];
        }
        (void)write_all(1, (const u8 *)tmp, chunk * 2);
        off += chunk;
    }
}

static i64 read_file_nofollow(const char *path, u8 *buf, u64 cap) {
    i64 fd = gs_sys_openat(AT_FDCWD_V, path, O_RDONLY_V | O_NOFOLLOW_V, 0);
    if (fd < 0) return -1;
    u8 st[144];
    if (gs_sys_fstat(fd, st) < 0) {
        (void)gs_sys_close(fd);
        return -2;
    }
    u32 mode = rd32le(st + 24);
    i64 sz = (i64)rd64le(st + 48);
    if ((mode & 0170000U) != 0100000U || sz < 0 || (u64)sz > cap) {
        (void)gs_sys_close(fd);
        return -3;
    }
    u64 got = 0;
    while (got < (u64)sz) {
        i64 n = gs_sys_read(fd, buf + got, (u64)sz - got);
        if (n <= 0) break;
        got += (u64)n;
    }
    (void)gs_sys_close(fd);
    if (got != (u64)sz) return -4;
    return (i64)got;
}

/* ---- RFC 1951 DEFLATE Inflater ---- */
typedef struct {
    const u8 *src;
    u64 src_len;
    u64 byte_pos;
    u32 bit_buf;
    int bit_cnt;
    u8 *dst;
    u64 dst_cap;
    u64 dst_len;
} Inflater;

#define MAX_BITS 15
#define MAX_LITLEN 288
#define MAX_DIST 32

typedef struct {
    int count[MAX_BITS + 1];
    int symbol[MAX_LITLEN];
} HuffTable;

static int inf_bits(Inflater *s, int need, u32 *out) {
    while (s->bit_cnt < need) {
        if (s->byte_pos >= s->src_len) return 0;
        s->bit_buf |= ((u32)s->src[s->byte_pos++]) << s->bit_cnt;
        s->bit_cnt += 8;
    }
    *out = s->bit_buf & ((need == 32) ? 0xFFFFFFFFU : ((1U << need) - 1U));
    s->bit_buf >>= need;
    s->bit_cnt -= need;
    return 1;
}

static int huff_build(HuffTable *h, const int *lengths, int n) {
    int offs[MAX_BITS + 1];
    for (int i = 0; i <= MAX_BITS; i++) h->count[i] = 0;
    for (int i = 0; i < n; i++) {
        if (lengths[i] < 0 || lengths[i] > MAX_BITS) return -1;
        h->count[lengths[i]]++;
    }
    if (h->count[0] == n) return 0;
    int left = 1;
    for (int len = 1; len <= MAX_BITS; len++) {
        left <<= 1;
        left -= h->count[len];
        if (left < 0) return -1; /* over-subscribed */
    }
    offs[1] = 0;
    for (int len = 1; len < MAX_BITS; len++) offs[len + 1] = offs[len] + h->count[len];
    for (int sym = 0; sym < n; sym++) {
        if (lengths[sym] != 0) h->symbol[offs[lengths[sym]]++] = sym;
    }
    return left; /* 0 = complete */
}

static int huff_decode(Inflater *s, const HuffTable *h, int *out_sym) {
    int code = 0, first = 0, index = 0;
    for (int len = 1; len <= MAX_BITS; len++) {
        u32 bit = 0;
        if (!inf_bits(s, 1, &bit)) return 0;
        code |= (int)bit;
        int count = h->count[len];
        if (code - count < first) {
            *out_sym = h->symbol[index + (code - first)];
            return 1;
        }
        index += count;
        first += count;
        first <<= 1;
        code <<= 1;
    }
    return 0;
}

static int inf_codes(Inflater *s, const HuffTable *lcode, const HuffTable *dcode) {
    static const int lens[29] = {
        3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258
    };
    static const int lext[29] = {
        0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0
    };
    static const int dists[30] = {
        1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577
    };
    static const int dext[30] = {
        0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13
    };
    for (;;) {
        int sym = 0;
        if (!huff_decode(s, lcode, &sym)) return 0;
        if (sym < 256) {
            if (s->dst_len >= s->dst_cap) return 0;
            s->dst[s->dst_len++] = (u8)sym;
        } else if (sym == 256) {
            return 1;
        } else {
            sym -= 257;
            if (sym >= 29) return 0;
            u32 extra = 0;
            if (lext[sym] && !inf_bits(s, lext[sym], &extra)) return 0;
            u64 len = (u64)lens[sym] + (u64)extra;
            int dsym = 0;
            if (!huff_decode(s, dcode, &dsym)) return 0;
            if (dsym < 0 || dsym >= 30) return 0;
            u32 dex = 0;
            if (dext[dsym] && !inf_bits(s, dext[dsym], &dex)) return 0;
            u64 dist = (u64)dists[dsym] + (u64)dex;
            if (dist == 0 || dist > s->dst_len || s->dst_len + len > s->dst_cap) return 0;
            for (u64 i = 0; i < len; i++) {
                s->dst[s->dst_len] = s->dst[s->dst_len - dist];
                s->dst_len++;
            }
        }
    }
}

static int zlib_inflate(const u8 *src, u64 src_len, u8 *dst, u64 dst_cap, u64 *out_len) {
    if (src_len < 6) return -1;
    u8 cmf = src[0], flg = src[1];
    if ((cmf & 0x0FU) != 8U) return -2;             /* not deflate */
    if ((cmf >> 4) > 7U) return -2;                 /* invalid window */
    if ((((u32)cmf << 8) + flg) % 31U != 0U) return -2; /* FCHECK */
    if (flg & 0x20U) return -3;                     /* FDICT unsupported */

    Inflater s;
    s.src = src + 2;
    s.src_len = src_len - 6;
    s.byte_pos = 0;
    s.bit_buf = 0;
    s.bit_cnt = 0;
    s.dst = dst;
    s.dst_cap = dst_cap;
    s.dst_len = 0;

    u32 bfinal = 0;
    do {
        u32 btype = 0;
        if (!inf_bits(&s, 1, &bfinal) || !inf_bits(&s, 2, &btype)) return -4;
        if (btype == 0) {
            /* stored block */
            s.bit_buf = 0;
            s.bit_cnt = 0;
            if (s.byte_pos + 4 > s.src_len) return -4;
            u16 len = rd16le(s.src + s.byte_pos);
            u16 nlen = rd16le(s.src + s.byte_pos + 2);
            s.byte_pos += 4;
            if ((u16)(len ^ 0xFFFFU) != nlen) return -4;
            if (s.byte_pos + len > s.src_len || s.dst_len + len > s.dst_cap) return -4;
            for (u16 i = 0; i < len; i++) s.dst[s.dst_len++] = s.src[s.byte_pos++];
        } else if (btype == 1) {
            /* fixed Huffman */
            int llengths[MAX_LITLEN], dlengths[MAX_DIST];
            for (int i = 0; i <= 143; i++) llengths[i] = 8;
            for (int i = 144; i <= 255; i++) llengths[i] = 9;
            for (int i = 256; i <= 279; i++) llengths[i] = 7;
            for (int i = 280; i <= 287; i++) llengths[i] = 8;
            for (int i = 0; i < 32; i++) dlengths[i] = 5;
            HuffTable lcode, dcode;
            if (huff_build(&lcode, llengths, 288) < 0) return -5;
            if (huff_build(&dcode, dlengths, 32) < 0) return -5;
            if (!inf_codes(&s, &lcode, &dcode)) return -5;
        } else if (btype == 2) {
            /* dynamic Huffman */
            static const int order[19] = {16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15};
            u32 hlit = 0, hdist = 0, hclen = 0;
            if (!inf_bits(&s, 5, &hlit) || !inf_bits(&s, 5, &hdist) || !inf_bits(&s, 4, &hclen)) return -6;
            int nlen = (int)hlit + 257;
            int ndist = (int)hdist + 1;
            int ncode = (int)hclen + 4;
            if (nlen > 286 || ndist > 30) return -6;
            int lengths[320];
            for (int i = 0; i < 19; i++) lengths[i] = 0;
            for (int i = 0; i < ncode; i++) {
                u32 v = 0;
                if (!inf_bits(&s, 3, &v)) return -6;
                lengths[order[i]] = (int)v;
            }
            HuffTable ccode;
            if (huff_build(&ccode, lengths, 19) != 0) return -6;
            int idx = 0, total = nlen + ndist;
            while (idx < total) {
                int sym = 0;
                if (!huff_decode(&s, &ccode, &sym)) return -6;
                if (sym < 16) {
                    lengths[idx++] = sym;
                } else {
                    int val = 0, rep = 0;
                    u32 ex = 0;
                    if (sym == 16) {
                        if (idx == 0 || !inf_bits(&s, 2, &ex)) return -6;
                        val = lengths[idx - 1];
                        rep = 3 + (int)ex;
                    } else if (sym == 17) {
                        if (!inf_bits(&s, 3, &ex)) return -6;
                        rep = 3 + (int)ex;
                    } else if (sym == 18) {
                        if (!inf_bits(&s, 7, &ex)) return -6;
                        rep = 11 + (int)ex;
                    } else {
                        return -6;
                    }
                    if (idx + rep > total) return -6;
                    for (int r = 0; r < rep; r++) lengths[idx++] = val;
                }
            }
            if (lengths[256] == 0) return -6;
            HuffTable lcode, dcode;
            int lr = huff_build(&lcode, lengths, nlen);
            if (lr < 0 || (lr > 0 && nlen - lcode.count[0] != 1)) return -6;
            int dr = huff_build(&dcode, lengths + nlen, ndist);
            if (dr < 0 || (dr > 0 && ndist - dcode.count[0] != 1)) return -6;
            if (!inf_codes(&s, &lcode, &dcode)) return -6;
        } else {
            return -4; /* reserved BTYPE=3 */
        }
    } while (!bfinal);

    /* Ensure no trailing garbage beyond byte-alignment inside deflate payload */
    if (s.byte_pos != s.src_len && !(s.bit_cnt >= 8 && s.byte_pos + (u64)(s.bit_cnt / 8) == s.src_len)) {
        return -7;
    }
    u32 want_adler = rd32be(src + src_len - 4);
    u32 got_adler = adler32_calc(dst, s.dst_len);
    if (want_adler != got_adler) return -8;
    *out_len = s.dst_len;
    return 0;
}

/* ---- PNG Meta & Pixel Decoding ---- */
typedef struct {
    u32 width, height;
    u8 bit_depth, color_type, interlaced;
    u64 idat_len;
    u64 bytes_read;
    u8 plte[256][3];
    u32 plte_len;
    u8 trns_alpha[256];
    int has_trns;
    u16 trns_gray;
    u16 trns_rgb[3];
} PngMeta;

static int valid_ihdr(u32 w, u32 h, u8 bd, u8 ct, u8 comp, u8 flt, u8 itl) {
    if (w == 0 || h == 0 || w > MAX_DIM || h > MAX_DIM) return 0;
    if (comp != 0 || flt != 0 || itl > 1) return 0;
    switch (ct) {
        case 0: return bd==1 || bd==2 || bd==4 || bd==8 || bd==16;
        case 2: return bd==8 || bd==16;
        case 3: return bd==1 || bd==2 || bd==4 || bd==8;
        case 4: return bd==8 || bd==16;
        case 6: return bd==8 || bd==16;
        default: return 0;
    }
}

static int parse_png(const u8 *buf, u64 len, PngMeta *m, int extract_idat) {
    static const u8 sig[8] = {0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A};
    if (len < 8) return -1;
    for (int i = 0; i < 8; i++) if (buf[i] != sig[i]) return -1;

    zero_mem((u8 *)m, sizeof(*m));
    for (int i = 0; i < 256; i++) m->trns_alpha[i] = 255;

    int seen_ihdr = 0, seen_plte = 0, seen_idat = 0, idat_ended = 0, seen_iend = 0;
    u64 pos = 8;
    while (pos < len) {
        if (pos + 12 > len) return -2;
        u32 clen = rd32be(buf + pos);
        if (pos + 12ULL + clen > len) return -2;
        const u8 *type = buf + pos + 4;
        const u8 *data = buf + pos + 8;
        u32 want_crc = rd32be(buf + pos + 8 + clen);
        u32 got_crc = crc32_calc(buf + pos + 4, 4ULL + clen);
        if (want_crc != got_crc) return -3;

        if (type[0]=='I' && type[1]=='H' && type[2]=='D' && type[3]=='R') {
            if (seen_ihdr || clen != 13) return -4;
            m->width = rd32be(data);
            m->height = rd32be(data + 4);
            m->bit_depth = data[8];
            m->color_type = data[9];
            m->interlaced = data[12];
            if (!valid_ihdr(m->width, m->height, m->bit_depth, m->color_type, data[10], data[11], data[12])) return -4;
            seen_ihdr = 1;
        } else if (type[0]=='P' && type[1]=='L' && type[2]=='T' && type[3]=='E') {
            if (!seen_ihdr || seen_plte || seen_idat || clen == 0 || (clen % 3) != 0 || clen > 768) return -5;
            if (m->color_type == 0 || m->color_type == 4) return -5;
            m->plte_len = clen / 3;
            for (u32 i = 0; i < m->plte_len; i++) {
                m->plte[i][0] = data[3 * i];
                m->plte[i][1] = data[3 * i + 1];
                m->plte[i][2] = data[3 * i + 2];
            }
            seen_plte = 1;
        } else if (type[0]=='t' && type[1]=='R' && type[2]=='N' && type[3]=='S') {
            if (!seen_ihdr || seen_idat || m->has_trns) return -6;
            if (m->color_type == 3) {
                if (!seen_plte || clen > m->plte_len) return -6;
                for (u32 i = 0; i < clen; i++) m->trns_alpha[i] = data[i];
            } else if (m->color_type == 0) {
                if (clen != 2) return -6;
                m->trns_gray = rd16be(data);
            } else if (m->color_type == 2) {
                if (clen != 6) return -6;
                m->trns_rgb[0] = rd16be(data);
                m->trns_rgb[1] = rd16be(data + 2);
                m->trns_rgb[2] = rd16be(data + 4);
            } else {
                return -6;
            }
            m->has_trns = 1;
        } else if (type[0]=='I' && type[1]=='D' && type[2]=='A' && type[3]=='T') {
            if (!seen_ihdr || idat_ended) return -7;
            if (m->color_type == 3 && !seen_plte) return -7;
            if (extract_idat) {
                if (m->idat_len + clen > MAX_IDAT_BYTES) return -7;
                for (u32 i = 0; i < clen; i++) g_idat[m->idat_len + i] = data[i];
            }
            m->idat_len += clen;
            seen_idat = 1;
        } else if (type[0]=='I' && type[1]=='E' && type[2]=='N' && type[3]=='D') {
            if (!seen_ihdr || !seen_idat || clen != 0) return -8;
            seen_iend = 1;
            pos += 12ULL + clen;
            break;
        } else {
            if (!seen_ihdr) return -9;
            if (seen_idat) idat_ended = 1;
            /* Reject unknown critical chunk (bit 5 of first byte is 0) */
            if ((type[0] & 0x20U) == 0U) return -9;
        }
        if (seen_idat && !(type[0]=='I' && type[1]=='D' && type[2]=='A' && type[3]=='T')) {
            idat_ended = 1;
        }
        pos += 12ULL + clen;
    }
    if (!seen_iend || pos != len) return -10;
    m->bytes_read = pos;
    return 0;
}

static u32 channels_of(u8 ct) {
    switch (ct) { case 0: case 3: return 1; case 2: return 3; case 4: return 2; case 6: return 4; default: return 0; }
}

static int paeth(int a, int b, int c) {
    int p = a + b - c;
    int pa = p - a; if (pa < 0) pa = -pa;
    int pb = p - b; if (pb < 0) pb = -pb;
    int pc = p - c; if (pc < 0) pc = -pc;
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
}

static int unfilter_row(u8 flt, u8 *cur, const u8 *prev, u64 row_bytes, u32 bpp) {
    if (flt > 4) return 0;
    for (u64 i = 0; i < row_bytes; i++) {
        int left = (i >= bpp) ? cur[i - bpp] : 0;
        int up   = prev[i];
        int ul   = (i >= bpp) ? prev[i - bpp] : 0;
        int v = cur[i];
        switch (flt) {
            case 0: break;
            case 1: v = (v + left) & 0xFF; break;
            case 2: v = (v + up) & 0xFF; break;
            case 3: v = (v + ((left + up) >> 1)) & 0xFF; break;
            case 4: v = (v + paeth(left, up, ul)) & 0xFF; break;
        }
        cur[i] = (u8)v;
    }
    return 1;
}

static u16 sample_at(const u8 *row, u32 idx, u8 bd) {
    if (bd == 16) return rd16be(row + idx * 2);
    if (bd == 8)  return row[idx];
    u32 ppb = 8U / bd;
    u32 byte = row[idx / ppb];
    u32 shift = 8U - bd * ((idx % ppb) + 1U);
    return (u16)((byte >> shift) & ((1U << bd) - 1U));
}

static u16 scale16(u16 v, u8 bd) {
    switch (bd) {
        case 16: return v;
        case 8:  return (u16)(v * 257U);
        case 4:  return (u16)(v * 4369U);
        case 2:  return (u16)(v * 21845U);
        case 1:  return v ? 65535U : 0U;
        default: return 0;
    }
}

static u8 to8(u16 v16) {
    return (u8)((v16 + 128U) / 257U);
}

static int write_pixel(const PngMeta *m, const u8 *row, u32 sx, u32 dx, u32 dy, u8 out_depth) {
    u16 r = 0, g = 0, b = 0, a = 65535;
    if (m->color_type == 0) {
        u16 raw = sample_at(row, sx, m->bit_depth);
        u16 v = scale16(raw, m->bit_depth);
        r = g = b = v;
        if (m->has_trns && raw == m->trns_gray) a = 0;
    } else if (m->color_type == 2) {
        u16 rr = sample_at(row, sx * 3, m->bit_depth);
        u16 gg = sample_at(row, sx * 3 + 1, m->bit_depth);
        u16 bb = sample_at(row, sx * 3 + 2, m->bit_depth);
        r = scale16(rr, m->bit_depth);
        g = scale16(gg, m->bit_depth);
        b = scale16(bb, m->bit_depth);
        if (m->has_trns && rr == m->trns_rgb[0] && gg == m->trns_rgb[1] && bb == m->trns_rgb[2]) a = 0;
    } else if (m->color_type == 3) {
        u16 idx = sample_at(row, sx, m->bit_depth);
        if (idx >= m->plte_len) return 0;
        r = (u16)(m->plte[idx][0] * 257U);
        g = (u16)(m->plte[idx][1] * 257U);
        b = (u16)(m->plte[idx][2] * 257U);
        a = (u16)(m->trns_alpha[idx] * 257U);
    } else if (m->color_type == 4) {
        u16 v = scale16(sample_at(row, sx * 2, m->bit_depth), m->bit_depth);
        r = g = b = v;
        a = scale16(sample_at(row, sx * 2 + 1, m->bit_depth), m->bit_depth);
    } else if (m->color_type == 6) {
        r = scale16(sample_at(row, sx * 4, m->bit_depth), m->bit_depth);
        g = scale16(sample_at(row, sx * 4 + 1, m->bit_depth), m->bit_depth);
        b = scale16(sample_at(row, sx * 4 + 2, m->bit_depth), m->bit_depth);
        a = scale16(sample_at(row, sx * 4 + 3, m->bit_depth), m->bit_depth);
    }
    u64 idx = ((u64)dy * m->width + dx) * (out_depth == 16 ? 8ULL : 4ULL);
    if (out_depth == 16) {
        g_rgba[idx + 0] = (u8)(r >> 8); g_rgba[idx + 1] = (u8)(r & 0xFF);
        g_rgba[idx + 2] = (u8)(g >> 8); g_rgba[idx + 3] = (u8)(g & 0xFF);
        g_rgba[idx + 4] = (u8)(b >> 8); g_rgba[idx + 5] = (u8)(b & 0xFF);
        g_rgba[idx + 6] = (u8)(a >> 8); g_rgba[idx + 7] = (u8)(a & 0xFF);
    } else {
        g_rgba[idx + 0] = to8(r);
        g_rgba[idx + 1] = to8(g);
        g_rgba[idx + 2] = to8(b);
        g_rgba[idx + 3] = to8(a);
    }
    return 1;
}

static int decode_png(const u8 *buf, u64 len, u8 out_depth, PngMeta *m, u64 *out_bytes) {
    if (out_depth != 8 && out_depth != 16) return -20;
    int rc = parse_png(buf, len, m, 1);
    if (rc != 0) return rc;

    u64 want_out = (u64)m->width * m->height * (out_depth == 16 ? 8ULL : 4ULL);
    if (want_out > MAX_RGBA_BYTES) return -21;

    u64 infl_len = 0;
    rc = zlib_inflate(g_idat, m->idat_len, g_infl, MAX_INFL_BYTES, &infl_len);
    if (rc != 0) return -30 + rc;

    u32 ch = channels_of(m->color_type);
    u32 bits_per_px = ch * m->bit_depth;
    u32 bpp = (bits_per_px + 7U) / 8U;

    u64 in_pos = 0;
    if (!m->interlaced) {
        u64 row_bytes = ((u64)m->width * bits_per_px + 7ULL) / 8ULL;
        u64 need = (u64)m->height * (1ULL + row_bytes);
        if (infl_len != need) return -41;
        zero_mem(g_prev_row, row_bytes);
        for (u32 y = 0; y < m->height; y++) {
            u8 flt = g_infl[in_pos++];
            for (u64 i = 0; i < row_bytes; i++) g_cur_row[i] = g_infl[in_pos++];
            if (!unfilter_row(flt, g_cur_row, g_prev_row, row_bytes, bpp)) return -42;
            for (u32 x = 0; x < m->width; x++) {
                if (!write_pixel(m, g_cur_row, x, x, y, out_depth)) return -43;
            }
            for (u64 i = 0; i < row_bytes; i++) g_prev_row[i] = g_cur_row[i];
        }
    } else {
        static const u32 x0[7] = {0,4,0,2,0,1,0};
        static const u32 y0[7] = {0,0,4,0,2,0,1};
        static const u32 dx[7] = {8,8,4,4,2,2,1};
        static const u32 dy[7] = {8,8,8,4,4,2,2};
        for (int pass = 0; pass < 7; pass++) {
            if (m->width <= x0[pass] || m->height <= y0[pass]) continue;
            u32 pw = (m->width - x0[pass] + dx[pass] - 1U) / dx[pass];
            u32 ph = (m->height - y0[pass] + dy[pass] - 1U) / dy[pass];
            u64 row_bytes = ((u64)pw * bits_per_px + 7ULL) / 8ULL;
            if (in_pos + (u64)ph * (1ULL + row_bytes) > infl_len) return -44;
            zero_mem(g_prev_row, row_bytes);
            for (u32 sy = 0; sy < ph; sy++) {
                u8 flt = g_infl[in_pos++];
                for (u64 i = 0; i < row_bytes; i++) g_cur_row[i] = g_infl[in_pos++];
                if (!unfilter_row(flt, g_cur_row, g_prev_row, row_bytes, bpp)) return -45;
                for (u32 sx = 0; sx < pw; sx++) {
                    if (!write_pixel(m, g_cur_row, sx, x0[pass] + sx * dx[pass], y0[pass] + sy * dy[pass], out_depth)) return -46;
                }
                for (u64 i = 0; i < row_bytes; i++) g_prev_row[i] = g_cur_row[i];
            }
        }
        if (in_pos != infl_len) return -47;
    }
    *out_bytes = want_out;
    return 0;
}

static int run_selftest(void) {
    PngMeta m;
    u64 ob = 0;
    /* Build 1x1 red RGBA PNG dynamically with valid CRCs & Adler-32 */
    u8 buf[128];
    u64 p = 0;
    static const u8 sig[8] = {0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A};
    for (int i = 0; i < 8; i++) buf[p++] = sig[i];
    /* IHDR */
    static const u8 ihdr[17] = {'I','H','D','R',0,0,0,1,0,0,0,1,8,6,0,0,0};
    buf[p++]=0; buf[p++]=0; buf[p++]=0; buf[p++]=13;
    for (int i = 0; i < 17; i++) buf[p++] = ihdr[i];
    u32 c = crc32_calc(ihdr, 17);
    buf[p++]=(u8)(c>>24); buf[p++]=(u8)(c>>16); buf[p++]=(u8)(c>>8); buf[p++]=(u8)c;
    /* IDAT: zlib stored block of [filter=0, R=255, G=0, B=0, A=255] */
    u8 raw[5] = {0, 255, 0, 0, 255};
    u32 ad = adler32_calc(raw, 5);
    u8 z[15] = {0x78, 0x01, 0x01, 5, 0, 0xFA, 0xFF, 0, 255, 0, 0, 255,
                (u8)(ad>>24), (u8)(ad>>16), (u8)(ad>>8)};
    /* 16 bytes with last byte of adler */
    u8 idat[20];
    idat[0]='I'; idat[1]='D'; idat[2]='A'; idat[3]='T';
    for (int i = 0; i < 15; i++) idat[4 + i] = z[i];
    idat[19] = (u8)ad;
    buf[p++]=0; buf[p++]=0; buf[p++]=0; buf[p++]=16;
    for (int i = 0; i < 20; i++) buf[p++] = idat[i];
    c = crc32_calc(idat, 20);
    buf[p++]=(u8)(c>>24); buf[p++]=(u8)(c>>16); buf[p++]=(u8)(c>>8); buf[p++]=(u8)c;
    /* IEND */
    static const u8 iend[4] = {'I','E','N','D'};
    buf[p++]=0; buf[p++]=0; buf[p++]=0; buf[p++]=0;
    for (int i = 0; i < 4; i++) buf[p++] = iend[i];
    c = crc32_calc(iend, 4);
    buf[p++]=(u8)(c>>24); buf[p++]=(u8)(c>>16); buf[p++]=(u8)(c>>8); buf[p++]=(u8)c;

    if (decode_png(buf, p, 8, &m, &ob) != 0) return 1;
    if (ob != 4 || g_rgba[0] != 255 || g_rgba[1] != 0 || g_rgba[2] != 0 || g_rgba[3] != 255) return 1;
    if (decode_png(buf, p, 16, &m, &ob) != 0) return 1;
    if (ob != 8 || g_rgba[0] != 255 || g_rgba[1] != 255 || g_rgba[2] != 0 || g_rgba[6] != 255 || g_rgba[7] != 255) return 1;
    /* Fail-closed bit flip check */
    buf[10] ^= 1;
    if (decode_png(buf, p, 8, &m, &ob) == 0) return 1;
    out_str("RASTER_PNG_DECODE_SELFTEST=PASS\n");
    return 0;
}

int gs_main(int argc, char **argv) {
    if (argc >= 2 && c_eq(argv[1], "selftest")) {
        return run_selftest();
    }
    if (argc == 3 && c_eq(argv[1], "inspect")) {
        i64 n = read_file_nofollow(argv[2], g_png, MAX_PNG_BYTES);
        if (n < 0) { err_str("E_READ_FAIL\n"); return 2; }
        PngMeta m;
        int rc = parse_png(g_png, (u64)n, &m, 0);
        if (rc != 0) { err_str("E_PNG_INVALID\n"); return 3; }
        out_str("width="); out_u64(m.width);
        out_str(" height="); out_u64(m.height);
        out_str(" bitDepth="); out_u64(m.bit_depth);
        out_str(" colorType="); out_u64(m.color_type);
        out_str(" interlaced="); out_str(m.interlaced ? "true" : "false");
        out_str(" compressedBytes="); out_u64(m.idat_len);
        out_str(" bytesRead="); out_u64(m.bytes_read);
        out_str("\n");
        return 0;
    }
    if (argc >= 3 && c_eq(argv[1], "decode")) {
        u8 out_depth = 8;
        int hex_mode = 0;
        for (int i = 3; i < argc; i++) {
            if (c_eq(argv[i], "--depth") && i + 1 < argc) {
                if (c_eq(argv[i+1], "8")) out_depth = 8;
                else if (c_eq(argv[i+1], "16")) out_depth = 16;
                else { err_str("E_BAD_DEPTH\n"); return 2; }
                i++;
            } else if (c_eq(argv[i], "--hex")) {
                hex_mode = 1;
            }
        }
        i64 n = read_file_nofollow(argv[2], g_png, MAX_PNG_BYTES);
        if (n < 0) { err_str("E_READ_FAIL\n"); return 2; }
        PngMeta m;
        u64 ob = 0;
        int rc = decode_png(g_png, (u64)n, out_depth, &m, &ob);
        if (rc != 0) { err_str("E_PNG_DECODE\n"); return 3; }
        if (hex_mode) {
            out_hex(g_rgba, ob);
            out_str("\n");
        } else {
            if (!write_all(1, g_rgba, ob)) return 1;
        }
        return 0;
    }
    err_str("USAGE: selftest | inspect <file> | decode <file> [--depth 8|16] [--hex]\n");
    return 2;
}
