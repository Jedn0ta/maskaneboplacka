# Maska nebo placka

Webová aplikace, která z 3D modelu připraví díly na masku nebo cosplay doplněk z EVA pěny. Celá je v jednom souboru `dist/index.html`, stačí ho nahrát na web. Model se zpracuje v prohlížeči a nikam se neposílá.

## Co umí (verze 0.1.0)

- **Model:** OBJ, STL a GLB, věrnost tvaru od hranatého low poly po hladký, vyhlazení skenů, otočení
- **Velikost:** podle obvodu hlavy, tloušťky pěny a vůle, nebo podle rozměru v cm, kontrola na modelu hlavy
- **Část:** štětec, laso, rovný řez, celý kus, odebrání vnitřní stěny u modelů pro 3D tisk, práce s jednou půlkou
- **Švy:** automatický návrh, kreslení a mazání rukou, dotažení nedokončených švů, režim Roh (3–6 pruhů podél osy, příčné řezy)
- **Projekt:** uložení a otevření souboru `.placka`, zpět a vpřed

## Co ještě chybí

1. Rozložení dílů do roviny, čísla sousedů, lícovací značky, úkosy a tisk na A4 (PDF, SVG)
2. Propojení střihu s 3D pohledem, rozdíly délek hran v mm, zkušební slepení
3. Hranatý režim s přesnými ploškami a ohyby

## Sestavení

```
npm install
npm test
npm run build
```

## Kde co je

| Soubor | Obsah |
| --- | --- |
| `src/mesh.js` | síť, řezy, cesty, švy, díly |
| `src/horn.js` | osa rohu a dělení na pruhy |
| `src/segment.js` | automatický návrh švů, souměrnost |
| `src/prepare.js` | čtení souborů, zjednodušení |
| `src/view.js` | 3D pohled |
| `src/app.js`, `index.html`, `style.css` | ovládání a vzhled |
| `test/` | zkoušky výpočtů na krychli, kouli a rohu |

Použité knihovny: three.js, three-mesh-bvh, meshoptimizer (MIT), písmo Signika (SIL Open Font License).
