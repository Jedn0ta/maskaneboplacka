# Maska nebo placka

Webová aplikace, která z 3D modelu připraví díly na masku nebo cosplay doplněk z EVA pěny. Celá je v jednom souboru `dist/index.html`, stačí ho nahrát na web. Model se zpracuje v prohlížeči a nikam se neposílá.

## Co umí (verze 0.2.0)

- **Model:** OBJ, STL a GLB, věrnost tvaru od hranatého low poly po hladký, vyhlazení skenů, otočení
- **Velikost:** podle obvodu hlavy, tloušťky pěny a vůle, nebo podle rozměru v cm, kontrola na modelu hlavy
- **Část:** štětec, laso, rovný řez, celý kus, odebrání vnitřní stěny u modelů pro 3D tisk, práce s jednou půlkou
- **Švy:** automatický návrh, kreslení a mazání rukou, dotažení nedokončených švů, pruhy pro rohy a koule
- **Střih:** rozložení dílů do roviny, sousedé, lícovací značky, úkosy (přesné nebo jen 45°), rozdíly délek hran v mm, propojení listů s 3D pohledem
- **Výstup:** PDF v měřítku 1:1 na A4, A3 nebo US Letter s úvodním listem, SVG s vrstvami
- **Projekt:** uložení a otevření souboru `.placka`, zpět a vpřed

## Jak se to počítá

- Díl se rozvine tak, aby se délky na povrchu změnily co nejméně (LSCM a potom ARAP).
- Povrch modelu je vnější strana pěny. Ohnutá pěna drží délku uprostřed tloušťky, proto se kulaté díly o něco zmenší (dá se vypnout).
- Úkos vychází z úhlu mezi díly, směr u hrany se průměruje asi přes dvojnásobek tloušťky pěny. Úhly pod 19° se řežou kolmo.

## Co ještě chybí

1. Zkušební slepení: složit ploché díly zpátky do 3D a porovnat s modelem
2. Hranatý režim s ohyby uvnitř dílu
3. Ověření na skutečné pěně (kolik se dá vmáčknout, jak sedí úkosy)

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
| `src/flat.js` | rozložení do roviny, značky, úhly, rozdíly délek |
| `src/pattern.js`, `pack.js`, `out.js` | kresba dílu, rozvržení na listy, PDF a SVG |
| `src/view.js`, `sheets.js` | 3D pohled a náhled listů |
| `src/app.js`, `index.html`, `style.css` | ovládání a vzhled |
| `test/` | zkoušky výpočtů na krychli, válci, kouli a rohu |

Použité knihovny: three.js, three-mesh-bvh, meshoptimizer (MIT), písmo Signika (SIL Open Font License).
