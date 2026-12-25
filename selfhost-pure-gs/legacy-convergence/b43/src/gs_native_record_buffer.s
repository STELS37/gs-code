.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_record_buffer.s
# Zero-libc x86-64 port of fieldKinds & SAFE limit from src/native-record-buffer.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_safe(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_safe
    mov %r15, %rdi; lea s_fb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_fb
    mov %r15, %rdi; lea s_ck(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ck
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_safe: mov $1, %edi; lea s_safe_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_fb:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_u8(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b1
    mov %r12, %rdi; lea s_u16(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b2
    mov %r12, %rdi; lea s_u32(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b4
    mov %r12, %rdi; lea s_s32(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b4
    mov %r12, %rdi; lea s_e64(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b8
    mov %r12, %rdi; lea s_s64(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b8
    mov $2, %edi; lea s_badkind(%rip), %rsi; call write_cstr; jmp exit_fail
.b1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok
.b2: mov $1, %edi; lea s_2(%rip), %rsi; call write_cstr; jmp exit_ok
.b4: mov $1, %edi; lea s_4(%rip), %rsi; call write_cstr; jmp exit_ok
.b8: mov $1, %edi; lea s_8(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_ck:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_u8(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b1
    mov %r12, %rdi; lea s_u16(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b1
    mov %r12, %rdi; lea s_u32(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b1
    mov %r12, %rdi; lea s_s32(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b1
    mov %r12, %rdi; lea s_e64(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b1
    mov %r12, %rdi; lea s_s64(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .b1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_safe:     .asciz "safe-max"
s_fb:       .asciz "field-bytes"
s_ck:       .asciz "check-kind"
s_u8:       .asciz "u8"
s_u16:      .asciz "u16"
s_u32:      .asciz "u32"
s_s32:      .asciz "s32"
s_e64:      .asciz "exact64"
s_s64:      .asciz "safe64"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_2:        .asciz "2\n"
s_4:        .asciz "4\n"
s_8:        .asciz "8\n"
s_safe_out: .asciz "9007199254740991\n"
s_info_out: .asciz "gs_native_record_buffer cmds=info,field-bytes,check-kind,safe-max\n"
s_unknown:  .asciz "error: unknown command\n"
s_badkind:  .asciz "error: unknown field kind\n"
