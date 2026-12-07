
package com.eniac.platpus_backend.controller;

import com.eniac.platpus_backend.dto.UsuariosRequest;
import com.eniac.platpus_backend.dto.UsuariosResponse;
import com.eniac.platpus_backend.services.UsuarioService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/usuarios")
public class UsuariosController {

    private final UsuarioService usuariosService;

    public UsuariosController(UsuarioService usuariosService) {
        this.usuariosService = usuariosService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UsuariosResponse cadastrar(
            @Valid @RequestBody UsuariosRequest usuariosRequest) {

        return usuariosService.cadastrar(usuariosRequest);
    }

    @GetMapping("/{ra}")
    public UsuariosResponse buscarPorRa(@PathVariable String ra) {
        return usuariosService.buscarPorRA(ra);
    }

    @GetMapping
    public List<UsuariosResponse> listarTodos() {
        return usuariosService.listarTodos();
    }

    @PutMapping("/{ra}")
    public UsuariosResponse atualizarUsuarios(
            @PathVariable String ra,
            @Valid @RequestBody UsuariosRequest request) {

        return usuariosService.atualizarUsuarios(ra, request);
    }

    @DeleteMapping("/{ra}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletarUsuarios(@PathVariable String ra) {
        usuariosService.deleteUsuarios(ra);
    }
}
