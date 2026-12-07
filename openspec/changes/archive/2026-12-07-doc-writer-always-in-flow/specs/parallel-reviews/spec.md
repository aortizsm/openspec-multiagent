# Spec Delta

## MODIFIED Requirements

### Requirement: Test engineer runs before parallel reviews
El `architect` MUST completar la fase de calidad previa —`@test-engineer` y `@doc-writer` cuando ambos aplican, solo `@doc-writer` cuando no hay fase de tests— antes de iniciar las revisiones paralelas.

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

#### Scenario: Documentation alone gates the review in lite
- **WHEN** el perfil es `lite` y no hay fase de tests
- **THEN** los revisores esperan a que `@doc-writer` termine
- **THEN** un fallo de `@doc-writer` impide que empiecen
