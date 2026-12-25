.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_source_view.s
# Zero-libc x86-64 port of canonicalName & pathName checks from src/native-source-view.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

is_alpha_u:
    cmp $'_', %dil; je .au_yes
    cmp $'A', %dil; jb .au_no
    cmp $'Z', %dil; jbe .au_yes
    cmp $'a', %dil; jb .au_no
    cmp $'z', %dil; jbe .au_yes
.au_no:  xor %eax, %eax; ret
.au_yes: mov $1, %eax; ret

is_alnum_u:
    cmp $'0', %dil; jb .an_chk
    cmp $'9', %dil; jbe .an_yes
.an_chk: jmp is_alpha_u
.an_yes: mov $1, %eax; ret

# check_name(%rdi=s) -> %eax 1/0
check_name:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .cn_0
    push %rdi; mov %cl, %dil; call is_alpha_u; pop %rdi
    test %eax, %eax; jz .cn_0
    inc %rdi
.cn_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .cn_1
    push %rdi; mov %cl, %dil; call is_alnum_u; pop %rdi
    test %eax, %eax; jz .cn_0
    inc %rdi; jmp .cn_l
.cn_1: mov $1, %eax; ret
.cn_0: xor %eax, %eax; ret

# check_path(%rdi=s) -> %eax 1/0 (dot-separated canonicalNames)
check_path:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .cp_0
.cp_seg:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .cp_0
    push %rdi; mov %cl, %dil; call is_alpha_u; pop %rdi
    test %eax, %eax; jz .cp_0
    inc %rdi
.cp_rest:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .cp_1
    cmp $'.', %cl; je .cp_dot
    push %rdi; mov %cl, %dil; call is_alnum_u; pop %rdi
    test %eax, %eax; jz .cp_0
    inc %rdi; jmp .cp_rest
.cp_dot:
    inc %rdi; jmp .cp_seg
.cp_1: mov $1, %eax; ret
.cp_0: xor %eax, %eax; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_cn(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cn
    mov %r15, %rdi; lea s_cp(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cp
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_cn:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call check_name
    test %eax, %eax; jnz .out_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_cp:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call check_path
    test %eax, %eax; jnz .out_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok

.out_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_cn:       .asciz "check-name"
s_cp:       .asciz "check-path"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_info_out: .asciz "gs_native_source_view cmds=info,check-name,check-path\n"
s_unknown:  .asciz "error: unknown command\n"
