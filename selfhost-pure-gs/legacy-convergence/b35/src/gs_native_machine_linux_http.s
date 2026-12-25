.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_machine_linux_http.s
# Zero-libc x86-64 port of core validators & layout math from src/native-machine-linux-http.mjs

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

# Write unsigned 64-bit integer in %rdi to fd 1 (no newline)
write_u64:
    push %rbx
    sub $32, %rsp
    mov %rdi, %rax
    lea 31(%rsp), %rbx
    movb $0, (%rbx)
    mov $10, %rcx
    test %rax, %rax
    jnz .wu_loop
    dec %rbx
    movb $'0', (%rbx)
    jmp .wu_emit
.wu_loop:
    test %rax, %rax
    jz .wu_emit
    xor %edx, %edx
    div %rcx
    add $'0', %dl
    dec %rbx
    mov %dl, (%rbx)
    jmp .wu_loop
.wu_emit:
    mov $1, %edi
    mov %rbx, %rsi
    lea 31(%rsp), %rdx
    sub %rbx, %rdx
    call gs_sys_write_all
    add $32, %rsp
    pop %rbx
    ret

parse_u64:
    xor %rax, %rax
    xor %rdx, %rdx
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .h_pu_fail
.h_pu_loop:
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .h_pu_ok
    cmp $'0', %cl
    jb .h_pu_fail
    cmp $'9', %cl
    ja .h_pu_fail
    sub $'0', %cl
    mov %rax, %r8
    movabs $100000000000000000, %r9
    cmp %r9, %r8
    ja .h_pu_fail
    imul $10, %rax, %rax
    movzbl %cl, %ecx
    add %rcx, %rax
    inc %rdi
    jmp .h_pu_loop
.h_pu_ok:
    mov $1, %edx
    ret
.h_pu_fail:
    xor %eax, %eax
    xor %edx, %edx
    ret

# Strict IPv4 octet parser matching /^(0|[1-9][0-9]{0,2})$/ and 0..255
# Input: %rdi = pointer to current char
# Output: %rax = octet value, %rdi = advanced past octet, %edx = 1 ok / 0 fail
parse_octet:
    movzbl (%rdi), %ecx
    cmp $'0', %cl
    jb .po_fail
    cmp $'9', %cl
    ja .po_fail
    cmp $'0', %cl
    jne .po_nonzero
    # Single '0' only: next must be '.' or NUL
    inc %rdi
    movzbl (%rdi), %ecx
    cmp $'.', %cl
    je .po_zero_ok
    test %cl, %cl
    je .po_zero_ok
    jmp .po_fail
.po_zero_ok:
    xor %eax, %eax
    mov $1, %edx
    ret
.po_nonzero:
    xor %eax, %eax
    xor %r8d, %r8d
.po_loop:
    movzbl (%rdi), %ecx
    cmp $'0', %cl
    jb .po_done
    cmp $'9', %cl
    ja .po_done
    inc %r8d
    cmp $3, %r8d
    ja .po_fail
    sub $'0', %cl
    imul $10, %eax, %eax
    movzbl %cl, %ecx
    add %ecx, %eax
    inc %rdi
    jmp .po_loop
.po_done:
    cmp $255, %eax
    ja .po_fail
    mov $1, %edx
    ret
.po_fail:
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
    lea s_parse_ipv4(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_parse_ipv4

    mov %r15, %rdi
    lea s_transport_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_transport_valid

    mov %r15, %rdi
    lea s_port_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_port_valid

    mov %r15, %rdi
    lea s_backlog_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_backlog_valid

    mov %r15, %rdi
    lea s_req_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_req_valid

    mov %r15, %rdi
    lea s_body_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_body_valid

    mov %r15, %rdi
    lea s_resp_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_resp_valid

    mov %r15, %rdi
    lea s_timeout_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_timeout_valid

    mov %r15, %rdi
    lea s_drain_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_drain_valid

    mov %r15, %rdi
    lea s_layout(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_layout

    mov $2, %edi
    lea s_unknown(%rip), %rsi
    call write_cstr
    jmp exit_fail

.cmd_info:
    mov $1, %edi
    lea s_info_out(%rip), %rsi
    call write_cstr
    jmp exit_ok

.cmd_parse_ipv4:
    cmp $3, %r13
    jne exit_fail
    mov 16(%r14), %rdi
    call parse_octet
    test %edx, %edx
    jz exit_fail
    mov %eax, %r9d
    cmpb $'.', (%rdi)
    jne exit_fail
    inc %rdi

    call parse_octet
    test %edx, %edx
    jz exit_fail
    shl $8, %eax
    or %eax, %r9d
    cmpb $'.', (%rdi)
    jne exit_fail
    inc %rdi

    call parse_octet
    test %edx, %edx
    jz exit_fail
    shl $16, %eax
    or %eax, %r9d
    cmpb $'.', (%rdi)
    jne exit_fail
    inc %rdi

    call parse_octet
    test %edx, %edx
    jz exit_fail
    shl $24, %eax
    or %eax, %r9d
    cmpb $0, (%rdi)
    jne exit_fail

    mov %r9d, %edi
    call write_u64
    mov $1, %edi
    lea s_nl(%rip), %rsi
    call write_cstr
    jmp exit_ok

.cmd_transport_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %r12
    mov %r12, %rdi
    lea s_socket(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    mov %r12, %rdi
    lea s_stdio(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    mov %r12, %rdi
    lea s_listen(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    jmp print_false

.cmd_port_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $1, %rax
    jb print_false
    cmp $65535, %rax
    ja print_false
    jmp print_true

.cmd_backlog_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $1, %rax
    jb print_false
    cmp $4096, %rax
    ja print_false
    jmp print_true

.cmd_req_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $4, %rax
    jb print_false
    mov $0x7fffffff, %rcx
    cmp %rcx, %rax
    ja print_false
    jmp print_true

.cmd_body_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    mov $0x7fffffff, %rcx
    cmp %rcx, %rax
    ja print_false
    jmp print_true

.cmd_resp_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $256, %rax
    jb print_false
    mov $0x7fffffff, %rcx
    cmp %rcx, %rax
    ja print_false
    jmp print_true

.cmd_timeout_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    mov $0x7fffffff, %rcx
    cmp %rcx, %rax
    ja print_false
    jmp print_true

.cmd_drain_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $1, %rax
    jb print_false
    mov $0x7fffffff, %rcx
    cmp %rcx, %rax
    ja print_false
    jmp print_true

.cmd_layout:
    cmp $4, %r13
    jne exit_fail
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz exit_fail
    cmp $4, %rax
    jb exit_fail
    mov $0x7fffffff, %rcx
    cmp %rcx, %rax
    ja exit_fail
    # align4(reqBytes) -> r12
    add $3, %rax
    and $-4, %rax
    mov %rax, %r12

    mov 24(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz exit_fail
    cmp $256, %rax
    jb exit_fail
    mov $0x7fffffff, %rcx
    cmp %rcx, %rax
    ja exit_fail
    # output = align4(respBytes) -> rbx
    add $3, %rax
    and $-4, %rax
    mov %rax, %rbx

    # state = 128 + 5 * align4(reqBytes) -> r10
    imul $5, %r12, %r10
    add $128, %r10
    # total = output + state + wire (wire = r12) -> r11
    mov %rbx, %r15
    add %r10, %r15
    add %r12, %r15
    movabs $0xffffffff, %rcx
    cmp %rcx, %r15
    ja exit_fail

    mov %rbx, %rdi
    call write_u64
    mov $1, %edi
    lea s_sp(%rip), %rsi
    call write_cstr
    mov %r10, %rdi
    call write_u64
    mov $1, %edi
    lea s_sp(%rip), %rsi
    call write_cstr
    mov %r12, %rdi
    call write_u64
    mov $1, %edi
    lea s_sp(%rip), %rsi
    call write_cstr
    mov %r15, %rdi
    call write_u64
    mov $1, %edi
    lea s_nl(%rip), %rsi
    call write_cstr
    jmp exit_ok

.section .rodata
s_info:             .asciz "info"
s_help:             .asciz "--help"
s_parse_ipv4:       .asciz "parse-ipv4-le"
s_transport_valid:  .asciz "transport-valid"
s_port_valid:       .asciz "port-valid"
s_backlog_valid:    .asciz "backlog-valid"
s_req_valid:        .asciz "req-bytes-valid"
s_body_valid:       .asciz "body-bytes-valid"
s_resp_valid:       .asciz "resp-bytes-valid"
s_timeout_valid:    .asciz "timeout-valid"
s_drain_valid:      .asciz "drain-timeout-valid"
s_layout:           .asciz "layout"
s_socket:           .asciz "socket"
s_stdio:            .asciz "stdio"
s_listen:           .asciz "listen"
s_true:             .asciz "true\n"
s_false:            .asciz "false\n"
s_sp:               .asciz " "
s_nl:               .asciz "\n"
s_info_out:         .asciz "gs_native_machine_linux_http schema=gs-code/native-linux-http-v1 cmds=info,parse-ipv4-le,transport-valid,port-valid,backlog-valid,req-bytes-valid,body-bytes-valid,resp-bytes-valid,timeout-valid,drain-timeout-valid,layout\n"
s_unknown:          .asciz "error: unknown command\n"
