.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_machine_linux_container.s
# Zero-libc x86-64 port of core validators & constants from src/native-machine-linux-container.mjs

# Helper: write NUL-terminated string in %rsi to fd %edi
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

# Helper: parse unsigned decimal integer from NUL-terminated string in %rdi
# Returns rax = value, rdx = 1 if valid unsigned int else 0
parse_u64:
    xor %rax, %rax
    xor %rdx, %rdx
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .pu_fail
.pu_loop:
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .pu_ok
    cmp $'0', %cl
    jb .pu_fail
    cmp $'9', %cl
    ja .pu_fail
    sub $'0', %cl
    # overflow guard for > 10^18
    mov %rax, %r8
    movabs $100000000000000000, %r9
    cmp %r9, %r8
    ja .pu_fail
    imul $10, %rax, %rax
    movzbl %cl, %ecx
    add %rcx, %rax
    inc %rdi
    jmp .pu_loop
.pu_ok:
    mov $1, %edx
    ret
.pu_fail:
    xor %eax, %eax
    xor %edx, %edx
    ret

# Helper: compare argv string %rdi against literal %rsi
str_eq:
    jmp gs_cstr_eq

_start:
    # Stack at _start: (%rsp)=argc, 8(%rsp)=argv[0], 16(%rsp)=argv[1], ...
    mov (%rsp), %r13            # argc
    lea 8(%rsp), %r14           # argv

    cmp $2, %r13
    jl .cmd_info

    mov 8(%r14), %r15           # argv[1]

    mov %r15, %rdi
    lea s_info(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_help(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_width_valid(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_width_valid

    mov %r15, %rdi
    lea s_pairs_valid(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_pairs_valid

    mov %r15, %rdi
    lea s_filter_valid(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_filter_valid

    mov %r15, %rdi
    lea s_bool_select(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_bool_select

    mov %r15, %rdi
    lea s_errors(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .cmd_errors

    # Unknown command
    mov $2, %edi
    lea err_unknown_cmd(%rip), %rsi
    call write_cstr
    mov $2, %edi
    call gs_sys_exit_group

.cmd_info:
    mov $1, %edi
    lea out_info(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_errors:
    mov $1, %edi
    lea out_errors(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_width_valid:
    cmp $3, %r13
    jl .err_missing_arg
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz .wv_false
    cmp $1, %rax
    je .wv_true
    cmp $2, %rax
    je .wv_true
    cmp $4, %rax
    je .wv_true
    cmp $8, %rax
    je .wv_true
.wv_false:
    mov $2, %edi
    lea err_field_width(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group
.wv_true:
    mov $1, %edi
    lea out_true(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.cmd_pairs_valid:
    cmp $3, %r13
    jl .err_missing_arg
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz .pv_false
    test $1, %rax
    jnz .pv_false
    mov $1, %edi
    lea out_true(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group
.pv_false:
    mov $2, %edi
    lea err_malformed_pairs(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group

.cmd_filter_valid:
    cmp $3, %r13
    jl .err_missing_arg
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz .fv_false
    test %rax, %rax
    jz .fv_false
    test $3, %rax
    jnz .fv_false
    shr $2, %rax
    cmp $255, %rax
    ja .fv_false
    mov $1, %edi
    lea out_true(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group
.fv_false:
    mov $2, %edi
    lea err_filter_extent(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group

.cmd_bool_select:
    cmp $3, %r13
    jl .err_missing_arg
    mov 16(%r14), %rdi
    lea s_true(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .bs_ok
    mov 16(%r14), %rdi
    lea s_false(%rip), %rsi
    call str_eq
    test %rax, %rax
    jnz .bs_ok
    mov $2, %edi
    lea err_bool_select(%rip), %rsi
    call write_cstr
    mov $1, %edi
    call gs_sys_exit_group
.bs_ok:
    mov $1, %edi
    lea out_true(%rip), %rsi
    call write_cstr
    xor %edi, %edi
    call gs_sys_exit_group

.err_missing_arg:
    mov $2, %edi
    lea err_missing(%rip), %rsi
    call write_cstr
    mov $2, %edi
    call gs_sys_exit_group

.section .rodata
s_info:         .asciz "info"
s_help:         .asciz "--help"
s_width_valid:  .asciz "width-valid"
s_pairs_valid:  .asciz "pairs-valid"
s_filter_valid: .asciz "filter-words-valid"
s_bool_select:  .asciz "bool-select"
s_errors:       .asciz "errors"
s_true:         .asciz "true"
s_false:        .asciz "false"

out_true:       .asciz "true\n"
out_info:       .asciz "{\"module\":\"native-machine-linux-container\",\"widths\":[1,2,4,8],\"filterMaxEntries\":255,\"filterEntryWords\":4}\n"
out_errors:     .asciz "Malformed GS ELF field pairs\nGS ELF field outside its storage width\nExpected a boolean Linux isolation selection\nInvalid GS effect filter extent\nUnstable GS ELF layout\n"

err_malformed_pairs: .asciz "Malformed GS ELF field pairs\n"
err_field_width:     .asciz "GS ELF field outside its storage width\n"
err_bool_select:     .asciz "Expected a boolean Linux isolation selection\n"
err_filter_extent:   .asciz "Invalid GS effect filter extent\n"
err_missing:         .asciz "missing argument\n"
err_unknown_cmd:     .asciz "unknown command\n"
