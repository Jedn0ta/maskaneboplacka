# Pěnkava

Dříve Maska nebo placka.

Webová aplikace, která z 3D modelu připraví střih z EVA pěny: maska, helma, zbroj, zbraň, cokoli. Žádný typ se nevybírá, střih se navrhne podle tvaru. Celá je v jednom souboru `dist/index.html`, stačí ho nahrát na web.

## Co umí (verze 0.15.0)

Studio má dvě pracovní plochy a přepíná se mezi nimi nahoře. **Model** je tvar v prostoru, **Podložka** nese hotové díly střihu. Jdou zobrazit i vedle sebe, nástroje pak patří té ploše, na kterou se kliklo naposled.

**Model**

- **Jakýkoli model:** rohy, koule a žebrovaná tělesa se poznají samy a dostanou pravidelné pruhy, ostatní se dělí podle hran a ohybů. Počet dílů se volí podle tvaru, nebo posuvníkem. Ukázkový točený roh se rovnou dělí jako ručně stavěné rohy: tři pruhy dokola a podle složitosti jeden až pět řezů napříč. Když by rozpůlení dílu jen ukrojilo drobek, díl zůstane celý. Díl, který by se musel hodně natahovat, se ještě rozpůlí. Odstraní se vnitřní stěna modelů na 3D tisk i kusy, které zvenku není vidět.
- **Model z více kusů:** každý kus má své písmeno (A, B, C). Menší se uřízne přesně na povrchu většího a na střihu je vyšrafované místo, kam se lepí.
- **Hotové masky:** 73 předloh (klasické, zvířata, příšery, přilby a technika), každá ve čtyřech složitostech. Spoje jsou vedené ručně: dlouhé pruhy od temene k čenichu, obočí a oči zvlášť, přilby z pruhů odpředu dozadu. Dají se dál upravovat jako každý jiný model.
- **Bez grafické karty:** když prohlížeč nedá WebGL, kreslí se náhradně na procesoru (`src/soft.js`), střih i tisk jsou stejné.
- **Návrhy ze skládačky:** Vlkodlak, Chrlič, Troll, Vodník, Mefisto, Hmyzák, Tygr, Hyena a Smutný klaun jsou v galerii mezi hotovými maskami. Jsou to uložené kombinace částí a doplňků, takže se dají hned otevřít ve skládačce a upravit.
- **Skládačka:** hlava, obočí, oči, nos, tváře, ústa, brada (nebo čenich) z různých předloh, posuvníky, uši, rohy, zuby a ozdoby, náhodná maska. Otevřená pusa má horní a dolní ret jako samostatné pásy. Části sdílejí jednu síť, takže sousední díly na sebe vždycky navazují. Doplňky se usadí na povrch: kus, který by přečníval, se posune, patka se dotáhne dovnitř a okraj dosedne přesně na masku. Do skládačky jde otevřít i většina hotových masek.
- **Maskoti:** velká hlava, do které se vejde hlava člověka (šířka asi 40 cm). Sedm tvarů hlavy, oči jako otvory nebo boule, čenichy z hřbetu, dvou polštářků a brady, zobáky, chobot, uši, rohy, srst a krk: krátký s límcem, nebo dlouhý s průzorem ve výšce očí. Velikost podle obvodu hlavy.
- **Brnění a těla:** torzo hrdinské, kulturista, štíhlé, ženské, tlusté, rytířský plát a hranatý pancíř, k tomu ramena, paže, předloktí, ruce, pás, stehna, kolena a holeně. U svalnatých těl je každý sval vlastní vyklenutý díl (prsní, břišní cihličky ve dvou sloupcích, žebra, šikmé, široký zádový, trapézy, ramena, biceps, lýtka) a spoje vedou ve žlábcích. Velikost podle obvodu hrudníku, u končetin je napsaný vnitřní obvod.
- **Zakrytí hlavy:** maska může končit u čela, sahat až na temeno, nebo být na celou hlavu. Navazuje na okraj jakéhokoli obličeje a čelo zvířat se zvedne, aby se hlava vešla.
- **Vzory střihu:** stejný tvar rozdělený pokaždé jinak: po tvaru, pásy, lamely, žebra, plošky. Každý vzor má čtyři stupně podle počtu dílů. Posunuté body při přepnutí zůstanou.
- **Tvarování obličeje:** posuvníky pro čelo, obočí, oči, nos, líce, ústa, čelist a bradu na hotových maskách i na nahraném modelu. Kde co na obličeji je, aplikace odhadne a popisky jdou přetáhnout.
- **Úprava části:** vybraný kus (nebo celý objekt) se zvětší, nafoukne, zúží, ohne nebo zkroutí.
- **Objekty:** k modelu se přidá těleso, ucho, roh nebo další soubor. Buď se ořízne podle povrchu a lepí se zvlášť, nebo se s modelem sloučí do jednoho povrchu.
- **Maska z objektu:** z plného tělesa odřízne zadek, přidá otvory pro oči a ústa a nastaví velikost podle hlavy.
- **Úkosy:** jen 45°, plynulé (náklon se mezi značkami mění a proužek u hrany se zužuje), nebo popsané ve stupních. Lepicí značky jdou zhustit.
- **Návrh a Slepené z pěny:** přepínač na ploše (klávesa G). Po přepnutí se z plochých dílů a úhlů řezu spočítá klidový tvar pružné pěny dané tloušťky (na gumě, nenahřáté). Výsledek se porovná s modelem a díly, které tvar neudrží, se označí.
- **Prázdný projekt:** studio bez modelu, vloží se základní tvar (obličej, zvíře, plát, kvádr, válec, koule, roh) a upravuje se po bodech
- **Kostra:** nahraný OBJ, STL nebo GLB se převede na síť o stovkách trojúhelníků. Oblost mezi body se nastavuje posuvníkem.
- **Úpravy bodů:** výběr bodů, hran, plošek a dílů, posun tažením i číslem, otočení, měřítko, měkký dosah, přidání, sloučení a smazání bodů, překlopení hran, vytažení okraje, štětce, nůž, rovný řez, laso, měření
- **Souměrnost:** upravuje se jedna půlka, druhá se zrcadlí
- **Spoje** (hrany, kde se díly slepí): automatický návrh po výrazných hranách tvaru (díl se smí ohýbat, ale ne natahovat), hladké křivky místo lomených čar, kreslení kliknutím i tažením, díl z vybraných plošek, srovnání bodů podél spojů, ruční pruhy kolem osy
- **Velikost:** podle obvodu hlavy, tloušťky pěny a vůle, nebo podle rozměru v cm

**Podložka (střih)**

- **Rozložení:** díly se rozloží samy, pak jdou posouvat a otáčet. Ruční rozložení vydrží i úpravy modelu, přesune se jen to, co se už nevejde. Překryv se hlásí a netiskne.
- **Obrys:** body obrysu jdou posunout nebo přidat. Na spoji se zároveň upraví i sousední díl, aby hrany dál seděly (dá se vypnout). Úprava obrysu mění jen střih, ne 3D model.
- **Rozříznutí:** čára přes díl udělá spoj i na modelu, čára končící uvnitř dílu zářez
- **Značení:** kapky s číslem souseda, proužky přes hranu, úkosy 45° nebo přesný úhel, rozdíly délek hran v mm
- **Stejné díly** (žebra dýně, pruhy koule) se tisknou jednou s počtem kusů
- **Výstup:** PDF v měřítku 1:1 na A4, A3, US Letter nebo vcelku pro plotr, na začátku vysvětlivky, přehled skládání obou půlek a tabulka velikostí, SVG s vrstvami, upravený model jako OBJ

**Ukázky:** dvanáct krátkých kreslených filmů v aplikaci: celý postup, skládačka, spoje, podložka, tisk, řez pod 45°, značky, lepení, ohýbání, nošení. Kreslí se na plátno, žádné video se nestahuje.

**Pěnkava radí:** pták na ploše dává tipy podle toho, co se zrovna dělá a co na střihu nesedí. Klepnutím na logo se vypne a zapne. Návod po kapitolách je pod F1.

**Projekt:** uložení a otevření souboru `.penkava` (otevře i starší `.placka`) i s ručním rozložením (ze souborů verze 0.2 převede tvar, spoje je potřeba rozvrhnout znovu), zpět a vpřed. Nastavení je vpravo v pěti záložkách (Díly, Rozdělení, Tvar, Velikost, Tisk), které se vždy vejdou na obrazovku. Záložku jde odepnout do okna, sloupec rozšířit a stránka si to pamatuje. Vybraný díl je oranžový a ostatní zblednou.

## Jak se to počítá

- Díl se rozvine tak, aby se délky na povrchu změnily co nejméně (LSCM a potom ARAP).
- Povrch modelu je vnější strana pěny. Ohnutá pěna drží délku uprostřed tloušťky, proto se kulaté díly o něco zmenší (dá se vypnout).
- Úkos vychází z úhlu mezi díly, směr u hrany se průměruje asi přes dvojnásobek tloušťky pěny. Úhly pod 19° se řežou kolmo.
- Hrana hotové masky ohnutá víc než do pravého úhlu (asi 96°) se z pěny nepřehne, proto se z ní stane spoj. Konec takového spoje se dovede po nejostřejších hranách k jinému spoji nebo k okraji, aby nezůstal zářez uprostřed dílu. Kdyby díl po rozložení lezl sám přes sebe, nový spoj u něj se vrátí. Masky s ohrnutým rtem (žába, klaun) si ohyby nechávají, rty se tvarují teplem.
- Počet dílů jako u ručně kreslených střihů masek: velký zakřivený díl se rozpůlí, dokud nemá pod 20 cm² modelu na střední složitost (14,5 cm² na Hodně, 10,5 cm² na Nejvíc). Maskoti mají mez čtyřikrát větší a těla a brnění třikrát (u maskotů na všech složitostech stejnou), protože jsou velcí a pěna je tlustší; i tak se tím zmenšily boule na uších a břiše. Rovné díly se nedělí. Lebka má tak na střední složitost 19 dílů na půlku, oni 34, obličej 22. Dýňová hlava si nechává své pruhy.
- Drobeček pod 1,2 cm² modelu se přidá k sousedovi, se kterým leží skoro v rovině. Ostré hrany a otvory zůstanou; když by sloučený díl po rozložení lezl přes sebe, spoj se vrátí.
- Díly, které podle kontroly ohybu tvar neudrží, se dají jedním klepnutím rozpůlit dalším spojem (Rozříznout tyto díly). U hotového návrhu z galerie, u skládačky i u otevřeného 3D modelu se to stane samo jednou po první kontrole; když nový spoj slepení nezlepší, vrátí se původní střih.
- Malý doplněk, jehož patka dosedá jen zčásti, se posune po povrchu tam, kde dosedne celá. Posun se vezme, jen když kus nezmění plochu ani se nezaboří do jiného kusu.

- Kontrola ohybu: membrána jako pružiny podle délek z plochých dílů, ohyb podle tloušťky na třetí, ve spoji klidový úhel z úkosů. Řeší se střídáním místních kroků a řídké soustavy. Model je jen výchozí poloha. Ověřeno na tvarech se známým výsledkem (ovál se vyrovná do kruhu, ohnutá deska do roviny, dva úkosy 45° drží pravý úhel).

## Co ještě chybí

1. Ověření na skutečné pěně (kolik se dá vmáčknout, jak sedí úkosy, jestli kontrola ohybu odpovídá)
2. Přilby a technika ve skládačce

## Sestavení

```
npm install
npm test
npm run build
```

## Kde co je

| Soubor | Obsah |
| --- | --- |
| `src/mesh.js` | síť, řezy, cesty, spoje, díly |
| `src/cage.js` | kostra modelu a oblý povrch z ní |
| `src/edit.js` | úpravy bodů, hran a plošek |
| `src/auto.js` | rozbor libovolného modelu: pravidelné kusy na pruhy, zbytek podle tvaru, zkouška natažení |
| `src/attach.js`, `src/seat.js` | modely z více kusů: oříznutí na povrchu, otisk pro přilepení, skryté kusy |
| `src/masks.js`, `src/lowpoly.js` | předlohy masek z pojmenovaných bodů se spoji a jejich vyhlazení; náhledy jsou v `src/nahledy` |
| `src/mascot.js`, `src/body.js`, `src/sady.js` | maskoti, těla a brnění, hotová zadání pro výběr |
| `src/maker.js`, `src/making.js` | skládačka: části, posuvníky, usazení doplňků a její panel |
| `src/form.js` | tvarování obličeje a částí, odhad obličeje, otvory masky z objektu |
| `src/cuts.js` | úkosy hran |
| `src/glue.js` | pohled Po slepení |
| `src/films.js` | ukázky a jejich přehrávač |
| `src/horn.js` | osa rohu a dělení na pruhy |
| `src/split.js` | dělení na díly: slučuje plošky podle natažení po rozvinutí, zlomů tvaru a délky spojů |
| `src/fair.js` | hladké spoje a okraje, rohy zůstanou |
| `src/segment.js` | souměrnost |
| `src/prepare.js` | čtení souborů, zjednodušení |
| `src/flat.js` | rozložení do roviny, značky, úhly, rozdíly délek |
| `src/pattern.js`, `pack.js`, `out.js` | kresba dílu, rozvržení na listy, PDF a SVG |
| `src/worker.js` | výpočet střihu ve vedlejším vlákně |
| `src/view.js` | 3D pohled |
| `src/board.js` | podložka: posouvání dílů, úprava obrysu, stříhání |
| `src/place.js` | poznání dílu po přepočtu, ruční polohy, překryvy |
| `src/assembly.js` | přehled skládání v PDF |
| `src/advice.js` | rady a návod |
| `src/panels.js`, `icons.js` | panely a ikony |
| `src/app.js`, `index.html`, `style.css` | ovládání a vzhled |
| `test/` | zkoušky výpočtů, všech hotových masek, zakrytí hlavy, vzorů střihu a skládačky |

Použité knihovny: three.js, three-mesh-bvh, meshoptimizer (MIT), písma Figtree a Sora (SIL Open Font License).

## Maska z 3D modelu

Po otevření 3D modelu (OBJ, STL, GLB) se ukáže průvodce ve čtyřech krocích: natočit model čelem k sobě (Natočit samo dá osu souměrnosti do šířky a největší otvor dolů nebo dozadu), co z modelu udělat (maska na obličej, nebo celý model), oči a ústa, velikost podle obvodu hlavy. Model, který už je maskou, průvodce pozná a doporučí ho nechat. Průvodce je i v nabídce Model.

## Grimasa (anglicky Grimace)

Grimasa má dvě podoby. Na úvodním okně otevře lidský obličej s výrazy (dřív Faceshape). Ve studiu je to první karta panelu Tvar: hotový výraz (klid, úsměv, smích, smutek, vztek, strach, údiv, křik) pro jakoukoli masku s obličejem, včetně hotových masek a skládačky. Výraz je sada posuvníků karty Obličej (`GRIM` v `src/app.js`), síla je násobí. Spoje zůstanou, díly se přepočítají.

Lidský obličej v `src/plus-data.js` vychází z modelu MakeHuman (soubory modelu a tvarů jsou pod CC0 1.0). Aplikace obsahuje jen vybrané body hlavy a jejich posuny, žádný kód MakeHuman v ní není. Data se připravují skripty v `nastroje/faceshape`.

Pásy tváře a lomy mezi nimi dělá `src/relief.js` (hotové masky a skládačka) a `FOLDS` v `src/plus.js` (Grimasa). Jména dílů přiděluje `src/names.js` podle toho, kde díl na masce leží.
