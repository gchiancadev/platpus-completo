
package com.eniac.platpus_backend.domain.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "setores")
@AllArgsConstructor
@NoArgsConstructor
@Getter
@Setter
public class Setor {

        @Id
        @GeneratedValue(strategy = GenerationType.UUID)
        private UUID id;

        @Column(nullable = false, length = 150)
        private String nome;

        @Column(nullable = false, unique = true, length = 20)
        private String sigla;

        @Column(length = 255)
        private String descricao;

        @Column(nullable = false)
        private Boolean ativo = true;

        @Column(name = "criado_em", nullable = false)
        private OffsetDateTime criadoEm;

        @PrePersist
        public void prePersist() {
                if (criadoEm == null) {
                        criadoEm = OffsetDateTime.now();
                }
        }
}
