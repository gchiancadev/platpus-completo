
package com.eniac.platpus_backend.domain;

import com.eniac.platpus_backend.domain.enums.Perfil;
import com.eniac.platpus_backend.domain.enums.StatusCadastro;
import com.eniac.platpus_backend.domain.enums.Turno;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;
import java.time.LocalTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "usuarios")
@Getter
@Setter
public class Usuarios {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "auth_user_id", unique = true)
    private UUID authUserId;

    @Column(nullable = false, unique = true, length = 20)
    private String ra;

    @Column(nullable = false, length = 150)
    private String nome;

    @Column(nullable = false, unique = true, length = 150)
    private String email;

    @Column(length = 20)
    private String telefone;

    @Enumerated(EnumType.STRING)
    @Column(length = 50, nullable = false)
    private Perfil perfil;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "setor_id")
    private Setor setor;

    @Enumerated(EnumType.STRING)
    @Column(name = "turno", length = 20)
    private Turno turno;

    @Column(length = 30)
    private String titulo;

    @Column(name = "turno_inicio")
    private LocalTime turnoInicio;

    @Column(name = "turno_fim")
    private LocalTime turnoFim;

    @Enumerated(EnumType.STRING)
    @Column(name = "status_cadastro", nullable = false, length = 20)
    private StatusCadastro statusCadastro = StatusCadastro.PENDENTE;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "cadastrado_por_id")
    private Usuarios cadastradoPor;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "usuario_projetos",
            joinColumns = @JoinColumn(name = "usuario_id"),
            inverseJoinColumns = @JoinColumn(name = "projeto_id")
    )
    private Set<Projetos> projetos = new HashSet<>();


    @PrePersist
    @PreUpdate
    private void validarDados() {

        if (perfil == null) {
            throw new IllegalArgumentException(
                    "O perfil deve ser informado."
            );
        }

        if (statusCadastro == null) {
            throw new IllegalArgumentException(
                    "O status do cadastro deve ser informado."
            );
        }

        if (perfil == Perfil.ESTAGIARIO && setor == null) {
            throw new IllegalArgumentException(
                    "Estagiários devem possuir um setor."
            );
        }

        if ((perfil == Perfil.ESTAGIARIO ||
                perfil == Perfil.SUPERVISOR) && turno == null) {
            throw new IllegalArgumentException(
                    "Estagiários e supervisores devem possuir um turno."
            );
        }
    }
}
