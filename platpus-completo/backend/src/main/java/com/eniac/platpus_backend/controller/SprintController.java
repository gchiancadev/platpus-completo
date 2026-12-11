
package com.eniac.platpus_backend.controller;

import com.eniac.platpus_backend.dto.*;
import com.eniac.platpus_backend.services.SprintService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/sprint")
public class SprintController {

    private final SprintService sprintService;

    public SprintController(SprintService sprintService) {
        this.sprintService = sprintService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SprintResponse cadastrar(
            @Valid @RequestBody SprintRequest request) {

        return sprintService.cadastrar(request);
    }

    @GetMapping("/{id}")
    public SprintResponse buscarPorId(@PathVariable UUID id) {
        return sprintService.buscarPorId(id);
    }

    @GetMapping
    public List<SprintResponse> listarTodos() {
        return sprintService.listarTodos();
    }

    @GetMapping("/projeto/{projetoId}")
    public List<SprintResponse> listarPorProjeto(@PathVariable UUID projetoId) {
        return sprintService.listarPorProjeto(projetoId);
    }

    @PutMapping("/{id}")
    public SprintResponse atualizar(
            @PathVariable UUID id,
            @Valid @RequestBody SprintRequest request) {

        return sprintService.atualizar(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable UUID id) {
        sprintService.excluir(id);
    }
}
