.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_memory_expressions.s
# Zero-libc x86-64 port of schemas & validators from src/native-memory-expressions.mjs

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

parse_u64:
    xor %rax, %rax
    xor %rdx, %rdx
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .me_pu_fail
.me_pu_loop:
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .me_pu_ok
    cmp $'0', %cl
    jb .me_pu_fail
    cmp $'9', %cl
    ja .me_pu_fail
    sub $'0', %cl
    mov %rax, %r8
    movabs $100000000000000000, %r9
    cmp %r9, %r8
    ja .me_pu_fail
    imul $10, %rax, %rax
    movzbl %cl, %ecx
    add %rcx, %rax
    inc %rdi
    jmp .me_pu_loop
.me_pu_ok:
    mov $1, %edx
    ret
.me_pu_fail:
    xor %eax, %eax
    xor %edx, %edx
    ret

# Check /^[a-f0-9]{64}$/ in %rdi -> %eax = 1/0
is_sha256_hex:
    xor %ecx, %ecx
.me_h_loop:
    movzbl (%rdi,%rcx,1), %eax
    test %al, %al
    jz .me_h_end
    cmp $64, %rcx
    jae .me_h_no
    cmp $'0', %al
    jb .me_h_no
    cmp $'9', %al
    jbe .me_h_ok
    cmp $'a', %al
    jb .me_h_no
    cmp $'f', %al
    ja .me_h_no
.me_h_ok:
    inc %rcx
    jmp .me_h_loop
.me_h_end:
    cmp $64, %rcx
    jne .me_h_no
    mov $1, %eax
    ret
.me_h_no:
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
    mov $1, %edi
    lea s_true(%rip), %rsi
    call write_cstr
    jmp exit_ok

print_false:
    mov $1, %edi
    lea s_false(%rip), %rsi
    call write_cstr
    jmp exit_ok

_start:
    mov (%rsp), %r13
    lea 8(%rsp), %r14
    cmp $2, %r13
    jl .cmd_info
    mov 8(%r14), %r15

    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_s1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_s1
    mov %r15, %rdi; lea s_s2(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_s2
    mov %r15, %rdi; lea s_gs(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_gs
    mov %r15, %rdi; lea s_tag(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_tag
    mov %r15, %rdi; lea s_hv(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_hv
    mov %r15, %rdi; lea s_rv(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_rv

    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info:
    mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_s1:
    mov $1, %edi; lea s_s1_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_s2:
    mov $1, %edi; lea s_s2_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_gs:
    mov $1, %edi; lea s_gs_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_tag:
    cmp $3, %r13; jne print_false
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_tt(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz print_true
    mov %r12, %rdi; lea s_tg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz print_true
    mov %r12, %rdi; lea s_tet(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz print_true
    mov %r12, %rdi; lea s_teg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz print_true
    mov %r12, %rdi; lea s_tdg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz print_true
    jmp print_false

.cmd_hv:
    cmp $3, %r13; jne print_false
    mov 16(%r14), %rdi
    call is_sha256_hex
    test %eax, %eax
    jnz print_true
    jmp print_false

.cmd_rv:
    cmp $4, %r13; jne print_false
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz print_false
    mov %rax, %r12
    mov 24(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz print_false
    cmp %rax, %r12
    jb print_true
    jmp print_false

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_s1:       .asciz "schema1"
s_s2:       .asciz "schema2"
s_gs:       .asciz "graph-schema"
s_tag:      .asciz "packed-tag"
s_hv:       .asciz "hash-valid"
s_rv:       .asciz "ref-valid"
s_tt:       .asciz "t"
s_tg:       .asciz "g"
s_tet:      .asciz "et"
s_teg:      .asciz "eg"
s_tdg:      .asciz "dg"
s_true:     .asciz "true\n"
s_false:    .asciz "false\n"
s_s1_out:   .asciz "gs-code/native-memory-expressions-v1\n"
s_s2_out:   .asciz "gs-code/native-memory-expressions-v2\n"
s_gs_out:   .asciz "gs-code/native-expression-dag-v1\n"
s_info_out: .asciz "gs_native_memory_expressions cmds=info,schema1,schema2,graph-schema,packed-tag,hash-valid,ref-valid\n"
s_unknown:  .asciz "error: unknown command\n"
