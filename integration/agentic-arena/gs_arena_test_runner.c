/* Zero-libc ELF64 test runner for integration/agentic-arena scripts.
 * Replaces all 3 embedded python3 harnesses:
 *   --gate    <gate.elf> <tmp>
 *   --scanner <scanner.elf> <gate.elf> <tmp>
 *   --suite   <suite.elf> <gate.elf> <scanner.elf> <tmp>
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
static void copy_file(const char *src,const char *dst){static u8 cb[65536];u64 n=read_file(src,cb,sizeof(cb));write_file(dst,cb,n);}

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

static u64 make_asc(u8 *out, const char *magic, u16 flags, u32 tasks, u32 passes,
                    const u8 *payload, u64 plen, u8 base_fill, u8 res_fill, int bad_sha) {
    for (int i=0;i<128;i++) out[i]=0;
    for (int i=0;i<4;i++) out[i]=(u8)magic[i];
    put_u16(out+4,1); put_u16(out+6,flags);
    put_u32(out+8,tasks); put_u32(out+12,passes); put_u32(out+16,2);
    put_u32(out+20,403); put_u32(out+24,128000); put_u32(out+28,512);
    put_u32(out+32,4200); put_u32(out+36,(u32)plen);
    u8 sha[32]; gs_sha256(payload,plen,sha);
    if (bad_sha) sha[0]^=0xff;
    for (int i=0;i<32;i++) out[40+i]=sha[i];
    for (int i=0;i<32;i++) out[72+i]=base_fill;
    for (int i=0;i<24;i++) out[104+i]=res_fill;
    for (u64 i=0;i<plen;i++) out[128+i]=payload[i];
    return 128+plen;
}

static int run_gate_suite(const char *gate, const char *tmp) {
    static u8 buf[1024];
    const char *pl = "{\"suite\":\"arena-v1\",\"domains\":[\"myvpn\",\"greenchat\",\"tender\",\"om\"]}\n";
    u64 plen = slen(pl);
    u8 psha[32], phex[65]; gs_sha256((const u8*)pl, plen, psha); gs_hex_encode(psha, 32, phex); phex[64]=0;
    char p[512], p2[512]; int rc;

    pjoin(p,tmp,"full.asc"); write_file(p,buf,make_asc(buf,"ASC1",7,30,30,(const u8*)pl,plen,0xaa,0,0));
    { const char *a[]={"verify-scorecard",p}; rc=run_bin(gate,a,2); chk("valid_full_scorecard",rc==0&&has_sub(g_out,(const char*)phex)&&has_sub(g_out,"task_count=30")); }

    pjoin(p2,tmp,"smoke.asc"); write_file(p2,buf,make_asc(buf,"ASC1",0x17,3,3,(const u8*)pl,plen,0xaa,0,0));
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("valid_smoke_scorecard",rc==0&&has_sub(g_out,"task_count=3")); }

    pjoin(p2,tmp,"bmagic.asc"); write_file(p2,buf,make_asc(buf,"NOPE",7,30,30,(const u8*)pl,plen,0xaa,0,0));
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("neg_bad_magic",rc!=0&&has_sub(g_err,"BAD_MAGIC")); }

    pjoin(p2,tmp,"trunc.asc"); write_file(p2,"ASC1",4);
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("neg_truncated",rc!=0&&has_sub(g_err,"TRUNCATED_HEADER")); }

    pjoin(p2,tmp,"nopar.asc"); write_file(p2,buf,make_asc(buf,"ASC1",6,30,30,(const u8*)pl,plen,0xaa,0,0));
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("neg_no_parity",rc!=0&&has_sub(g_err,"PARITY_NOT_OK")); }

    pjoin(p2,tmp,"badtc.asc"); write_file(p2,buf,make_asc(buf,"ASC1",7,5,5,(const u8*)pl,plen,0xaa,0,0));
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("neg_task_count_range",rc!=0&&has_sub(g_err,"ARENA_TASK_COUNT_RANGE")); }

    pjoin(p2,tmp,"badpc.asc"); write_file(p2,buf,make_asc(buf,"ASC1",7,30,29,(const u8*)pl,plen,0xaa,0,0));
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("neg_pass_mismatch",rc!=0&&has_sub(g_err,"PASS_COUNT_MISMATCH")); }

    pjoin(p2,tmp,"badsha.asc"); write_file(p2,buf,make_asc(buf,"ASC1",7,30,30,(const u8*)pl,plen,0xaa,0,1));
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("neg_bad_payload_sha",rc!=0&&has_sub(g_err,"PAYLOAD_SHA256_MISMATCH")); }

    pjoin(p2,tmp,"zbase.asc"); write_file(p2,buf,make_asc(buf,"ASC1",7,30,30,(const u8*)pl,plen,0,0,0));
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("neg_zero_baseline",rc!=0&&has_sub(g_err,"ZERO_BASELINE_SHA256")); }

    pjoin(p2,tmp,"nzres.asc"); write_file(p2,buf,make_asc(buf,"ASC1",7,30,30,(const u8*)pl,plen,0xaa,1,0));
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("neg_nonzero_reserved",rc!=0&&has_sub(g_err,"NONZERO_RESERVED")); }

    pjoin(p2,tmp,"sym.asc"); sc1(SYS_unlink,(i64)p2); sc2(SYS_symlink,(i64)p,(i64)p2);
    { const char *a[]={"verify-scorecard",p2}; rc=run_bin(gate,a,2); chk("neg_symlink_nofollow",rc!=0&&has_sub(g_err,"OPEN_OR_SYMLINK")); }

    char d1[512], d2[512], d3[512];
    const char *raw = "same-evolution-bytes\n";
    pjoin(d1,tmp,"e1.txt"); write_file(d1,raw,slen(raw));
    pjoin(d2,tmp,"e2.txt"); write_file(d2,raw,slen(raw));
    pjoin(d3,tmp,"e3.txt"); write_file(d3,"different\n",10);
    { const char *a[]={"check-dedup",d1,d2,"0"}; rc=run_bin(gate,a,4); chk("dedup_real_dup_unpinned",rc==0&&has_sub(g_out,"DEDUP=true")&&has_sub(g_out,"PRUNE_DUPLICATE")); }
    { const char *a[]={"check-dedup",d1,d2,"1"}; rc=run_bin(gate,a,4); chk("dedup_real_dup_pinned_keep",rc==0&&has_sub(g_out,"DEDUP=true")&&has_sub(g_out,"KEEP_PINNED")); }
    { const char *a[]={"check-dedup",d1,d3,"0"}; rc=run_bin(gate,a,4); chk("dedup_distinct_keep",rc==0&&has_sub(g_out,"DEDUP=false")&&has_sub(g_out,"KEEP_DISTINCT")); }

    u8 ds[32], dh[65]; gs_sha256((const u8*)raw,slen(raw),ds); gs_hex_encode(ds,32,dh); dh[64]=0;
    { const char *a[]={"hash-file",d1}; rc=run_bin(gate,a,2); chk("hash_file_parity",rc==0&&has_sub(g_out,(const char*)dh)); }

    wstr(1,"ARENA_GATE_TESTS="); wnum(1,g_pass); wstr(1,"/"); wnum(1,g_tot); wstr(1,"\n");
    return (g_pass==g_tot)?0:1;
}

static int run_scanner_suite(const char *scanner, const char *gate, const char *tmp) {
    char a[512],b[512],c[512],d[512],man[512],sym[512],pl[512],out_asc[512];
    pjoin(a,tmp,"a.txt"); write_file(a,"alpha\n",6);
    pjoin(b,tmp,"b.txt"); write_file(b,"alpha\n",6);
    pjoin(c,tmp,"c.txt"); write_file(c,"alpha\n",6);
    pjoin(d,tmp,"d.txt"); write_file(d,"beta\n",5);
    static char m[2048];
    m[0]=0;
    u64 mp=0;
    const char *ent[4]={a,b,c,d}; const char *pin[4]={"0","1","0","0"};
    for(int i=0;i<4;i++){m[mp++]=pin[i][0];m[mp++]='\t';for(u64 k=0;ent[i][k];k++)m[mp++]=ent[i][k];m[mp++]='\n';}
    pjoin(man,tmp,"man.tsv"); write_file(man,m,mp);
    { const char *ar[]={"scan-manifest",man,"-1"}; int rc=run_bin(scanner,ar,3); chk("scan_manifest_dups",rc==0&&has_sub(g_out,"files=4")&&has_sub(g_out,"unique=2")&&has_sub(g_out,"dup_groups=1")); }

    pjoin(sym,tmp,"sym.txt"); sc1(SYS_unlink,(i64)sym); sc2(SYS_symlink,(i64)a,(i64)sym);
    mp=0; m[mp++]='0'; m[mp++]='\t'; for(u64 k=0;sym[k];k++)m[mp++]=sym[k]; m[mp++]='\n';
    pjoin(man,tmp,"sym.tsv"); write_file(man,m,mp);
    { const char *ar[]={"scan-manifest",man,"-1"}; int rc=run_bin(scanner,ar,3); chk("neg_entry_symlink_nofollow",rc!=0&&has_sub(g_err,"ENTRY_OPEN_OR_SYMLINK")); }

    pjoin(man,tmp,"bad.tsv"); write_file(man,"no_tab_here\n",12);
    { const char *ar[]={"scan-manifest",man,"-1"}; int rc=run_bin(scanner,ar,3); chk("neg_malformed_tsv",rc!=0&&has_sub(g_err,"MALFORMED_MANIFEST_LINE")); }

    mp=0; m[mp++]='9'; m[mp++]='\t'; for(u64 k=0;a[k];k++)m[mp++]=a[k]; m[mp++]='\n';
    pjoin(man,tmp,"bp.tsv"); write_file(man,m,mp);
    { const char *ar[]={"scan-manifest",man,"-1"}; int rc=run_bin(scanner,ar,3); chk("neg_bad_pinned_flag",rc!=0&&has_sub(g_err,"BAD_PINNED_FLAG")); }

    pjoin(man,tmp,"emp.tsv"); write_file(man,"",0);
    { const char *ar[]={"scan-manifest",man,"-1"}; int rc=run_bin(scanner,ar,3); chk("neg_empty_manifest",rc!=0&&has_sub(g_err,"EMPTY_MANIFEST")); }

    pjoin(man,tmp,"miss.tsv"); write_file(man,"0\t/nonexistent_arena_entry.txt\n",31);
    { const char *ar[]={"scan-manifest",man,"-1"}; int rc=run_bin(scanner,ar,3); chk("neg_missing_entry",rc!=0&&has_sub(g_err,"ENTRY_OPEN_OR_SYMLINK")); }

    pjoin(pl,tmp,"payload.json"); write_file(pl,"{\"suite\":\"arena-v1\"}\n",21);
    pjoin(out_asc,tmp,"built.asc");
    { const char *ar[]={"build-scorecard",out_asc,"7","30","30","0","403","14384","512","0",a,pl}; int rc=run_bin(scanner,ar,12); chk("build_scorecard_ok",rc==0&&has_sub(g_out,"BUILD_OK")); }
    { const char *ar[]={"verify-scorecard",out_asc}; int rc=run_bin(gate,ar,2); chk("roundtrip_verify_scorecard_ok",rc==0&&has_sub(g_out,"OK scorecard=ASC1 task_count=30 pass_count=30")); }

    wstr(1,"ARENA_SCANNER_TESTS="); wnum(1,g_pass); wstr(1,"/"); wnum(1,g_tot); wstr(1,"\n");
    return (g_pass==g_tot)?0:1;
}

static int run_suite_suite(const char *suite, const char *gate, const char *scanner, const char *tmp) {
    char bm[512],pl[512],asc[512],tp1[512],tp2[512],sp1[512],sasc[512],cb[512],mg[512];
    static u8 buf[65536];
    { const char *ar[]={"verify-pins",gate,scanner}; int rc=run_bin(suite,ar,3); chk("suite_verify_pins_ok",rc==0&&has_sub(g_out,"SUITE_PINS_OK=2/2")); }

    pjoin(bm,tmp,"baseline_manifest.txt"); write_file(bm,"suite=agentic-arena-v1\n",23);
    pjoin(pl,tmp,"smoke_payload.json"); write_file(pl,"{\"suite\":\"arena-v1-smoke\"}\n",27);
    pjoin(asc,tmp,"smoke_e2e.asc");
    { const char *ar[]={"build-scorecard",asc,"23","4","4","0","403","14384","512","0",bm,pl}; int rc=run_bin(scanner,ar,12); chk("e2e_build_smoke_scorecard",rc==0&&has_sub(g_out,"BUILD_OK")); }
    { const char *ar[]={"verify-suite",gate,scanner,asc}; int rc=run_bin(suite,ar,4); chk("e2e_verify_suite_smoke_ok",rc==0&&has_sub(g_out,"SUITE_GATE_OK=3/3")); }

    pjoin(tp1,tmp,"t_p1.elf"); copy_file(gate,tp1); u64 n1=read_file(tp1,buf,sizeof(buf)); if(n1>0) buf[n1-1]^=1; write_file(tp1,buf,n1);
    { const char *ar[]={"verify-suite",tp1,scanner,asc}; int rc=run_bin(suite,ar,4); chk("neg_tampered_p1_sha256",rc!=0&&has_sub(g_err,"PIN_SHA256_MISMATCH")); }

    pjoin(tp2,tmp,"t_p2.elf"); write_file(tp2,"short",5);
    { const char *ar[]={"verify-suite",gate,tp2,asc}; int rc=run_bin(suite,ar,4); chk("neg_wrong_size_p2",rc!=0&&has_sub(g_err,"PIN_SIZE_MISMATCH")); }

    pjoin(sp1,tmp,"s_p1.elf"); sc1(SYS_unlink,(i64)sp1); sc2(SYS_symlink,(i64)gate,(i64)sp1);
    { const char *ar[]={"verify-suite",sp1,scanner,asc}; int rc=run_bin(suite,ar,4); chk("neg_symlink_p1_nofollow",rc!=0&&has_sub(g_err,"PIN_OPEN_OR_SYMLINK")); }

    pjoin(sasc,tmp,"s_asc.asc"); sc1(SYS_unlink,(i64)sasc); sc2(SYS_symlink,(i64)asc,(i64)sasc);
    { const char *ar[]={"verify-suite",gate,scanner,sasc}; int rc=run_bin(suite,ar,4); chk("neg_symlink_scorecard_nofollow",rc!=0&&has_sub(g_err,"ASC_OPEN_OR_SYMLINK")); }

    pjoin(cb,tmp,"cb.asc"); u64 na=read_file(asc,buf,sizeof(buf)); if(na>128) buf[na-1]^=0xff; write_file(cb,buf,na);
    { const char *ar[]={"verify-suite",gate,scanner,cb}; int rc=run_bin(suite,ar,4); chk("neg_corrupted_scorecard_payload",rc!=0&&has_sub(g_err,"ASC_PAYLOAD_SHA256")); }

    pjoin(mg,tmp,"mg.asc"); na=read_file(asc,buf,sizeof(buf)); if(na>4) buf[0]='X'; write_file(mg,buf,na);
    { const char *ar[]={"verify-suite",gate,scanner,mg}; int rc=run_bin(suite,ar,4); chk("neg_bad_scorecard_magic",rc!=0&&has_sub(g_err,"ASC_BAD_MAGIC")); }

    wstr(1,"ARENA_SUITE_TESTS="); wnum(1,g_pass); wstr(1,"/"); wnum(1,g_tot); wstr(1,"\n");
    return (g_pass==g_tot)?0:1;
}

int gs_main(int argc, char **argv) {
    if (argc==4 && seq(argv[1],"--gate"))    return run_gate_suite(argv[2],argv[3]);
    if (argc==5 && seq(argv[1],"--scanner")) return run_scanner_suite(argv[2],argv[3],argv[4]);
    if (argc==6 && seq(argv[1],"--suite"))   return run_suite_suite(argv[2],argv[3],argv[4],argv[5]);
    wstr(2,"usage: gs_arena_test_runner.elf --gate|--scanner|--suite ...\n");
    return 2;
}

__attribute__((naked)) void _start(void) {
    __asm__ volatile("xor %rbp,%rbp\n mov (%rsp),%rdi\n lea 8(%rsp),%rsi\n and $-16,%rsp\n call gs_main\n mov %eax,%edi\n mov $231,%eax\n syscall\n");
}
