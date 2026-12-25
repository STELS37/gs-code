.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_machine_linux_frontend_verify.s
# Zero-libc x86-64 port of core validators & constants from src/native-machine-linux-frontend-verify.mjs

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
    jz .fv_pu_fail
.fv_pu_loop:
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .fv_pu_ok
    cmp $'0', %cl
    jb .fv_pu_fail
    cmp $'9', %cl
    ja .fv_pu_fail
    sub $'0', %cl
    mov %rax, %r8
    movabs $100000000000000000, %r9
    cmp %r9, %r8
    ja .fv_pu_fail
    imul $10, %rax, %rax
    movzbl %cl, %ecx
    add %rcx, %rax
    inc %rdi
    jmp .fv_pu_loop
.fv_pu_ok:
    mov $1, %edx
    ret
.fv_pu_fail:
    xor %eax, %eax
    xor %edx, %edx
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

    mov %r15, %rdi
    lea s_info(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_help(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_schema(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_schema

    mov %r15, %rdi
    lea s_check_elf_magic(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_check_elf_magic

    mov %r15, %rdi
    lea s_check_isolate(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_check_isolate

    mov %r15, %rdi
    lea s_check_exit(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_check_exit

    mov $2, %edi
    lea s_unknown(%rip), %rsi
    call write_cstr
    jmp exit_fail

.cmd_info:
    mov $1, %edi
    lea s_info_out(%rip), %rsi
    call write_cstr
    jmp exit_ok

.cmd_schema:
    mov $1, %edi
    lea s_schema_out(%rip), %rsi
    call write_cstr
    jmp exit_ok

.cmd_check_elf_magic:
    cmp $6, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $127, %rax
    jne print_false
    mov 24(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $69, %rax
    jne print_false
    mov 32(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $76, %rax
    jne print_false
    mov 40(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $70, %rax
    jne print_false
    jmp print_true

.cmd_check_isolate:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %r12
    mov %r12, %rdi
    lea s_lit_true(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    mov %r12, %rdi
    lea s_lit_false(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    jmp print_false

.cmd_check_exit:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $6, %rax
    ja print_false
    cmp $1, %rax
    je print_false
    cmp $4, %rax
    je print_false
    jmp print_true

.section .rodata
s_info:             .asciz "info"
s_help:             .asciz "--help"
s_schema:           .asciz "schema"
s_check_elf_magic:  .asciz "check-elf-magic"
s_check_isolate:    .asciz "check-isolate"
s_check_exit:       .asciz "check-exit-code"
s_lit_true:         .asciz "true"
s_lit_false:        .asciz "false"
s_true:             .asciz "true\n"
s_false:            .asciz "false\n"
s_schema_out:       .asciz "gs-code/native-linux-frontend-verify-v1\n"
s_info_out:         .asciz "gs_native_machine_linux_frontend_verify schema=gs-code/native-linux-frontend-verify-v1 cmds=info,schema,check-elf-magic,check-isolate,check-exit-code\n"
s_unknown:          .asciz "error: unknown command\n"
