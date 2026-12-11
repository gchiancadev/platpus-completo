
package com.eniac.platpus_backend.controller;

import com.eniac.platpus_backend.dto.GrupoRequest;
import com.eniac.platpus_backend.dto.GrupoResponse;
import com.eniac.platpus_backend.services.GrupoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/grupos")
public class GrupoController {

    private final GrupoService grupoService;

    public GrupoController(GrupoService grupoService) {
        this.grupoService = grupoService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public GrupoResponse cadastrar(
            @Valid @RequestBody GrupoRequest request) {

        return grupoService.cadastrar(request);
    }

    @GetMapping("/{id}")
    public GrupoResponse buscarPorId(@PathVariable UUID id) {
        return grupoService.buscarPorId(id);
    }

    @GetMapping
    public List<GrupoResponse> listarTodos() {
        return grupoService.listarTodos();
    }

    @PutMapping("/{id}")
    public GrupoResponse atualizar(
            @PathVariable UUID id,
            @Valid @RequestBody GrupoRequest request) {

        return grupoService.atualizarGrupo(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable UUID id) {
        grupoService.deleteGrupo(id);
    }
}
