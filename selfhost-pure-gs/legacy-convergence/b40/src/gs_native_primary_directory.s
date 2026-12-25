.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_primary_directory.s
# Zero-libc x86-64 port of order page coordinates & run constants from src/native-primary-directory.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pd_pu_f
.pd_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pd_pu_o
    cmp $'0', %cl; jb .pd_pu_f; cmp $'9', %cl; ja .pd_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .pd_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .pd_pu_l
.pd_pu_o: mov $1, %edx; ret
.pd_pu_f: xor %eax, %eax; xor %edx, %edx; ret

write_u64:
    push %rbx
    mov %rdi, %rax
    lea buf+31(%rip), %rsi
    movb $0, (%rsi)
    mov $10, %ecx
    test %rax, %rax
    jnz .wu_l
    dec %rsi; movb $'0', (%rsi); jmp .wu_w
.wu_l:
    test %rax, %rax; jz .wu_w
    xor %edx, %edx; div %rcx; add $'0', %dl; dec %rsi; mov %dl, (%rsi); jmp .wu_l
.wu_w:
    lea buf+31(%rip), %rdx; sub %rsi, %rdx; mov $1, %edi; call gs_sys_write_all
    pop %rbx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_cfg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cfg
    mov %r15, %rdi; lea s_blk(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_blk
    mov %r15, %rdi; lea s_base(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_base
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_cfg:  mov $1, %edi; lea s_cfg_out(%rip), %rsi; call write_cstr; jmp exit_ok

# block-of <coord>=1.. <width>=1.. -> floor((coord-1)/width)
.cmd_blk:
    cmp $4, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    test %rax, %rax; jz exit_fail
    mov %rax, %rbx
    mov 24(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    test %rax, %rax; jz exit_fail
    mov %rax, %rcx
    lea -1(%rbx), %rax
    xor %edx, %edx
    div %rcx
    mov %rax, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok

# base-of <block> <width>=1.. -> block*width + 1
.cmd_base:
    cmp $4, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    mov %rax, %rbx
    mov 24(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    test %rax, %rax; jz exit_fail
    imul %rax, %rbx
    inc %rbx
    mov %rbx, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok

.section .bss
buf: .skip 64

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_cfg:      .asciz "config"
s_blk:      .asciz "block-of"
s_base:     .asciz "base-of"
s_nl:       .asciz "\n"
s_cfg_out:  .asciz "u32_max=4294967295 max_runs=16 repack_runs=8 order_words=769\n"
s_info_out: .asciz "gs_native_primary_directory cmds=info,config,block-of,base-of\n"
s_unknown:  .asciz "error: unknown command\n"
