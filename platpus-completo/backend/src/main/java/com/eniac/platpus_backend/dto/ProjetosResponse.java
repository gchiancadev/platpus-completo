package com.eniac.platpus_backend.dto;

import com.eniac.platpus_backend.domain.Projetos;
import com.eniac.platpus_backend.domain.Usuarios;
import com.eniac.platpus_backend.domain.enums.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record ProjetosResponse(
        UUID id,
        String id_desafio,
        String nome,
        SetorProjeto setorProjeto,
        UUID setorId,
        String setorNome,
        LocalDate dataInicio,
        LocalDateTime data_criacao,
        LocalDateTime prazo,
        UUID responsavelId,
        UUID mentorId,
        UUID liderPmoId,
        UUID grupoId,
        Set<UUID> supervisoresIds,
        String descricao,
        String pastaDrive,
        String arquivosJson,
        TipoDeProjeto tipoDeProjeto,
        StatusProjeto status
) {
    public static ProjetosResponse fromEntity(Projetos projeto) {
        Set<UUID> supervisoresIds = projeto.getSupervisores() == null
                ? Set.of()
                : projeto.getSupervisores().stream().map(Usuarios::getId).collect(Collectors.toSet());

        return new ProjetosResponse(
                projeto.getId(), projeto.getId_desafio(), projeto.getNome(),
                projeto.getSetorProjeto(),
                projeto.getSetor() != null ? projeto.getSetor().getId() : null,
                projeto.getSetor() != null ? projeto.getSetor().getNome() : null,
                projeto.getDataInicio(), projeto.getData_criacao(),
                projeto.getPrazo(), projeto.getResponsavel() != null ? projeto.getResponsavel().getId() : null,
                projeto.getMentor() != null ? projeto.getMentor().getId() : null,
                projeto.getLiderPmo() != null ? projeto.getLiderPmo().getId() : null,
                projeto.getGrupo() != null ? projeto.getGrupo().getId() : null,
                supervisoresIds, projeto.getDescricao(), projeto.getPastaDrive(), projeto.getArquivosJson(),
                projeto.getTipoDeProjeto(), projeto.getStatus()
        );
    }
}
