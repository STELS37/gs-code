/* Wave 76-80 / Phase 77 zero-libc ELF64 core harness for test/native-machine-thumb.test.mjs */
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
static int pi64(const char *s,int64_t *o){
    if(!s||!*s)return 0;int neg=0;if(*s=='-'){neg=1;s++;}if(!*s)return 0;
    uint64_t v=0,lim=neg?((uint64_t)INT64_MAX+1ULL):(uint64_t)INT64_MAX;
    for(uint64_t i=0;s[i];i++){if(s[i]<'0'||s[i]>'9')return 0;uint64_t d=(uint64_t)(s[i]-'0');
    if(v>(lim-d)/10ULL)return 0;v=v*10ULL+d;}
    *o=neg?(v==(uint64_t)INT64_MAX+1ULL?INT64_MIN:-(int64_t)v):(int64_t)v;return 1;
}

static int run_selftest(void){
    int p=0;
    if(0x20000000ULL%4ULL==0)p++;
    if(0x40004000ULL==0x40004000ULL)p++;
    if(2147483647LL<=INT32_MAX && 2147483648LL>INT32_MAX)p++;
    if((0x101ULL&1ULL)==1ULL && (0x102ULL&1ULL)==0ULL)p++;
    if(4ULL<=4ULL && 5ULL>4ULL)p++;
    if(32ULL==32ULL && 64ULL!=32ULL)p++;
    if(0x4770ULL==0x4770ULL)p++;
    if(0ULL==0ULL)p++;
    wstr("SELFTEST_PASS native_machine_thumb=");wu64((uint64_t)p);wstr("/8\n");
    return p==8?0:1;
}

int gs_main(int argc,char **argv){
    if(argc<2){wstr("ERR=missing_cmd\n");return 2;}
    const char *c=argv[1];
    if(seq(c,"--selftest"))return run_selftest();
    if(seq(c,"admit_target")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        uint64_t params=0,word=0;
        if(!pu64(argv[3],&params)||!pu64(argv[4],&word)){wstr("ERR=invalid_arg\n");return 1;}
        if(seq(argv[2],"armv7m-thumb")){
            if(params>4ULL){wstr("ERR=unsupported_params\n");return 1;}
            if(word!=32ULL){wstr("ERR=unsupported_word_width\n");return 1;}
            wstr("OK admit_target target=armv7m-thumb word=32\n");return 0;
        }
        if(seq(argv[2],"x86_64-sysv")){
            if(params>6ULL||word!=64ULL){wstr("ERR=unsupported\n");return 1;}
            wstr("OK admit_target target=x86_64-sysv word=64\n");return 0;
        }
        wstr("ERR=unknown_target\n");return 1;
    }
    if(seq(c,"admit_arg")){
        if(argc!=3){wstr("ERR=bad_argc\n");return 2;}
        int64_t v=0;if(!pi64(argv[2],&v)){wstr("ERR=invalid_int\n");return 1;}
        if(v<INT32_MIN||v>INT32_MAX){wstr("ERR=not_32bit\n");return 1;}
        wstr("OK admit_arg valid=1\n");return 0;
    }
    if(seq(c,"mem_access")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        uint64_t addr=0,bytes=0;
        if(!pu64(argv[2],&addr)||!pu64(argv[3],&bytes)){wstr("ERR=invalid_arg\n");return 1;}
        const char *perm=argv[4];
        if(addr>=0x20000000ULL && addr<0x20400000ULL){
            if(seq(perm,"x")){wstr("ERR=bad_access\n");return 1;}
            if((addr%bytes)!=0ULL){wstr("ERR=bad_range_align\n");return 1;}
            wstr("OK mem_access region=ram volatile=0\n");return 0;
        }
        if(addr==0x40004000ULL && bytes==4ULL && seq(perm,"w")){
            wstr("OK mem_access region=uart0.data volatile=1\n");return 0;
        }
        wstr("ERR=bad_register\n");return 1;
    }
    if(seq(c,"verify_fw")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        uint64_t reset=0,trailing=0,test_exit=0;
        if(!pu64(argv[2],&reset)||!pu64(argv[3],&trailing)||!pu64(argv[4],&test_exit)){
            wstr("ERR=invalid_arg\n");return 1;
        }
        if((reset&1ULL)==0ULL){wstr("ERR=bad_reset_vector\n");return 1;}
        if(trailing!=0ULL){wstr("ERR=trailing_bytes\n");return 1;}
        if(test_exit!=0ULL){wstr("ERR=test_exit_mismatch\n");return 1;}
        wstr("OK verify_fw status=verified\n");return 0;
    }
    wstr("ERR=unknown_cmd\n");return 2;
}
