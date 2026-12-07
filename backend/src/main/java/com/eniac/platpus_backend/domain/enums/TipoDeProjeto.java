package com.eniac.platpus_backend.domain.enums;

public enum TipoDeProjeto {
    INTERNO(3),
    EXTERNO(4);

    private final int maxSprint;


    TipoDeProjeto(int maxSprint) {
        this.maxSprint = maxSprint;
    }
    public int getMaxSprint() {
        return maxSprint;
    }
}


