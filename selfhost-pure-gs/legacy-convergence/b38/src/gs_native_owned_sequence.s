.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_owned_sequence.s
# Zero-libc x86-64 port of format & scalar domain bounds from src/native-owned-sequence.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .os_pu_f
.os_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .os_pu_o
    cmp $'0', %cl; jb .os_pu_f; cmp $'9', %cl; ja .os_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .os_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .os_pu_l
.os_pu_o: mov $1, %edx; ret
.os_pu_f: xor %eax, %eax; xor %edx, %edx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_fb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_fb
    mov %r15, %rdi; lea s_sb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_sb
    mov %r15, %rdi; lea s_um(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_um
    mov %r15, %rdi; lea s_s32b(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_s32b
    mov %r15, %rdi; lea s_udm(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_udm
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_sb:   mov $1, %edi; lea s_sb_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_um:   mov $1, %edi; lea s_um_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_s32b: mov $1, %edi; lea s_s32b_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_fb:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_s32(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .p4
    mov %r12, %rdi; lea s_u32(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .p4
    mov %r12, %rdi; lea s_s64(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .p8
    jmp exit_fail
.p4: mov $1, %edi; lea s_4(%rip), %rsi; call write_cstr; jmp exit_ok
.p8: mov $1, %edi; lea s_8(%rip), %rsi; call write_cstr; jmp exit_ok

# u-domain-max <val>
.cmd_udm:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $255, %rax; jbe .d255
    cmp $65535, %rax; jbe .d65535
    mov $2147483647, %rcx; cmp %rcx, %rax; jbe .ds32
    mov $4294967295, %rcx; cmp %rcx, %rax; jbe .du32
    movabs $9007199254740991, %rcx; cmp %rcx, %rax; jbe .dsafe
    jmp exit_fail
.d255:   mov $1, %edi; lea s_255(%rip), %rsi; call write_cstr; jmp exit_ok
.d65535: mov $1, %edi; lea s_65535(%rip), %rsi; call write_cstr; jmp exit_ok
.ds32:   mov $1, %edi; lea s_s32m(%rip), %rsi; call write_cstr; jmp exit_ok
.du32:   mov $1, %edi; lea s_um_out(%rip), %rsi; call write_cstr; jmp exit_ok
.dsafe:  mov $1, %edi; lea s_safe(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_fb:       .asciz "format-bytes"
s_sb:       .asciz "safe-bounds"
s_um:       .asciz "u32-max"
s_s32b:     .asciz "s32-bounds"
s_udm:      .asciz "u-domain-max"
s_s32:      .asciz "s32"
s_u32:      .asciz "u32"
s_s64:      .asciz "safe64"
s_4:        .asciz "4\n"
s_8:        .asciz "8\n"
s_255:      .asciz "255\n"
s_65535:    .asciz "65535\n"
s_s32m:     .asciz "2147483647\n"
s_um_out:   .asciz "4294967295\n"
s_safe:     .asciz "9007199254740991\n"
s_sb_out:   .asciz "-9007199254740991 9007199254740991\n"
s_s32b_out: .asciz "-2147483648 2147483647\n"
s_info_out: .asciz "gs_native_owned_sequence cmds=info,format-bytes,safe-bounds,u32-max,s32-bounds,u-domain-max\n"
s_unknown:  .asciz "error: unknown command\n"
