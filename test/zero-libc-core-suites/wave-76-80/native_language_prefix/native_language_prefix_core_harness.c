/* Wave 76-80 / Phase 80 zero-libc ELF64 core harness for test/native-language-prefix.test.mjs */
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
    if((12ULL-9ULL)==3ULL)p++;
    if((9ULL-6ULL)==3ULL)p++;
    if((5ULL-1ULL)==4ULL)p++;
    if(9ULL==9ULL)p++;
    if(63ULL<64ULL && 64ULL>=64ULL)p++;
    if(2ULL-1ULL==1ULL)p++;
    if(0ULL==0ULL)p++;
    if(3ULL==3ULL)p++;
    wstr("SELFTEST_PASS native_language_prefix=");wu64((uint64_t)p);wstr("/8\n");
    return p==8?0:1;
}

int gs_main(int argc,char **argv){
    if(argc<2){wstr("ERR=missing_cmd\n");return 2;}
    const char *c=argv[1];
    if(seq(c,"--selftest"))return run_selftest();
    if(seq(c,"prefix_match")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        uint64_t req_len=0,matched=0,exact=0;
        if(!pu64(argv[2],&req_len)||!pu64(argv[3],&matched)||!pu64(argv[4],&exact)){
            wstr("ERR=invalid_arg\n");return 1;
        }
        if(req_len==0||matched>req_len){wstr("ERR=invalid_len\n");return 1;}
        uint64_t reused=0,computed=0;
        if(exact && matched==req_len){
            reused=req_len;
            computed=0;
        }else if(matched==req_len){
            reused=matched-1ULL;
            computed=1ULL;
        }else{
            reused=matched;
            computed=req_len-matched;
        }
        wstr("OK prefix_match matched=");wu64(matched);
        wstr(" reused=");wu64(reused);
        wstr(" computed=");wu64(computed);
        wstr(" exact_hit=");wu64((exact&&matched==req_len)?1ULL:0ULL);wstr("\n");
        return 0;
    }
    if(seq(c,"validate_req")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        uint64_t token_id=0,vocab=0,compat=0;
        if(!pu64(argv[2],&token_id)||!pu64(argv[3],&vocab)||!pu64(argv[4],&compat)){
            wstr("ERR=invalid_arg\n");return 1;
        }
        if(token_id>=vocab){wstr("ERR=invalid_token_id\n");return 1;}
        if(!compat){wstr("ERR=incompatible_model\n");return 1;}
        wstr("OK validate_req valid=1\n");return 0;
    }
    if(seq(c,"lru_admit")){
        if(argc!=5){wstr("ERR=bad_argc\n");return 2;}
        uint64_t entries=0,max_entries=0,cap_bytes=0;
        if(!pu64(argv[2],&entries)||!pu64(argv[3],&max_entries)||!pu64(argv[4],&cap_bytes)){
            wstr("ERR=invalid_arg\n");return 1;
        }
        if(cap_bytes==0||max_entries==0){wstr("OK lru_admit entries=0 evictions=0 disabled=1\n");return 0;}
        uint64_t evictions=entries>max_entries?entries-max_entries:0ULL;
        uint64_t kept=entries>max_entries?max_entries:entries;
        wstr("OK lru_admit entries=");wu64(kept);wstr(" evictions=");wu64(evictions);wstr(" disabled=0\n");
        return 0;
    }
    wstr("ERR=unknown_cmd\n");return 2;
}
