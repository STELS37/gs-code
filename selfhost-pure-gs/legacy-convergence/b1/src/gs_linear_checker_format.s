.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_linear_checker_format <limits|encode <workspaceCells> [i32 ...]>\n"
s_cmd_lim:   .asciz "limits"
s_cmd_enc:   .asciz "encode"
s_lim_json:  .asciz "{\"coefficient\":2147483647,\"width\":1024,\"rows\":65536,\"rowCells\":262144,\"maxWork\":2000000,\"defaultWork\":200000,\"memoryPages\":128}\n"
s_err_ws:    .asciz "ERROR: Expected nonnegative workspace length\n"
s_err_i32:   .asciz "ERROR: Expected signed 32-bit integer cell\n"

.section .bss
.align 16
hdr_buf: .skip 16
i32_buf: .skip 4

.section .text

print_fd:
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

eq_cstr:
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

parse_u64:
    # rdi = cstr -> rax = value, edx = 1 if ok else 0
    xor rax, rax
    xor r8d, r8d            # digit count
.pu_l:
    movzx ecx, byte ptr [rdi]
    test cl, cl
    jz .pu_done
    sub ecx, '0'
    cmp ecx, 9
    ja .pu_bad
    # overflow guard: rax <= (2^53-1)/10 for safe integer (max 9007199254740991)
    mov r9, rax
    imul r9, r9, 10
    jo .pu_bad
    movzx ecx, byte ptr [rdi]
    sub ecx, '0'
    add r9, rcx
    jc .pu_bad
    mov r11, 9007199254740991
    cmp r9, r11
    ja .pu_bad
    mov rax, r9
    inc rdi
    inc r8d
    jmp .pu_l
.pu_done:
    test r8d, r8d
    jz .pu_bad
    mov edx, 1
    ret
.pu_bad:
    xor edx, edx
    ret

parse_i32:
    # rdi = cstr -> eax = i32 value, edx = 1 if ok else 0
    xor r10d, r10d          # neg flag
    movzx ecx, byte ptr [rdi]
    cmp cl, '-'
    jne .pi_pos
    mov r10d, 1
    inc rdi
.pi_pos:
    xor rax, rax
    xor r8d, r8d
.pi_l:
    movzx ecx, byte ptr [rdi]
    test cl, cl
    jz .pi_done
    sub ecx, '0'
    cmp ecx, 9
    ja .pi_bad
    imul rax, rax, 10
    movzx ecx, byte ptr [rdi]
    sub ecx, '0'
    add rax, rcx
    mov r11, 2147483648
    cmp rax, r11
    ja .pi_bad
    inc rdi
    inc r8d
    jmp .pi_l
.pi_done:
    test r8d, r8d
    jz .pi_bad
    test r10d, r10d
    jnz .pi_neg
    cmp rax, 2147483647
    ja .pi_bad
    mov edx, 1
    ret
.pi_neg:
    neg rax
    mov edx, 1
    ret
.pi_bad:
    xor edx, edx
    ret

_start:
    mov r12, [rsp]          # argc
    lea r13, [rsp + 8]      # argv
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]      # cmd
    mov rdi, r14
    lea rsi, [rip + s_cmd_lim]
    call eq_cstr
    test eax, eax
    jz .chk_enc
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + s_lim_json]
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.chk_enc:
    mov rdi, r14
    lea rsi, [rip + s_cmd_enc]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jl .usage

    # Parse workspaceCells
    mov rdi, [r13 + 16]
    call parse_u64
    test edx, edx
    jz .bad_ws
    mov qword ptr [rip + hdr_buf], rax

    # count = argc - 3
    mov r14, r12
    sub r14, 3
    mov qword ptr [rip + hdr_buf + 8], r14

    # Validate all i32 args BEFORE writing header (fail-closed)
    xor rbx, rbx
.val_loop:
    cmp rbx, r14
    je .val_done
    mov rdi, [r13 + 24 + rbx * 8]
    call parse_i32
    test edx, edx
    jz .bad_i32
    inc rbx
    jmp .val_loop

.val_done:
    # Write 16-byte LE header
    mov edi, 1
    lea rsi, [rip + hdr_buf]
    mov edx, 16
    call gs_sys_write_all

    # Write each int32 LE cell
    xor rbx, rbx
.wr_loop:
    cmp rbx, r14
    je .done
    mov rdi, [r13 + 24 + rbx * 8]
    call parse_i32
    mov dword ptr [rip + i32_buf], eax
    mov edi, 1
    lea rsi, [rip + i32_buf]
    mov edx, 4
    call gs_sys_write_all
    inc rbx
    jmp .wr_loop

.done:
    xor edi, edi
    call gs_sys_exit_group

.bad_ws:
    mov edi, 2
    lea rsi, [rip + s_err_ws]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.bad_i32:
    mov edi, 2
    lea rsi, [rip + s_err_i32]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
