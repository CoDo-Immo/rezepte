---
name: "rezepte-weinzuordnung"
description: "Ordnet Rezepten der Rezepte-App passende Weine aus Gians Weinkeller zu (Rot, Weiss), inkl. Recherche in Gastro- und Weinquellen, Entfernungsempfehlungen und Sortierung. Bei 'Weine zuordnen', 'Rotweine ergänzen', 'Weinempfehlung Rezepte'."
---

# Rezepte ↔ Weinkeller: Weinzuordnung mit Recherche

Sprache: Deutsch. Direkt und sachlich, keine Schmeicheleien.

## Daten
- Supabase-Projekt "Gourmet-Adlemsried" (Project-ID vzsmjneerahucqwisouv), Tabellen `rezepte`, `rezept_weine`, `wines`, `kategorien`.
- Seit 26.11.2026 (App 3.0): `rezept_weine` = eine Zeile pro Rezept und Wein **ohne Jahrgang**: `rezept_id` (FK auf `rezepte`, ON DELETE CASCADE), `wein_name`, `weingut` (= `wines.name` / `wines.weingut`), `begruendung` (text), unique (rezept_id, wein_name, weingut). `id` ist eine Identity-Spalte (GENERATED ALWAYS), beim Insert nicht angeben. Die Jahrgänge löst die App beim Anzeigen aus `wines` auf (Status Aktiv/Bestellt). Benennt Gian einen Wein im Keller um, zieht ein Trigger auf `wines` die Empfehlungen nach, sobald kein Jahrgang mehr den alten Namen trägt.
- Veraltet, nicht mehr schreiben: `rezepte.wein_empfehlung_ids` (text[] mit Jahrgangs-IDs) und `rezepte.wein_begruendung` (eine Begründung pro Rezept). Sie bleiben bis zur Freigabe durch Gian als Sicherung stehen, die App liest sie nicht mehr.
- `wines`: typ ('Rotwein','Weisswein','Schaumwein','Süsswein','Alkoholfrei'), name, weingut, jahr, sorte, koerper, saeure, tannin, eignung, ausbau, status, anzahl, trinkreife_ab, trinkreife.
- Geschmacksrichtungen: `rezepte.geschmack` (so schmeckt das Gericht) und `wines.geschmack` (zu solchen Gerichten passt der Wein), beide text[] mit denselben neun Werten: frisch, gruen, cremig, erdig, roestig, tomatig, suesslich, scharf, dessert. 1. Eintrag = Hauptrichtung, max. 2 Nebenrichtungen. Regeln inkl. Ausbau: `Weinkeller APP/Grundlagen/Regeln_Eignung_nach_Geschmack.md`.
- Projektordner lokal: LLM_Projekte/projekte/Rezepte (KONTEXT.md, ENTSCHEIDE.md, SESSION_LOG.md).

## Regeln (von Gian vorgegeben)
1. Ergänzen: Wenn der gewünschte Weintyp (z. B. Rotwein) bei einem Rezept noch fehlt ("sofern es noch keine gibt"), passende Weine hinzufügen.
1b. Neue Weine überall prüfen: Jeder Wein aus dem Delta (Schritt 0, Punkte a und b) wird gegen alle Rezepte geprüft, auch wenn ein Rezept den Weintyp schon hat (Vorfilter über geschmack, eignung, koerper, saeure, tannin, ausbau, dann Volltext der Kandidaten; Ausschlüsse nach Regel 6 gelten). Ergänzt wird, wenn er klar passt. Passt er deutlich besser als ein bestehender Wein, kommt dieser in die Liste "Austausch empfohlen" (neu statt bestehend), entfernt wird nur nach Regel 2. Eine feste Obergrenze an Weinen pro Rezept gibt es nicht (Entscheid Gian 29.11.2026). Weine aus Punkt b, die bewusst nirgends passen, im Bericht mit Grund nennen.
2. Entfernen nur auf Empfehlung: Bestehende Zuordnungen prüfen. Passt ein bestehender Wein nicht (Gericht, Struktur, Trinkreife überschritten), wird er NICHT automatisch gelöscht, sondern in einer Liste "Entfernung empfohlen" mit kurzer Begründung aufgeführt. Gelöscht wird erst nach Freigabe durch Gian.
3. Verknüpft wird der Wein (Name + Weingut), nicht der Jahrgang. Alle Jahrgänge im Keller gehören automatisch dazu, der Jahrgang wird nicht hervorgehoben.
4. Welche Weine: nur Weine, von denen mindestens ein Jahrgang status in ('Aktiv','Bestellt') und anzahl > 0 hat. Bei Weinen mit Status 'Bestellt' im Bericht kennzeichnen.
4b. Trinkreife: Einen Wein erst zuordnen, wenn mindestens ein Jahrgang im Bestand trinkreif ist (`trinkreife_ab` leer oder <= laufendes Jahr). Noch nicht trinkreife Weine nicht zuordnen, sondern im Bericht unter "Vorgemerkt" mit dem Jahr nennen. Endet die Trinkreife im laufenden Jahr, in der Begründung "bald trinken" vermerken. 
4c. Einzelflaschen (Entscheid Gian 31.12.2026): Weine, von denen über alle Jahrgänge (Status Aktiv/Bestellt) nur noch 1 Flasche da ist, nicht neu zuordnen, ausser Gian wünscht es ausdrücklich. Bestehende Zuordnungen bleiben stehen und kommen nicht allein deswegen in die Liste "Entfernung empfohlen". Im Bericht als "Einzelflasche" nennen; bei Nachkauf wieder wie andere Weine behandeln.
5. Sortierung: macht die App selbst (1. Weinfarbe/typ in der Reihenfolge Rotwein, Weisswein, Schaumwein, Süsswein, Alkoholfrei; 2. Name). Im Bericht dieselbe Reihenfolge verwenden.
6. Wichtig: Die Weine müssen passen. Lieber kein Wein als ein schlechter. Rezepte, bei denen der Weintyp nicht passt, bewusst auslassen und im Bericht begründen. Typische Ausschlüsse für Rot: Süssspeisen/Schmarrn/Kuchen/Milchreis, Eingemachtes/Pickles, Butter/Würzbutter, Getränke, Salate, reine Technikseiten, Zitrus-dominierte Gerichte (Zitronenpasta, Guacamole mit Zitrone/Koriander).
7. Kategorien nach Auftrag (z. B. Hauptgerichte, Reisgerichte, Teigwaren, Suppen, Gemüse, Fisch, Sauce). Kategorien in `kategorien` prüfen, sie sind dynamisch.

## Vorgehen
0. Startcheck (immer zuerst, vor jeder Recherche):
   - KONTEXT.md, ENTSCHEIDE.md und den letzten Eintrag in SESSION_LOG.md im Projektordner lesen. Neuere Regeln dort gehen diesem Skill vor, Widersprüche Gian melden.
   - Schema prüfen: `select table_name, column_name, data_type from information_schema.columns where table_schema='public' and table_name in ('rezepte','rezept_weine','wines','kategorien')`. Weicht es von "Daten" ab, stoppen und Gian melden.
   - Stichtag des letzten Laufs bestimmen: Datum des letzten Weinzuordnungs-Eintrags im SESSION_LOG, zur Kontrolle `select max(created_at) from rezept_weine`. Ist kein Stichtag auffindbar, Gian fragen.
   - Delta listen (Bestand = mindestens ein Jahrgang mit status in ('Aktiv','Bestellt') und anzahl > 0):
     a) Neue Weine: Wein (name + weingut) im Bestand, dessen erster Eintrag in `wines` (`min(created_at)`) nach dem Stichtag liegt. Ein neuer Jahrgang eines bekannten Weins zählt nicht als neu.
     b) Weine im Bestand ohne jede Zuordnung in `rezept_weine`.
     c) Rezepte mit `created_at` oder `updated_at` nach dem Stichtag.
     d) Zuordnungen in `rezept_weine`, deren Wein nicht mehr im Bestand ist.
     e) Vorgemerkte Weine (Regel 4b) aus dem letzten SESSION_LOG-Eintrag, die inzwischen trinkreif sind; diese wie neue Weine behandeln.
     f) Zuordnungen in den veralteten Spalten `rezepte.wein_empfehlung_ids`/`wein_begruendung`, die nach dem Stichtag geändert wurden (`updated_at`), ohne dass `rezept_weine` nachgezogen ist. Melden, nicht automatisch übernehmen.
     g) Rezepte ohne `geschmack` (null) und Weine im Bestand ohne `geschmack`. Für Rezepte eine Richtung vorschlagen und erst nach Freigabe schreiben; bewusst leer bleiben Tees, neutrale Grundteige und Ähnliches. Weine an den Skill weinkeller-enricher verweisen.
     h) Zuordnungen ohne gemeinsame Richtung: `not (rezepte.geschmack && wines.geschmack)`. Nur als Prüfliste verwenden, nicht als Entfernungsgrund allein.
   - Kennzahlen melden: Rezepte total, Rezepte ohne Wein, Zuordnungen total, Weine im Bestand, Weine ohne Zuordnung, Zuordnungen ohne Wein im Bestand, Begründungen null.
   - Umfang des Laufs = Auftrag von Gian plus Delta a–h. Das Delta im Bericht separat ausweisen.
   - Zeilen in `rezept_weine`, die nach dem Stichtag ohne SESSION_LOG-Eintrag entstanden sind, melden (Hinweis auf parallele Chats) und vor dem Schreiben kurz bei Gian nachfragen.
1. Ist-Stand: Rezepte der Kategorien listen und je Rezept die bestehenden Weine aus `rezept_weine` nach typ gruppieren (Join über `wines` auf name + weingut). Volltext (zutaten, zubereitung, notizen) der Kandidaten lesen. Notizen können einen Wein-Tipp enthalten.
2. Weinkeller laden: alle Weine mit status Aktiv/Bestellt, anzahl > 0, mit Körper, Säure, Tannin, Eignung, Geschmack, Ausbau, Trinkreife.
3. Geschwister als Referenz: Ähnliche Rezepte (z. B. andere Hummus, Quiches, Ravioli) und deren Zuordnung ansehen, damit die Logik konsistent bleibt.
4. Recherche (Suchaufträge, parallel mit WebSearch standard, dann WebFetch auf die besten Treffer):
   - "<Gericht/Hauptzutat> Weinempfehlung Rotwein" und "<dish> wine pairing red wine low tannin"
   - Zubereitungsart/Sauce: "Rahmsauce Weinempfehlung", "Tomatensauce Rotwein Barbera Sangiovese", "Pesto Wein Pairing"
   - Aromen: "<Zutat> Wein Begleitung" (Kürbis, Randen, Pilze, Feigen, Chili/Erdnuss, Hummus, Sauerkraut, Lauch/Quiche)
   - Rebsortenseiten: "best food matches for Grenache / Merlot / Barbera / Syrah"
   - Gute Quellen: Wine Folly, Decanter, Matching Food & Wine (Fiona Beckett), Michelin Guide, Falstaff, Meininger, Bilanz.ch, Gastro-Rezeptseiten mit Weintipp. Paywall-Seiten nur als sichtbar belegt zitieren. Nichts erfinden, was die Quelle nicht hergibt.
5. Abgleich mit den Weindaten: Struktur schlägt Regel.
   - Zuerst die Geschmacksrichtungen vergleichen: ideal ist, wenn die Hauptrichtung des Rezepts beim Wein vorkommt (am besten als Hauptrichtung). Gibt es keine Überschneidung, nur zuordnen, wenn Struktur und Quelle klar dafür sprechen, und das in der Begründung nennen. Die Richtung ersetzt das Lesen des Rezepts nicht.
   - Mit koerper/saeure/tannin/ausbau/eignung argumentieren:
   - Ausbau immer prüfen (Vorgabe Gian 31.12.2026), Feld `ausbau` pro Jahrgang lesen: Stahltank, Beton, grosses oder gebrauchtes Holz wirkt fruchtiger und weicher; Barrique und vor allem neues Holz bringt Röstnoten und zusätzliches Tannin. Neues Holz bei Umami mit wenig Fett (Sojasauce, Miso, Pilze, Bouillon) und bei Säure (Zitrone, Vinaigrette) zurückhaltend einsetzen, bei Röstaromen und Fett ist es passend.
   - Steht im Feld nur «Ausbau in Eichenfässern», ist neu/gebraucht unbekannt: nicht als neues Holz auslegen, sondern im Bericht als unklar vermerken.
   - Tannin und Ausbau können je Jahrgang abweichen. Massgebend sind die trinkreifen Jahrgänge mit dem grössten Bestand, Abweichungen im Bericht nennen.
   - Süsse, cremige, mehlige Gerichte: weiche Weine (Merlot-Cuvées, niedrig–mittel Tannin).
   - Säure/Fett (Sauerkraut, Sahne, Tomate): säurebetont, tanninarm (z. B. Barbera, Sangiovese, Grenache-Cuvées).
   - Chili, Bitterstoffe (Rucola, Chicorée), Zitrus: nur tanninarm, fruchtig.
   - Umami mit wenig Fett (Pilze, Linsen, Sojasauce, Miso, Bouillon): Tannin niedrig bis mittel, fruchtig oder gereift, ohne dominantes neues Holz. Umami lässt Tannin härter und bitterer wirken. Ein voller Körper ist kein Ausschluss, solange das Tannin weich ist.
   - Umami mit viel Salz und Fett (Hartkäse, Fondue, Raclette): Tannin bis mittel–hoch möglich, weil Salz und Fett es mildern. Pilze oder Linsen in Rahm mit einem Wein mit Tannin mittel–hoch sind ein Grenzfall: in der Begründung offen nennen.
   - Raucharomen (geräucherter Tofu): Syrah/Grenache, ebenfalls mit Tannin niedrig bis mittel.
   - Kräftige Schmorgerichte und geröstete Auberginen: kräftige, tanninreichere Weine (koerper und tannin hoch). Prägen Pilze, Linsen oder Sojasauce das Gericht, gilt die Umami-Regel.
   - Rebsorten in Klammern sind nur Beispiele. Welche Weine konkret passen, wird bei jedem Lauf aus dem aktuellen Bestand (Schritt 2) über koerper, saeure, tannin, eignung und ausbau bestimmt, nie aus einer festen Namensliste.
   - Pro Rezept i. d. R. 2–3 Weine pro Typ, keine feste Obergrenze.
6. Prüfen bestehender Zuordnungen mit denselben Kriterien (Regel 2) und Liste "Entfernung empfohlen" anlegen. Auch hier recherchieren, bevor die Liste an Gian geht (Vorgabe Gian 31.12.2026): die Gründe zu Gruppen bündeln (z. B. Tannin zu Chili, neues Holz zu Tomate) und pro Gruppe mindestens zwei Quellen suchen, dazu bei den am stärksten betroffenen Weinen die Angaben des Weinguts. Widersprechen die Quellen der Empfehlung, diese ändern oder als «uneinig» kennzeichnen. Ohne Quelle offen als Einschätzung aus den Weindaten ausweisen. Auch Weine, deren Trinkreife deutlich überschritten ist, markieren. Zuordnungen aus Delta d (Wein nicht mehr im Bestand) immer mit Grund "nicht mehr im Keller" aufführen; ist ein Nachkauf absehbar (Gian fragen), vermerken.
7. Schreiben (nach Freigabe bei Entfernungen):
   - Neu: `insert into rezept_weine (rezept_id, wein_name, weingut, begruendung) select v.rid, w.name, w.weingut, v.txt from (values …) v(rid, name, txt) join (select distinct name, weingut from wines where status in ('Aktiv','Bestellt') and anzahl > 0) w on w.name = v.name on conflict (rezept_id, wein_name, weingut) do update set begruendung = excluded.begruendung`. Vorher prüfen, dass jeder Weinname genau einen Treffer (Name + Weingut) hat.
   - Entfernen (nur freigegebene): `delete from rezept_weine where rezept_id = … and wein_name = …`.
   - Mit `returning` kontrollieren, dass alle Zeilen geschrieben wurden.
   - Nie die ganze Tabelle neu aufbauen (kein truncate, kein delete ohne rezept_id/wein_name), sonst gehen Zuordnungen anderer Läufe verloren.
8. Kontrolle: Rezepte ohne gewünschten Weintyp neu zählen, Kennzahlen aus Schritt 0 vorher/nachher gegenüberstellen, Stichproben auf Reihenfolge und Konsistenz.
9. Dokumentation: SESSION_LOG.md im Projektordner ergänzen (Datum, Stichtag dieses Laufs für den nächsten Delta-Abgleich, Umfang, Delta a–h, ausgelassene Rezepte, Entfernungs- und Austauschempfehlungen, Quellen), bei neuen Regeln ENTSCHEIDE.md.

## Bericht an Gian
- Tabelle: Rezept | Wein (Sortierung Farbe, Name) | Begründung pro Wein (so wie sie geschrieben wird).
- Abschnitt "Delta seit letztem Lauf": Kennzahlen, neue Weine und neue/geänderte Rezepte und was damit geschah (zugeordnet, Austausch empfohlen, bewusst nicht zugeordnet mit Grund).
- Liste "Entfernung empfohlen": Rezept | Wein | Grund | Beleg (Quelle, «uneinig» oder «–» für reine Einschätzung). Löschen erst nach Freigabe.
- Liste "Austausch empfohlen": Rezept | neuer Wein | ersetzt | Grund. Umsetzen erst nach Freigabe.
- Liste "Vorgemerkt": noch nicht trinkreife Weine mit Jahr ab Trinkreife und passenden Rezepten (Regel 4b).
- Liste der bewusst nicht zugeordneten Rezepte mit Grund, gruppiert.
- Hinweis auf schwache Passungen, Weine mit Status 'Bestellt' und dünne Quellenlage.
- Sources-Liste mit Links.
- Bei Weinempfehlungen zu Gerichten immer auch einen Rotweinvorschlag machen (stehende Vorgabe von Gian).

## Begründung pflegen (pro Wein, seit 26.11.2026)
Jede neue Zeile in `rezept_weine` bekommt eine eigene `begruendung`: 1–2 Sätze (ca. 15–35 Wörter) nur zu diesem Wein, ohne Jahrgang. Inhalt: welche Komponente des Gerichts der Wein trägt und warum (Körper, Säure, Tannin, Ausbau, Eignung laut Weindaten oder Quelle). Wenn die Weindaten das Gericht oder die Zutat ausdrücklich nennen, das erwähnen («Die Weindaten nennen …»). Schwache Passungen offen benennen («schwache Passung», «eher schwächer, wenn …»). Nichts erfinden, was Weindaten oder Quelle nicht hergeben. Kontrolle: `select count(*) from rezept_weine where begruendung is null` vor und nach dem Lauf melden.