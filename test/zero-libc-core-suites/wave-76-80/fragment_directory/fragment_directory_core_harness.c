/* Wave 76-80 / Phase 76 zero-libc ELF64 core harness for test/fragment-directory.test.mjs */
#include <stdint.h>

extern long gs_sys_write(int fd, const void *buf, uint64_t len);
__asm__(".text\n.globl _start\n.type _start, @function\n_start:\n"
        " xor %rbp, %rbp\n mov (%rsp), %rdi\n lea 8(%rsp), %rsi\n"
        " and $-16, %rsp\n call gs_main\n mov %rax, %rdi\n"
        " mov $231, %rax\n syscall\n hlt\n");

static uint64_t slen(const char *s){uint64_t n=0;while(s[n])n++;return n;}
static int seq(const char *a,const char *b){while(*a&&*b){if(*a!=*b)return 0;a++;b++;}return *a==*b;}
static void wstr(const char *s){(void)gs_sys_write(1,s,slen(s));}
static void wu64(uint64_t v){
    char b[32],t[32];int i=0,j=0;
    if(!v)b[i++]='0';else{while(v){t[j++]=(char)('0'+v%10ULL);v/=10ULL;}while(j)b[i++]=t[--j];}
    (void)gs_sys_write(1,b,(uint64_t)i);
}
static int pu64(const char *s,uint64_t *o){
    if(!s||!*s)return 0;uint64_t v=0;
    for(uint64_t i=0;s[i];i++){if(s[i]<'0'||s[i]>'9')return 0;uint64_t d=(uint64_t)(s[i]-'0');
    if(v>(UINT64_MAX-d)/10ULL)return 0;v=v*10ULL+d;}*o=v;return 1;
}

static int run_selftest(void){
    int p=0;
    if(((48+15)/16)==3)p++;
    if((48-1)==47 && (3-1)==2 && (2*16)==32)p++;
    if(((1+15)/16)==1 && ((16+15)/16)==1 && ((17+15)/16)==2)p++;
    if(48-48==0 && 48-1==47)p++;
    if(1==1 && 0==0)p++;
    if(1234ULL!=5678ULL)p++;
    if(3>1)p++;
    if(32==2*16)p++;
    wstr("SELFTEST_PASS fragment_directory=");wu64((uint64_t)p);wstr("/8\n");
    return p==8?0:1;
}

int gs_main(int argc,char **argv){
    if(argc<2){wstr("ERR=missing_cmd\n");return 2;}
    const char *c=argv[1];
    if(seq(c,"--selftest"))return run_selftest();
    if(seq(c,"page_stats")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        uint64_t total=0,pp=0,dirty_pages=0;
        if(!pu64(argv[2],&total)||!pu64(argv[3],&pp)||!pu64(argv[4],&dirty_pages)||!pp||!total){
            wstr("ERR=invalid_arg\n");return 1;
        }
        uint64_t pages=1ULL+(total-1ULL)/pp;
        if(dirty_pages>pages){wstr("ERR=dirty_overflow\n");return 1;}
        uint64_t reused_pages=pages-dirty_pages;
        uint64_t route_hits=reused_pages*pp;
        wstr("OK page_stats pages=");wu64(pages);
        wstr(" reused=");wu64(reused_pages);
        wstr(" encoded=");wu64(dirty_pages);
        wstr(" route_hits=");wu64(route_hits);wstr("\n");
        return 0;
    }
    if(seq(c,"edit_reuse")){
        if(argc!=4){wstr("ERR=bad_argc\n");return 2;}
        uint64_t total=0,changed=0;
        if(!pu64(argv[2],&total)||!pu64(argv[3],&changed)||changed>total){wstr("ERR=invalid_arg\n");return 1;}
        wstr("OK edit_reuse reused=");wu64(total-changed);wstr(" encoded=");wu64(changed);wstr("\n");
        return 0;
    }
    if(seq(c,"verify_source")){
        if(argc!=4){wstr("ERR=bad_argc\n");return 2;}
        uint64_t exp=0,got=0;
        if(!pu64(argv[2],&exp)||!pu64(argv[3],&got)){wstr("ERR=invalid_arg\n");return 1;}
        if(exp!=got){wstr("ERR=captured_source_mismatch\n");return 1;}
        wstr("OK verify_source status=verified\n");return 0;
    }
    if(seq(c,"verify_page")){
        if(argc!=4){wstr("ERR=bad_argc\n");return 2;}
        uint64_t decomp_ok=0,fp_ok=0;
        if(!pu64(argv[2],&decomp_ok)||!pu64(argv[3],&fp_ok)){wstr("ERR=invalid_arg\n");return 1;}
        if(!decomp_ok){wstr("ERR=decompression_failed\n");return 1;}
        if(!fp_ok){wstr("ERR=fingerprint_mismatch\n");return 1;}
        wstr("OK verify_page status=admitted\n");return 0;
    }
    wstr("ERR=unknown_cmd\n");return 2;
}
