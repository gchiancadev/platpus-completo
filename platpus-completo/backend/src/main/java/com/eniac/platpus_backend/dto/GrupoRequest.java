
package com.eniac.platpus_backend.dto;

import jakarta.validation.constraints.*;

import java.util.Set;
import java.util.UUID;

public record GrupoRequest(


        @NotBlank(message = "O nome do Grupo é obrigatório.")
        @Size(max = 150, message = "O nome deve ter no máximo 150 caracteres.")
        String nome,

        @NotNull(message = "Definir o Lider do projeto é obrigatório.")
        UUID liderId,

        @Max(4)
        @Min(value = 1, message = "A capacidade do grupo deve ser de pelo menos 1 membro.")
        Integer capacidade,

        @NotNull(message = "O mentor é obrigatório.")
        Set<UUID> membroIds
) {}
