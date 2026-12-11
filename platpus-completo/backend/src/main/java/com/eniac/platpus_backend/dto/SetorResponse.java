package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.Setor;

import java.util.UUID;

public record SetorResponse(
        UUID id,
        String nome,
        String sigla,
        String descricao,
        Boolean ativo
) {
    public static SetorResponse fromEntity(Setor setor) {
        return new SetorResponse(
                setor.getId(),
                setor.getNome(),
                setor.getSigla(),
                setor.getDescricao(),
                setor.getAtivo()
        );
    }
}
