# Galería de KataJam en cinco estrategias de renderizado

La galería pública de KataJam (jams, entregas, rankings, búsqueda) construida cinco veces —
**CSR, SSR con streaming, SSG, ISR e islas**— con los mismos datos, los mismos componentes React y
las mismas pruebas, y medida: Web Vitals, SEO sin JavaScript, cuánto tarda un cambio de datos en
verse, costo de servidor y tiempo de build con 110 y 10.000 páginas.

[English](README.md) · Licencia MIT · Estado: v1.0.1, repositorio privado

Las cinco comparten `packages/data`, `packages/ui` y `packages/routes`; la prueba visual las obliga
a coincidir (diferencia ≤ 1 %) y las mismas 24 pruebas pasan en cada una.

![Ranking final de Winter Echoes Jam 2027, variante estática (SSG)](docs/img/preview.png)

<img src="docs/img/entry-dark.png" alt="Página de una entrega, tema oscuro" width="49%"> <img src="docs/img/method-light.png" alt="Cómo se renderiza la variante SSG" width="49%">

<img src="docs/img/home-mobile-light.png" alt="Inicio en el móvil, tema claro" width="24%"> <img src="docs/img/search-mobile-dark.png" alt="Búsqueda en el móvil, tema oscuro" width="24%">

## Resultados (laptop compartida; ver `evidence/`)

| Medianas en 6 URL (Lighthouse 13 móvil, 3 corridas) | csr          | ssr | ssg              | isr                              | islas            |
| --------------------------------------------------- | ------------ | --- | ---------------- | -------------------------------- | ---------------- |
| Rendimiento                                         | 100          | 100 | 100              | 98,5                             | 100              |
| LCP (ms)                                            | 791          | 771 | 752              | 763                              | 752              |
| JavaScript (KiB)                                    | 104          | 119 | **0**            | 144                              | 37               |
| INP (ms)                                            | 32           | 24  | 16               | 24                               | 24               |
| Páginas indexables sin JavaScript                   | **0** de 109 | 109 | 109              | 109                              | 109              |
| Frescura (s)                                        | 0,3          | 0,1 | 5,0 + despliegue | 59,2 (peor caso) · 0,1 a demanda | 5,3 + despliegue |
| Build con 11.004 páginas (s)                        | 1,5          | 2,2 | 91,9             | 942,7                            | 130,4            |

Con carga de 50 rps, SSR se satura en **14,2 rps** porque cada página consulta la API (75 ms de
CPU en L13 por vista); necesitaría 4,5 vCPU para 50 rps. ISR sirve 49,1 rps con 1,25 vCPU.

## Matriz de decisión

| Si tu sitio…                                                     | Elige     |
| ---------------------------------------------------------------- | --------- |
| cambia poco, hasta miles de páginas, sin presupuesto de servidor | **SSG**   |
| es casi estático con pocos widgets interactivos                  | **Islas** |
| cambia cada hora, 10.000+ páginas, puede tener servidor          | **ISR**   |
| muestra datos por petición y debe indexarse                      | **SSR**   |
| es una app tras login que los buscadores no ven                  | **CSR**   |

## Cuándo NO usar cada una

- **CSR**: no para contenido público que deba encontrarse (los buscadores reciben una página vacía).
- **SSR**: no con mucho tráfico sobre datos compartidos (se paga CPU por cada vista).
- **SSG**: no si los datos cambian más rápido de lo que puedes reconstruir.
- **ISR**: no si una página con un minuto de retraso es un error, si necesitas una CSP estricta o si
  el tiempo y el tamaño del build a escala importan.
- **Islas**: no si casi toda la página es interactiva.

Comandos, documentación y lo que falta: ver el [README en inglés](README.md#run-it).
