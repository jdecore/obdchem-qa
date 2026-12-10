# Plan de Pruebas Manuales — OBDChemQA

## 1. Alcance
Validar la integridad de tramas OBD-II, la química de combustión (Lambda λ, AFR 14.7:1, sensores O₂ pre/post-catalizador, STFT) y la emisión correcta de códigos DTC en condiciones barométricas de altura (Quito 2,850 m y Bogotá 2,640 m).

## 2. Matriz de Casos de Prueba

| ID | Caso de Prueba | Técnica | Entrada / Acción | Resultado Esperado |
| :--- | :--- | :--- | :--- | :--- |
| TC-01 | Combustión nominal Quito | Partición válida | Ciudad `Quito`, Fault `Combustión nominal` | Estado `PASS`, `0 / 12` fallos, DTC `NONE`. |
| TC-02 | Degradación de catalizador | Regla de negocio | Fault `Degradación de catalizador` | Tramas desde `09:20` marcan `P0420` y `OBD-04` (`FAIL`). |
| TC-03 | Mezcla pobre en altura | Valor límite | λ > `1.12` y STFT > `+18%` | Emite `P0171` y `OBD-03` (`FAIL`). |
| TC-04 | Pérdida de bus CAN/OBD-II | Valor nulo | Fault `Pérdida de bus OBD-II` | Emite `U0100`, `NULL` en celdas y `OBD-01` (`FAIL`). |
| TC-05 | Lectura físicamente imposible | Valor límite | RPM `-450`, λ `0.05` | Emite `ERR-PHY` y `OBD-02` (`FAIL`). |
