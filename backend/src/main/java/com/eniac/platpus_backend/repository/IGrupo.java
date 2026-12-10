package com.eniac.platpus_backend.repository;

import com.eniac.platpus_backend.domain.Grupo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface IGrupo extends JpaRepository<Grupo, UUID> {

    @Query("""
        SELECT CASE WHEN COUNT(g) > 0 THEN true ELSE false END
        FROM Grupo g
        WHERE g.id = :id
    """)
    boolean existeIdDesafio(@Param("idDesafio") String idDesafio);
}
