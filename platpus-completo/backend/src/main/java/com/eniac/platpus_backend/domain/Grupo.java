
package com.eniac.platpus_backend.domain;

import com.eniac.platpus_backend.domain.enums.Perfil;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(name = "grupos")
@Getter
@Setter
public class Grupo {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 100)
    private String nome;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lider_id", nullable = false)
    private Usuarios lider;

    @Column(nullable = false)
    private Integer capacidade = 4;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(
            name = "grupo_membros",
            joinColumns = @JoinColumn(name = "grupo_id"),
            inverseJoinColumns = @JoinColumn(name = "usuario_id"),
            uniqueConstraints = @UniqueConstraint(
                    name = "uk_usuario_grupo",
                    columnNames = "usuario_id"
            )
    )
    private Set<Usuarios> membros = new HashSet<>();


    private void validacao(){
        if(lider.getPerfil() != Perfil.ESTAGIARIO){
            throw new IllegalArgumentException("O Líder do grupo deve ser um estagiario");
        }
    }
}
