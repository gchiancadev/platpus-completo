package com.eniac.platpus_backend.controller;

import com.eniac.platpus_backend.domain.Setor;
import com.eniac.platpus_backend.repository.ISetor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/setores")
public class SetorController {

    private final ISetor setorRepository;

    public SetorController(ISetor setorRepository) {
        this.setorRepository = setorRepository;
    }

    @GetMapping
    public ResponseEntity<List<Setor>> listar() {
        return ResponseEntity.ok(setorRepository.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Setor> buscarPorId(@PathVariable UUID id) {
        return setorRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<Setor> criar(@RequestBody Setor dados) {
        Setor novo = new Setor();
        novo.setNome(dados.getNome());
        novo.setSigla(dados.getSigla());
        novo.setDescricao(dados.getDescricao());
        novo.setAtivo(dados.getAtivo() != null ? dados.getAtivo() : true);
        return ResponseEntity.ok(setorRepository.save(novo));
    }

    @PutMapping("/{id}")
    public ResponseEntity<Setor> atualizar(@PathVariable UUID id, @RequestBody Setor dados) {
        return setorRepository.findById(id)
                .map(existente -> {
                    if (dados.getNome() != null) existente.setNome(dados.getNome());
                    if (dados.getSigla() != null) existente.setSigla(dados.getSigla());
                    if (dados.getDescricao() != null) existente.setDescricao(dados.getDescricao());
                    if (dados.getAtivo() != null) existente.setAtivo(dados.getAtivo());
                    return ResponseEntity.ok(setorRepository.save(existente));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletar(@PathVariable UUID id) {
        if (!setorRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        setorRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}