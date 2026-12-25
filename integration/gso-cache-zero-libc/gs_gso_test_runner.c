/* Zero-libc ELF64 test runner for integration/gso-cache-zero-libc scripts.
 * Replaces all 3 embedded python3 harnesses:
 *   --cache  <gate.elf> <tmp>
 *   --linker <linker.elf> <tmp>
 *   --suite  <suite.elf> <tmp>
 */
typedef unsigned char u8;
typedef unsigned short u16;
typedef unsigned int u32;
typedef unsigned long u64;
typedef long i64;

#define SYS_read       0
#define SYS_write      1
#define SYS_close      3
#define SYS_pipe      22
#define SYS_dup2      33
#define SYS_fork      57
#define SYS_execve    59
#define SYS_wait4     61
#define SYS_ftruncate 77
#define SYS_unlink    87
#define SYS_symlink   88
#define SYS_exit_grp 231
#define SYS_openat   257
#define AT_FDCWD     (-100)
#define O_RDONLY     0
#define O_WRONLY     1
#define O_CREAT      0100
#define O_TRUNC      01000
#define O_NOFOLLOW   0400000

extern void gs_sha256(const u8 *data, u64 len, u8 out[32]);
extern void gs_hex_encode(const u8 *src, u64 len, u8 *dst);

static inline i64 sc0(i64 n){i64 r;__asm__ volatile("syscall":"=a"(r):"a"(n):"rcx","r11","memory");return r;}
static inline i64 sc1(i64 n,i64 a){i64 r;__asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a):"rcx","r11","memory");return r;}
static inline i64 sc2(i64 n,i64 a,i64 b){i64 r;__asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a),"S"(b):"rcx","r11","memory");return r;}
static inline i64 sc3(i64 n,i64 a,i64 b,i64 c){i64 r;__asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a),"S"(b),"d"(c):"rcx","r11","memory");return r;}
static inline i64 sc4(i64 n,i64 a,i64 b,i64 c,i64 d){i64 r;register i64 r10 __asm__("r10")=d;__asm__ volatile("syscall":"=a"(r):"a"(n),"D"(a),"S"(b),"d"(c),"r"(r10):"rcx","r11","memory");return r;}

static u64 slen(const char *s){u64 n=0;while(s[n])n++;return n;}
static int seq(const char *a,const char *b){while(*a&&*b&&*a==*b){a++;b++;}return !*a&&!*b;}
static int has_sub(const char *h,const char *nd){u64 hl=slen(h),nl=slen(nd);if(!nl)return 1;if(nl>hl)return 0;for(u64 i=0;i+nl<=hl;i++){u64 j=0;while(j<nl&&h[i+j]==nd[j])j++;if(j==nl)return 1;}return 0;}
static void wfd(int fd,const void *p,u64 n){const u8 *s=(const u8*)p;while(n>0){i64 w=sc3(SYS_write,fd,(i64)s,(i64)n);if(w<=0)break;s+=w;n-=(u64)w;}}
static void wstr(int fd,const char *s){wfd(fd,s,slen(s));}
static void wnum(int fd,i64 v){char b[32],t[32];int i=0,k=0;if(v<0){b[i++]='-';v=-v;}if(!v)b[i++]='0';else{while(v){t[k++]=(char)('0'+v%10);v/=10;}while(k)b[i++]=t[--k];}wfd(fd,b,(u64)i);}
static void put_u16(u8 *p,u16 v){p[0]=(u8)v;p[1]=(u8)(v>>8);}
static void put_u32(u8 *p,u32 v){p[0]=(u8)v;p[1]=(u8)(v>>8);p[2]=(u8)(v>>16);p[3]=(u8)(v>>24);}
static void pjoin(char *d,const char *dir,const char *name){u64 i=0,j=0;while(dir[i]){d[i]=dir[i];i++;}if(i&&d[i-1]!='/')d[i++]='/';while(name[j])d[i++]=name[j++];d[i]=0;}
static void write_file(const char *p,const void *buf,u64 len){sc1(SYS_unlink,(i64)p);i64 fd=sc4(SYS_openat,AT_FDCWD,(i64)p,O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW,0644);if(fd>=0){wfd((int)fd,buf,len);sc1(SYS_close,fd);}}
static u64 read_file(const char *p,u8 *buf,u64 cap){i64 fd=sc4(SYS_openat,AT_FDCWD,(i64)p,O_RDONLY|O_NOFOLLOW,0);if(fd<0)return 0;u64 off=0;while(off<cap){i64 n=sc3(SYS_read,fd,(i64)(buf+off),(i64)(cap-off));if(n<=0)break;off+=(u64)n;}sc1(SYS_close,fd);return off;}
static int files_diff(const char *a,const char *b){static u8 ba[4096],bb[4096];u64 na=read_file(a,ba,sizeof(ba)),nb=read_file(b,bb,sizeof(bb));if(na!=nb)return 1;for(u64 i=0;i<na;i++)if(ba[i]!=bb[i])return 1;return 0;}

static char g_out[4096], g_err[4096];
static int run_bin(const char *exe, const char *const *args, int argc) {
    int op[2], ep[2];
    if (sc1(SYS_pipe,(i64)op)<0) return -1;
    if (sc1(SYS_pipe,(i64)ep)<0) { sc1(SYS_close,op[0]); sc1(SYS_close,op[1]); return -1; }
    i64 pid = sc0(SYS_fork);
    if (pid == 0) {
        sc1(SYS_close,op[0]); sc1(SYS_close,ep[0]);
        sc2(SYS_dup2,op[1],1); sc2(SYS_dup2,ep[1],2);
        sc1(SYS_close,op[1]); sc1(SYS_close,ep[1]);
        const char *argv[24];
        argv[0]=exe; for(int i=0;i<argc;i++) argv[i+1]=args[i]; argv[argc+1]=0;
        const char *envp[2]={"PATH=",0};
        sc3(SYS_execve,(i64)exe,(i64)argv,(i64)envp);
        sc1(SYS_exit_grp,127);
    }
    sc1(SYS_close,op[1]); sc1(SYS_close,ep[1]);
    u64 oo=0, eo=0;
    while (oo+1<sizeof(g_out)){i64 n=sc3(SYS_read,op[0],(i64)(g_out+oo),(i64)(sizeof(g_out)-1-oo));if(n<=0)break;oo+=(u64)n;}
    while (eo+1<sizeof(g_err)){i64 n=sc3(SYS_read,ep[0],(i64)(g_err+eo),(i64)(sizeof(g_err)-1-eo));if(n<=0)break;eo+=(u64)n;}
    sc1(SYS_close,op[0]); sc1(SYS_close,ep[0]);
    g_out[oo]=0; g_err[eo]=0;
    int st=0; sc4(SYS_wait4,pid,(i64)&st,0,0);
    return ((st&0x7f)==0)?((st>>8)&0xff):-1;
}

static int g_pass=0, g_tot=0;
static void chk(const char *name, int cond) {
    g_tot++;
    if (cond) { g_pass++; wstr(1,"PASS "); wstr(1,name); wstr(1,"\n"); }
    else { wstr(2,"FAIL "); wstr(2,name); wstr(2," out="); wstr(2,g_out); wstr(2," err="); wstr(2,g_err); wstr(2,"\n"); }
}

static u64 make_gso(u8 *out, const char *magic, u16 flags, u32 epoch, u32 fn_id,
                    const u8 *code, u32 clen, const u8 *relocs, u32 rlen,
                    const u8 *cnst, u32 klen, int bad_sha) {
    for (int i=0;i<160;i++) out[i]=0;
    for (int i=0;i<4;i++) out[i]=(u8)magic[i];
    put_u16(out+4,1); put_u16(out+6,flags);
    put_u32(out+8,epoch); put_u32(out+12,fn_id);
    for (int i=0;i<32;i++) out[16+i]=0x11;
    for (int i=0;i<32;i++) out[48+i]=0x22;
    for (int i=0;i<32;i++) out[80+i]=0x33;
    u64 off=160;
    for (u32 i=0;i<clen;i++) out[off++]=code[i];
    for (u32 i=0;i<rlen;i++) out[off++]=relocs[i];
    for (u32 i=0;i<klen;i++) out[off++]=cnst[i];
    u8 sha[32]; gs_sha256(out+160, clen+rlen+klen, sha);
    if (bad_sha) sha[0]^=0xff;
    for (int i=0;i<32;i++) out[112+i]=sha[i];
    put_u32(out+144,clen); put_u32(out+148,rlen); put_u32(out+152,klen); put_u32(out+156,0);
    return off;
}

static void pack_reloc(u8 *r, u32 off, u16 kind, u16 sec, u32 sym, u32 add) {
    put_u32(r+0,off); put_u16(r+4,kind); put_u16(r+6,sec); put_u32(r+8,sym); put_u32(r+12,add);
}

static int run_cache_suite(const char *elf, const char *tmp) {
    static u8 buf[2048], code[16], rel[16];
    for (int i=0;i<16;i++) code[i]=0x90;
    const u8 *cn=(const u8*)"hello\0";
    char p[512], p2[512]; int rc;

    pjoin(p,tmp,"valid.gso"); u64 n=make_gso(buf,"GSO1",4,7,42,code,16,0,0,cn,6,0); write_file(p,buf,n);
    u8 psha[32], phex[65]; gs_sha256(buf+160,22,psha); gs_hex_encode(psha,32,phex); phex[64]=0;
    { const char *a[]={"verify",p,"7"}; rc=run_bin(elf,a,3); chk("valid_no_relocs",rc==0&&has_sub(g_out,(const char*)phex)&&has_sub(g_out,"fn_id=42")); }

    pack_reloc(rel,1,1,0,99,0);
    pjoin(p2,tmp,"valid_rel.gso"); write_file(p2,buf,make_gso(buf,"GSO1",1,7,42,code,16,rel,16,cn,6,0));
    { const char *a[]={"verify",p2,"7"}; rc=run_bin(elf,a,3); chk("valid_with_relocs",rc==0&&has_sub(g_out,"reloc=16")); }

    { const char *a[]={"hashkey",p,"3"}; rc=run_bin(elf,a,3); chk("hashkey_parity",rc==0&&has_sub(g_out,"cache_key=")); }

    pjoin(p2,tmp,"badmagic.gso"); write_file(p2,buf,make_gso(buf,"NOPE",4,7,42,code,16,0,0,cn,6,0));
    { const char *a[]={"verify",p2,"7"}; rc=run_bin(elf,a,3); chk("neg_bad_magic",rc==20&&has_sub(g_err,"BAD_MAGIC")); }

    pjoin(p2,tmp,"trunc.gso"); write_file(p2,"GSO1",4);
    { const char *a[]={"verify",p2,"7"}; rc=run_bin(elf,a,3); chk("neg_truncated_header",rc==13&&has_sub(g_err,"TRUNCATED_HEADER")); }

    pjoin(p2,tmp,"flip.gso"); write_file(p2,buf,make_gso(buf,"GSO1",4,7,42,code,16,0,0,cn,6,1));
    { const char *a[]={"verify",p2,"7"}; rc=run_bin(elf,a,3); chk("neg_flipped_payload",rc==40&&has_sub(g_err,"PAYLOAD_SHA256_MISMATCH")); }

    pjoin(p2,tmp,"sym.gso"); sc1(SYS_unlink,(i64)p2); sc2(SYS_symlink,(i64)p,(i64)p2);
    { const char *a[]={"verify",p2,"7"}; rc=run_bin(elf,a,3); chk("neg_symlink_nofollow",rc==10&&has_sub(g_err,"OPEN_OR_SYMLINK")); }

    pjoin(p2,tmp,"big.gso"); sc1(SYS_unlink,(i64)p2);
    { i64 fd=sc4(SYS_openat,AT_FDCWD,(i64)p2,O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW,0644); if(fd>=0){sc2(SYS_ftruncate,fd,4*1024*1024+1);sc1(SYS_close,fd);} }
    { const char *a[]={"verify",p2,"7"}; rc=run_bin(elf,a,3); chk("neg_oversize_4mib",rc==14&&has_sub(g_err,"CAS_OVERSIZE_4MIB")); }

    pack_reloc(rel,1,9,0,99,0);
    pjoin(p2,tmp,"badk.gso"); write_file(p2,buf,make_gso(buf,"GSO1",1,7,42,code,16,rel,16,cn,6,0));
    { const char *a[]={"verify",p2,"7"}; rc=run_bin(elf,a,3); chk("neg_reloc_bad_kind",rc==32&&has_sub(g_err,"RELOC_BAD_KIND")); }

    pack_reloc(rel,15,1,0,99,0);
    pjoin(p2,tmp,"oob.gso"); write_file(p2,buf,make_gso(buf,"GSO1",1,7,42,code,16,rel,16,cn,6,0));
    { const char *a[]={"verify",p2,"7"}; rc=run_bin(elf,a,3); chk("neg_reloc_oob",rc==31&&has_sub(g_err,"RELOC_OOB")); }

    { const char *a[]={"verify",p,"8"}; rc=run_bin(elf,a,3); chk("neg_abi_epoch_mismatch",rc==23&&has_sub(g_err,"ABI_EPOCH_MISMATCH")); }
    { const char *a1[]={"verify"}; int r1=run_bin(elf,a1,1); const char *a2[]={"bogus",p}; int r2=run_bin(elf,a2,2); chk("neg_bad_argc_and_mode",r1==2&&r2==2); }

    wstr(1,"GSO_CACHE_GATE_TESTS="); wnum(1,g_pass); wstr(1,"/"); wnum(1,g_tot); wstr(1," PASS\n");
    return (g_pass==g_tot)?0:1;
}

static int run_linker_suite(const char *elf, const char *tmp) {
    static u8 buf[2048], c1[16], c2[16], r1[32], r2[16];
    for(int i=0;i<16;i++){c1[i]=0x90;c2[i]=0x90;}
    c1[0]=0xE8; c1[10]=0x48; c1[11]=0x8D;
    char f1[512],f2[512],f2m[512],man[512],oo[512],om[512],fb[512],sb[512];
    pack_reloc(r1,1,1,0,2,0);
    pack_reloc(r1+16,12,2,0,1,0);
    pack_reloc(r2,1,1,0,1,0);
    pjoin(f1,tmp,"l1.gso"); write_file(f1,buf,make_gso(buf,"GSO1",3,7,1,c1,16,r1,32,(const u8*)"aaaa\0",5,0));
    pjoin(f2,tmp,"l2.gso"); write_file(f2,buf,make_gso(buf,"GSO1",1,7,2,c2,14,r2,16,(const u8*)"bbbb\0",5,0));
    pjoin(oo,tmp,"out_ok.bin"); pjoin(om,tmp,"out_mod.bin");

    static char mbuf[2048]; u64 mp=0;
    for(u64 i=0;f1[i];i++) { mbuf[mp++]=f1[i]; }
    mbuf[mp++]='\n';
    for(u64 i=0;f2[i];i++) { mbuf[mp++]=f2[i]; }
    mbuf[mp++]='\n';
    pjoin(man,tmp,"man2.txt"); write_file(man,mbuf,mp);
    { const char *a[]={"link",man,oo,"7"}; int rc=run_bin(elf,a,4); chk("link_two_chunks_ok",rc==0&&has_sub(g_out,"chunks=2 code=30 const=10 relocs=3")); }

    c2[5]=0xCC;
    pjoin(f2m,tmp,"l2m.gso"); write_file(f2m,buf,make_gso(buf,"GSO1",1,7,2,c2,14,r2,16,(const u8*)"bbbb\0",5,0));
    mp=0;
    for(u64 i=0;f1[i];i++) { mbuf[mp++]=f1[i]; }
    mbuf[mp++]='\n';
    for(u64 i=0;f2m[i];i++) { mbuf[mp++]=f2m[i]; }
    mbuf[mp++]='\n';
    pjoin(man,tmp,"man2m.txt"); write_file(man,mbuf,mp);
    { const char *a[]={"link",man,om,"7"}; int rc=run_bin(elf,a,4); chk("incremental_merge_single_chunk_mod",rc==0&&files_diff(oo,om)); }

    pack_reloc(r1,1,1,0,999,0);
    pjoin(fb,tmp,"unres.gso"); write_file(fb,buf,make_gso(buf,"GSO1",3,7,1,c1,16,r1,16,(const u8*)"a\0",2,0));
    mp=0;
    for(u64 i=0;fb[i];i++) { mbuf[mp++]=fb[i]; }
    mbuf[mp++]='\n';
    pjoin(man,tmp,"mu.txt"); write_file(man,mbuf,mp);
    { const char *a[]={"link",man,om,"7"}; int rc=run_bin(elf,a,4); chk("neg_unresolved_symbol",rc==34&&has_sub(g_err,"UNRESOLVED_SYMBOL")); }

    mp=0;
    for(u64 i=0;f1[i];i++) { mbuf[mp++]=f1[i]; }
    mbuf[mp++]='\n';
    for(u64 i=0;f1[i];i++) { mbuf[mp++]=f1[i]; }
    mbuf[mp++]='\n';
    pjoin(man,tmp,"mdup.txt"); write_file(man,mbuf,mp);
    { const char *a[]={"link",man,om,"7"}; int rc=run_bin(elf,a,4); chk("neg_duplicate_fn_id",rc==33&&has_sub(g_err,"DUPLICATE_FN_ID")); }

    pack_reloc(r1,1,9,0,1,0);
    pjoin(fb,tmp,"badk2.gso"); write_file(fb,buf,make_gso(buf,"GSO1",3,7,1,c1,16,r1,16,(const u8*)"a\0",2,0));
    mp=0; for(u64 i=0;fb[i];i++) mbuf[mp++]=fb[i]; mbuf[mp++]='\n';
    pjoin(man,tmp,"mbk.txt"); write_file(man,mbuf,mp);
    { const char *a[]={"link",man,om,"7"}; int rc=run_bin(elf,a,4); chk("neg_bad_reloc_kind",rc==32&&has_sub(g_err,"RELOC_BAD_KIND")); }

    pack_reloc(r1,15,1,0,1,0);
    pjoin(fb,tmp,"oob2.gso"); write_file(fb,buf,make_gso(buf,"GSO1",3,7,1,c1,16,r1,16,(const u8*)"a\0",2,0));
    mp=0; for(u64 i=0;fb[i];i++) mbuf[mp++]=fb[i]; mbuf[mp++]='\n';
    pjoin(man,tmp,"moob.txt"); write_file(man,mbuf,mp);
    { const char *a[]={"link",man,om,"7"}; int rc=run_bin(elf,a,4); chk("neg_reloc_oob",rc==31&&has_sub(g_err,"RELOC_OOB")); }

    pjoin(fb,tmp,"tamp.gso"); write_file(fb,buf,make_gso(buf,"GSO1",4,7,1,c1,16,0,0,(const u8*)"a\0",2,1));
    mp=0; for(u64 i=0;fb[i];i++) mbuf[mp++]=fb[i]; mbuf[mp++]='\n';
    pjoin(man,tmp,"mt.txt"); write_file(man,mbuf,mp);
    { const char *a[]={"link",man,om,"7"}; int rc=run_bin(elf,a,4); chk("neg_tampered_chunk",rc==40&&has_sub(g_err,"PAYLOAD_SHA256_MISMATCH")); }

    pjoin(sb,tmp,"sym_c.gso"); sc1(SYS_unlink,(i64)sb); sc2(SYS_symlink,(i64)f1,(i64)sb);
    mp=0; for(u64 i=0;sb[i];i++) mbuf[mp++]=sb[i]; mbuf[mp++]='\n';
    pjoin(man,tmp,"ms.txt"); write_file(man,mbuf,mp);
    { const char *a[]={"link",man,om,"7"}; int rc=run_bin(elf,a,4); chk("neg_chunk_symlink_nofollow",rc==10&&has_sub(g_err,"CHUNK_OPEN_OR_SYMLINK")); }

    pjoin(sb,tmp,"sym_m.txt"); sc1(SYS_unlink,(i64)sb); sc2(SYS_symlink,(i64)man,(i64)sb);
    { const char *a[]={"link",sb,om,"7"}; int rc=run_bin(elf,a,4); chk("neg_manifest_symlink_nofollow",rc==10&&has_sub(g_err,"MANIFEST_OPEN_OR_SYMLINK")); }

    pjoin(man,tmp,"man2.txt");
    { const char *a[]={"link",man,om,"8"}; int rc=run_bin(elf,a,4); chk("neg_abi_epoch_mismatch",rc==23&&has_sub(g_err,"ABI_EPOCH_MISMATCH")); }
    { const char *a1[]={"link"}; int r1c=run_bin(elf,a1,1); const char *a2[]={"bogus",man}; int r2c=run_bin(elf,a2,2); chk("neg_bad_argc_and_mode",r1c==2&&r2c==2); }

    wstr(1,"GSO_LINKER_CORE_TESTS="); wnum(1,g_pass); wstr(1,"/"); wnum(1,g_tot); wstr(1," PASS\n");
    return (g_pass==g_tot)?0:1;
}

static int run_suite_suite(const char *elf, const char *tmp) {
    static u8 buf[2048], code[32], rel[16];
    static char manbuf[65536];
    u64 mp=0;
    char p50[512], p[512], man[512], oa[512], ob[512], sym[512];
    code[0]=0xE8; for(int i=1;i<32;i++) code[i]=0x90;
    for(int i=0;i<100;i++){
        char fn[32]; int fk=0; fn[fk++]='c';fn[fk++]='_';fn[fk++]=(char)('0'+i/100);fn[fk++]=(char)('0'+(i/10)%10);fn[fk++]=(char)('0'+i%10);fn[fk++]='.';fn[fk++]='g';fn[fk++]='s';fn[fk++]='o';fn[fk]=0;
        char kn[16]; int kk=0; kn[kk++]='f';kn[kk++]='n';kn[kk++]='_';kn[kk++]=(char)('0'+i/100);kn[kk++]=(char)('0'+(i/10)%10);kn[kk++]=(char)('0'+i%10);kn[kk]=0;
        pack_reloc(rel,1,1,0,(u32)(((i+1)%100)+1000),0);
        pjoin(p,tmp,fn); write_file(p,buf,make_gso(buf,"GSO1",(u16)(i==0?3:1),7,(u32)(1000+i),code,32,rel,16,(const u8*)kn,(u32)(kk+1),0));
        if(i==50){for(u64 k=0;p[k];k++)p50[k]=p[k];p50[slen(p)]=0;}
        for(u64 k=0;p[k];k++) { manbuf[mp++]=p[k]; }
        manbuf[mp++]='\n';
    }
    pjoin(man,tmp,"m100.txt"); write_file(man,manbuf,mp);
    pjoin(oa,tmp,"out_a.bin"); pjoin(ob,tmp,"out_b.bin");

    { const char *a[]={man,p50,oa,ob,"7"}; int rc=run_bin(elf,a,5); chk("suite_100_chunks_baseline",rc==0&&has_sub(g_out,"det_link=MATCH")); }

    char oa0[512]; pjoin(oa0,tmp,"out_a0.bin");
    static u8 s0[4096]; u64 n0=read_file(oa,s0,sizeof(s0)); write_file(oa0,s0,n0);

    for(int i=5;i<32;i++) code[i]=0xCC;
    pack_reloc(rel,1,1,0,1051,0);
    write_file(p50,buf,make_gso(buf,"GSO1",1,7,1050,code,32,rel,16,(const u8*)"fn_050\0",7,0));
    { const char *a[]={man,p50,oa,ob,"7"}; int rc=run_bin(elf,a,5); chk("suite_1mod_99cached_det",rc==0&&has_sub(g_out,"det_link=MATCH")&&files_diff(oa0,oa)); }

    { const char *a[]={man,p50,oa,ob,"8"}; int rc=run_bin(elf,a,5); chk("neg_suite_epoch_mismatch",rc==20&&has_sub(g_err,"CACHE_GATE_VERIFY_FAILED")); }
    { const char *a[]={man,p50}; int rc=run_bin(elf,a,2); chk("neg_suite_bad_argc",rc==2&&has_sub(g_err,"USAGE_ARGC")); }

    pjoin(sym,tmp,"sym_50.gso"); sc1(SYS_unlink,(i64)sym); sc2(SYS_symlink,(i64)p50,(i64)sym);
    { const char *a[]={man,sym,oa,ob,"7"}; int rc=run_bin(elf,a,5); chk("neg_suite_symlink_chunk",rc==20&&has_sub(g_err,"CACHE_GATE_VERIFY_FAILED")); }

    wstr(1,"GSO_SUITE_GATE_TESTS="); wnum(1,g_pass); wstr(1,"/"); wnum(1,g_tot); wstr(1," PASS\n");
    return (g_pass==g_tot)?0:1;
}

int gs_main(int argc, char **argv) {
    if (argc==4 && seq(argv[1],"--cache"))  return run_cache_suite(argv[2],argv[3]);
    if (argc==4 && seq(argv[1],"--linker")) return run_linker_suite(argv[2],argv[3]);
    if (argc==4 && seq(argv[1],"--suite"))  return run_suite_suite(argv[2],argv[3]);
    wstr(2,"usage: gs_gso_test_runner.elf --cache|--linker|--suite <elf> <tmp>\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile("xor %rbp,%rbp\n mov (%rsp),%rdi\n lea 8(%rsp),%rsi\n and $-16,%rsp\n call gs_main\n mov %eax,%edi\n mov $231,%eax\n syscall\n");
}
