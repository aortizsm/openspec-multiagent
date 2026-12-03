# Spec Delta

## MODIFIED Requirements

### Requirement: Test engineer runs before parallel reviews
El `architect` MUST ejecutar `@test-engineer` y `@doc-writer` en paralelo después de `@developer`, y completar ambas fases antes de iniciar las revisiones paralelas.

#### Scenario: Test engineering precedes review
- **WHEN** `@developer` completa la implementación
- **THEN** `@test-engineer` genera pruebas basadas en la spec, en paralelo con `@doc-writer`, antes de que empiecen los revisores

#### Scenario: Test engineer failure blocks reviews
- **WHEN** `@test-engineer` o `@doc-writer` falla
- **THEN** `@code-reviewer`, `@security-reviewer` y `@verifier` no se ejecutan
- **THEN** los hallazgos entran en el bundle de corrección

#### Scenario: Documentation runs on a disjoint surface
- **WHEN** `@doc-writer` se ejecuta junto a `@test-engineer`
- **THEN** `@doc-writer` escribe solo bajo `docs/` y `@test-engineer` solo bajo `tests/`
