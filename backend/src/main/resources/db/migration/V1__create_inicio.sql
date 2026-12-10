
-- 1. SETORES
CREATE TABLE setores (
                         id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                         nome VARCHAR(150) NOT NULL,
                         sigla VARCHAR(20) NOT NULL UNIQUE,
                         descricao VARCHAR(255),
                         ativo BOOLEAN NOT NULL DEFAULT TRUE,
                         criado_em TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- 2. USUARIOS
CREATE TABLE usuarios (
                          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                          auth_user_id UUID UNIQUE,
                          ra VARCHAR(20) NOT NULL UNIQUE,
                          nome VARCHAR(150) NOT NULL,
                          email VARCHAR(150) NOT NULL UNIQUE,
                          telefone VARCHAR(20),
                          perfil VARCHAR(50) NOT NULL,
                          setor_id UUID,
                          status_cadastro VARCHAR(20) NOT NULL DEFAULT 'PENDENTE',
                          cadastrado_por_id UUID,

                          CONSTRAINT fk_usuario_setor
                              FOREIGN KEY (setor_id) REFERENCES setores(id),

                          CONSTRAINT fk_usuario_cadastrado_por
                              FOREIGN KEY (cadastrado_por_id) REFERENCES usuarios(id),

                          CONSTRAINT chk_estagiario_setor
                              CHECK (perfil <> 'ESTAGIARIO' OR setor_id IS NOT NULL)
);


-- 3. GRUPOS
CREATE TABLE grupos (
                        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                        nome VARCHAR(150) NOT NULL,
                        lider_id UUID NOT NULL,
                        capacidade INTEGER NOT NULL DEFAULT 4,

                        CONSTRAINT fk_grupo_lider
                            FOREIGN KEY (lider_id) REFERENCES usuarios(id),

                        CONSTRAINT chk_grupo_capacidade
                            CHECK (capacidade BETWEEN 1 AND 4)
);


-- 4. MEMBROS DOS GRUPOS
CREATE TABLE grupo_membros (
                               grupo_id UUID NOT NULL,
                               usuario_id UUID NOT NULL,

                               PRIMARY KEY (grupo_id, usuario_id),
                               UNIQUE (usuario_id),

                               CONSTRAINT fk_membro_grupo
                                   FOREIGN KEY (grupo_id) REFERENCES grupos(id),

                               CONSTRAINT fk_membro_usuario
                                   FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);


-- 5. PROJETOS
CREATE TABLE projetos (
                          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                          id_desafio VARCHAR(20) UNIQUE,
                          nome VARCHAR(150) NOT NULL,
                          setor_projeto VARCHAR(50),
                          data_criacao TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
                          prazo TIMESTAMPTZ,
                          responsavel_id UUID NOT NULL,
                          grupo_id UUID UNIQUE,
                          descricao TEXT,
                          tipo_projeto VARCHAR(30),
                          status VARCHAR(30) NOT NULL DEFAULT 'PLANEJADO',

                          CONSTRAINT fk_projeto_responsavel
                              FOREIGN KEY (responsavel_id) REFERENCES usuarios(id),

                          CONSTRAINT fk_projeto_grupo
                              FOREIGN KEY (grupo_id) REFERENCES grupos(id)
);


-- 6. SUPERVISORES DOS PROJETOS
CREATE TABLE projeto_supervisores (
                                      projeto_id UUID NOT NULL,
                                      usuario_id UUID NOT NULL,

                                      PRIMARY KEY (projeto_id, usuario_id),

                                      CONSTRAINT fk_supervisor_projeto
                                          FOREIGN KEY (projeto_id) REFERENCES projetos(id),

                                      CONSTRAINT fk_projeto_supervisor
                                          FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);


-- 7. SPRINTS
CREATE TABLE sprints (
                         id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                         numero INTEGER NOT NULL,
                         sprint_name VARCHAR(150) NOT NULL,
                         projeto_id UUID NOT NULL,
                         status VARCHAR(50) NOT NULL,
                         data_inicio TIMESTAMPTZ,
                         data_fim TIMESTAMPTZ,
                         data_criacao TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
                         atualizado TIMESTAMPTZ,

                         CONSTRAINT fk_sprint_projeto
                             FOREIGN KEY (projeto_id) REFERENCES projetos(id),

                         CONSTRAINT uq_sprint_projeto_numero
                             UNIQUE (projeto_id, numero),

                         CONSTRAINT chk_sprint_numero
                             CHECK (numero >= 1)
);


-- 8. TAREFAS
CREATE TABLE tarefas (
                         id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                         nome VARCHAR(150) NOT NULL,
                         descricao TEXT NOT NULL,
                         responsavel_id UUID,
                         projeto_id UUID NOT NULL,
                         sprint_id UUID,
                         prazo TIMESTAMPTZ,
                         prioridade VARCHAR(30) NOT NULL,
                         etapa VARCHAR(30) NOT NULL,

                         CONSTRAINT fk_tarefa_responsavel
                             FOREIGN KEY (responsavel_id) REFERENCES usuarios(id),

                         CONSTRAINT fk_tarefa_projeto
                             FOREIGN KEY (projeto_id) REFERENCES projetos(id),

                         CONSTRAINT fk_tarefa_sprint
                             FOREIGN KEY (sprint_id) REFERENCES sprints(id)
);


-- 9. INDEXES
CREATE INDEX idx_usuarios_setor
    ON usuarios(setor_id);

CREATE INDEX idx_grupo_membros_usuario
    ON grupo_membros(usuario_id);

CREATE INDEX idx_projetos_responsavel
    ON projetos(responsavel_id);

CREATE INDEX idx_sprints_projeto
    ON sprints(projeto_id);

CREATE INDEX idx_tarefas_projeto
    ON tarefas(projeto_id);

CREATE INDEX idx_tarefas_sprint
    ON tarefas(sprint_id);
