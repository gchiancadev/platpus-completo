
package com.eniac.platpus_backend.repository;

import com.eniac.platpus_backend.domain.Projetos;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface IProjetos extends JpaRepository<Projetos, UUID> {

    @Query("""
        SELECT CASE WHEN COUNT(p) > 0 THEN true ELSE false END
        FROM Projetos p
        WHERE p.id_desafio = :idDesafio
    """)
    boolean existeIdDesafio(@Param("idDesafio") String idDesafio);
    boolean existsBySetorId(UUID setorId);
}
