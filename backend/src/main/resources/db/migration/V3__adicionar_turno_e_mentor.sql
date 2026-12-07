
-- =========================================
-- V3 - AJUSTES DE USUARIOS E PROJETOS
-- =========================================

-- 1. Adicionar turno aos usuários
ALTER TABLE usuarios
    ADD COLUMN turno VARCHAR(20);

-- 2. Validar os turnos permitidos
ALTER TABLE usuarios
    ADD CONSTRAINT chk_usuario_turno
        CHECK (
            turno IS NULL OR
            turno IN ('MATUTINO', 'VESPERTINO', 'N1', 'N2')
            );

-- 3. Estagiários e supervisores precisam ter turno
ALTER TABLE usuarios
    ADD CONSTRAINT chk_estagiario_supervisor_turno
        CHECK (
            perfil NOT IN ('ESTAGIARIO', 'SUPERVISOR')
                OR turno IS NOT NULL
            );

-- 4. Adicionar mentor obrigatório ao projeto
ALTER TABLE projetos
    ADD COLUMN mentor_id UUID NOT NULL;

-- 5. Criar relacionamento com o mentor
ALTER TABLE projetos
    ADD CONSTRAINT fk_projeto_mentor
        FOREIGN KEY (mentor_id)
            REFERENCES usuarios(id);

-- 6. Renomear coluna de supervisores
ALTER TABLE projeto_supervisores
    RENAME COLUMN usuario_id TO supervisor_id;

-- 7. Garantir campos obrigatórios do projeto
ALTER TABLE projetos
    ALTER COLUMN setor_projeto SET NOT NULL;

ALTER TABLE projetos
    ALTER COLUMN tipo_projeto SET NOT NULL;

-- 8. Criar índices
CREATE INDEX idx_usuarios_turno
    ON usuarios(turno);

CREATE INDEX idx_projetos_mentor
    ON projetos(mentor_id);
