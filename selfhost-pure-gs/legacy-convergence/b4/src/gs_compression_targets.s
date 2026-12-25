.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_compression_targets <modules|domains|targets|deps <source>>\n"
s_cmd_mods:  .asciz "modules"
s_cmd_doms:  .asciz "domains"
s_cmd_targs: .asciz "targets"
s_cmd_deps:  .asciz "deps"
s_err_unk:   .asciz "ERROR: Unknown compression source module\n"
s_nl:        .asciz "\n"

m_comp: .asciz "stdlib/compression.gs"
m_png:  .asciz "stdlib/png.gs"

s_mods:  .asciz "stdlib/compression.gs\nstdlib/png.gs\n"
s_doms:  .asciz "compression.n:0:4294967295\ncompression.operation:0:2\ncompression.format:0:2\npng.width:1:1073741823\npng.height:1:1073741823\n"
s_targs: .asciz "native-compression-linux:stdlib/compression.gs:compression_transform:0:1:2:1\nnative-png-linux:stdlib/png.gs:png_encode:0:1:2:1\n"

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

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + s_cmd_mods]
    call eq_cstr
    test eax, eax
    jz .chk_doms
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + s_mods]
    call print_fd
    jmp .done

.chk_doms:
    mov rdi, r14
    lea rsi, [rip + s_cmd_doms]
    call eq_cstr
    test eax, eax
    jz .chk_targs
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + s_doms]
    call print_fd
    jmp .done

.chk_targs:
    mov rdi, r14
    lea rsi, [rip + s_cmd_targs]
    call eq_cstr
    test eax, eax
    jz .chk_deps
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + s_targs]
    call print_fd
    jmp .done

.chk_deps:
    mov rdi, r14
    lea rsi, [rip + s_cmd_deps]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]
    mov rdi, r15
    lea rsi, [rip + m_comp]
    call eq_cstr
    test eax, eax
    jnz .done
    mov rdi, r15
    lea rsi, [rip + m_png]
    call eq_cstr
    test eax, eax
    jz .bad_unk
    mov edi, 1
    lea rsi, [rip + m_comp]
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd

.done:
    xor edi, edi
    call gs_sys_exit_group

.bad_unk:
    mov edi, 2
    lea rsi, [rip + s_err_unk]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
