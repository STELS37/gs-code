.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_memory_fragments.s
# Zero-libc x86-64 port of schemas & validators from src/native-memory-fragments.mjs

write_cstr:
    push %rbx
    push %r12
    mov %edi, %ebx
    mov %rsi, %r12
    mov %r12, %rdi
    call gs_cstr_len
    mov %ebx, %edi
    mov %r12, %rsi
    mov %rax, %rdx
    call gs_sys_write_all
    pop %r12
    pop %rbx
    ret

is_sha256_hex:
    xor %ecx, %ecx
.mf_h_loop:
    movzbl (%rdi,%rcx,1), %eax
    test %al, %al
    jz .mf_h_end
    cmp $64, %rcx
    jae .mf_h_no
    cmp $'0', %al
    jb .mf_h_no
    cmp $'9', %al
    jbe .mf_h_ok
    cmp $'a', %al
    jb .mf_h_no
    cmp $'f', %al
    ja .mf_h_no
.mf_h_ok:
    inc %rcx
    jmp .mf_h_loop
.mf_h_end:
    cmp $64, %rcx
    jne .mf_h_no
    mov $1, %eax
    ret
.mf_h_no:
    xor %eax, %eax
    ret

exit_ok:
    xor %edi, %edi
    mov $60, %eax
    syscall

exit_fail:
    mov $1, %edi
    mov $60, %eax
    syscall

print_true:
    mov $1, %edi; lea s_true(%rip), %rsi; call write_cstr; jmp exit_ok

print_false:
    mov $1, %edi; lea s_false(%rip), %rsi; call write_cstr; jmp exit_ok

_start:
    mov (%rsp), %r13
    lea 8(%rsp), %r14
    cmp $2, %r13
    jl .cmd_info
    mov 8(%r14), %r15

    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_schema(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_schema
    mov %r15, %rdi; lea s_field(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_field
    mov %r15, %rdi; lea s_hv(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_hv
    mov %r15, %rdi; lea s_dcb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_dcb

    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info:
    mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_schema:
    mov $1, %edi; lea s_schema_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_dcb:
    mov $1, %edi; lea s_dcb_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_field:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_task(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .f_goals
    mov %r12, %rdi; lea s_handoff(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .f_ops
    jmp exit_fail
.f_goals:
    mov $1, %edi; lea s_goals(%rip), %rsi; call write_cstr; jmp exit_ok
.f_ops:
    mov $1, %edi; lea s_ops(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_hv:
    cmp $3, %r13; jne print_false
    mov 16(%r14), %rdi
    call is_sha256_hex
    test %eax, %eax
    jnz print_true
    jmp print_false

.section .rodata
s_info:       .asciz "info"
s_help:       .asciz "--help"
s_schema:     .asciz "schema"
s_field:      .asciz "field-for"
s_hv:         .asciz "hash-valid"
s_dcb:        .asciz "default-cache-bytes"
s_task:       .asciz "task"
s_handoff:    .asciz "handoff"
s_goals:      .asciz "goals\n"
s_ops:        .asciz "operations\n"
s_true:       .asciz "true\n"
s_false:      .asciz "false\n"
s_schema_out: .asciz "gs-code/native-memory-fragments-v1\n"
s_dcb_out:    .asciz "2097152\n"
s_info_out:   .asciz "gs_native_memory_fragments cmds=info,schema,field-for,hash-valid,default-cache-bytes\n"
s_unknown:    .asciz "error: unknown command\n"
