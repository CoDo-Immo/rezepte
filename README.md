# Rezepte

Private Rezeptarchiv-App, gespeist aus der Supabase-Tabelle `rezepte` (Projekt
„Gourmet-Adlemsried“, dieselbe Datenbank wie die Weinkeller-App). Läuft als
reine Client-Anwendung ohne Build-Schritt (HTML/CSS/Vanilla-JS), lässt sich
also direkt über GitHub Pages oder jeden anderen statischen Hoster ausliefern.

## Funktionen

- Startseite mit Kategorie-Kacheln (Anzahl Rezepte pro Kategorie). Ab 3.5 farbige Icons und auf dem
  Smartphone (bis 560 px Breite) kompakte Kacheln in zwei Spalten, damit alle Kategorien ohne Scrollen
  sichtbar sind
- Geschmacksrichtungen (ab 3.2): neun Richtungen wie in der Weinkeller-App (ab v5.1).
  Ab 3.4 (wie Weinkeller-App v5.2): Rosette «Nach Geschmack» auf der Startseite → «Alle» und
  Kategorie-Kacheln (bei nur einer Kategorie direkt die Rezepte) → Rezepte, Haupt- vor
  Nebenrichtung. Rad mit Nebenrichtungen auf der Rezeptkarte, Eignungsrad im Wein-Popup. Filter mit
  Mehrfachauswahl, Rad in der Detailansicht, Auswahl in Reihenfolge im Formular.
  Definition in `js/geschmack.js`
- Volltextsuche über Titel, Zutaten und Zubereitung
- Detailansicht mit Zutaten, Zubereitung, Notizen, Quelle
- Weinempfehlung (ab 3.0): Tabelle `rezept_weine`, eine Zeile pro Rezept und
  Wein ohne Jahrgang (`wein_name` + `weingut` wie in `wines`) mit eigener
  `begruendung`. Die Jahrgänge werden beim Anzeigen aus `wines` aufgelöst (im
  Keller = Status Aktiv/Bestellt, sonst Hinweis «nicht im Keller»). Sortierung
  nach Weinfarbe und Name. Im Formular per Such-Auswahl wählbar, mit Textfeld pro
  Wein für die Begründung. Ein Trigger auf `wines` zieht Umbenennungen nach.
  Die alten Felder `rezepte.wein_empfehlung_ids` und `rezepte.wein_begruendung`
  werden nicht mehr gelesen oder geschrieben — erfordert Login, da die `wines`-Tabelle nur für angemeldete Nutzer lesbar
  ist (gleiche Privatsphäre-Regel wie in der Weinkeller-App)
- Wein-Popup (ab 2.0): Die Weine der Weinempfehlung sind anklickbar und öffnen
  ein Popup mit Details aus der `wines`-Tabelle (Bild, Herkunft, Degustation,
  «Passt zu», Körper/Säure/Tannin, Trinktemperatur, Dekantierung, Charakter der
  Rebsorte aus `rebsorten`). Mehrere Jahrgänge desselben Weins (gleicher Name und
  Weingut) lassen sich im Popup per Jahr-Schalter wechseln.
- Verknüpfte Rezepte (ab 2.0): Pro Rezept können andere Rezepte verlinkt werden
  (Feld `verknuepfte_rezepte_ids`, im Formular per Such-Auswahl mit Chips). Die
  Detailansicht zeigt sie als Block «Siehe auch»; Klick öffnet das Rezept, «Zurück»
  führt zum vorherigen Rezept. Die Verknüpfung ist einseitig (nur im Rezept sichtbar,
  in dem sie gesetzt wurde). Im PDF erscheinen die Titel als Text.
- Bildupload pro Rezept (JPEG/PNG/WebP, max. 3 MB) über Supabase Storage
  (Bucket `rezeptbilder`), mit Vorschau, Ersetzen und Entfernen im Formular;
  Bild erscheint in der Detailansicht und als Thumbnail in der Listenkarte
- Bearbeiten- und Löschen-Icons in der Detailansicht, „Neues Rezept“-Button
  in der Listenansicht — beide nur sichtbar mit Schreibrechten
- Rezept als PDF teilen: Teilen-Icon in der Detailansicht (für alle Rollen,
  auch `viewer`). Erzeugt ein A4-PDF (Bild, Zutaten, Zubereitung,
  Weinempfehlung, Notizen, Quelle) direkt im Browser mit jsPDF (wird erst bei
  Bedarf von cdnjs nachgeladen) und öffnet über die Web-Share-API das
  Teilen-Menü des Geräts (Outlook, Mail, WhatsApp usw. mit angehängtem PDF).
  Wo der Browser kein Teilen von Dateien unterstützt, erscheint ein Dialog
  mit „PDF herunterladen“ und „E-Mail-Entwurf öffnen“.
- Login-Pflicht für die ganze App (Supabase Auth), exakt wie bei der
  Weinkeller-App: ohne Anmeldung ist nichts sichtbar, auch kein Lesen. Ein
  Konto mit Rolle `viewer` darf nur lesen, alle anderen angemeldeten Konten
  dürfen zusätzlich anlegen/ändern/löschen. Es sind dieselben Konten wie im
  Weinkeller nutzbar, da Supabase Auth projektweit gilt (kein separates
  Konto pro App nötig).

## Lokal starten

Kein Build nötig, einfach über einen beliebigen statischen Webserver
ausliefern (direktes Öffnen der `index.html` per `file://` funktioniert wegen
ES-Modulen in den meisten Browsern nicht zuverlässig):

```bash
python3 -m http.server 8000
# dann im Browser: http://localhost:8000
```

## Auf GitHub veröffentlichen

```bash
git init
git add .
git commit -m "Initial commit: Rezepte-App"
git branch -M main
git remote add origin <URL deines GitHub-Repos>
git push -u origin main
```

## Hosting über GitHub Pages

1. Repo auf GitHub anlegen und den obigen Push durchführen.
2. In den Repo-Einstellungen unter „Pages“ als Quelle den Branch `main` und
   den Ordner `/ (root)` wählen.
3. Nach kurzer Zeit ist die App unter
   `https://<dein-github-name>.github.io/<repo-name>/` erreichbar.

## Supabase-Zugang

Die Zugangsdaten in `js/config.js` (Projekt-URL + `anon`-Key) sind bewusst
öffentlich sichtbar — das ist bei Supabase so vorgesehen. Der eigentliche
Schutz erfolgt über Row-Level-Security-Regeln in der Datenbank: Lesen
(`SELECT`) ist nur für angemeldete Nutzer erlaubt (`auth.role() =
'authenticated'`, wie bei `wines`), Schreiben (Anlegen/Ändern/Löschen) ist
zusätzlich für die Rolle `viewer` gesperrt. Bilder im Storage-Bucket
`rezeptbilder` bleiben bewusst öffentlich lesbar (wie `weinbilder`), da
`<img>`-Tags keine Auth-Header mitschicken können.

Beim Aufsetzen dieser App wurde zusätzlich festgestellt und behoben, dass der
Tabelle `rezepte` (im Gegensatz zu `wines`) die grundlegenden Postgres-Grants
für die Rollen `anon`/`authenticated` fehlten — ohne die schlagen alle
Zugriffe unabhängig von den RLS-Regeln mit „permission denied“ fehl. Das
wurde direkt in Supabase nachgezogen (`GRANT SELECT` für `anon`,
`GRANT SELECT, INSERT, UPDATE, DELETE` für `authenticated`).

## Datenmodell

Tabelle `rezepte` (Auszug):

| Feld | Typ | Bemerkung |
|---|---|---|
| `titel` | text | |
| `kategorie` | text | Fremdschlüssel auf `kategorien.name` (dynamisch erweiterbar) |
| `portionen`, `zubereitungszeit_min`, `wartezeit_min` | integer | optional |
| `schwierigkeit` | text | `einfach` / `mittel` / `anspruchsvoll` |
| `bewertung` | integer | 1–4 Sterne |
| `geschmack` | text[] | 1. Eintrag = Hauptrichtung, max. 2 Nebenrichtungen; leer = nicht zuordenbar |
| `zutaten` | text | freier Text, eine Zutat pro Zeile |
| `zubereitung` | text | freier Text, ein Absatz/Schritt pro Zeile |
| `notizen`, `quelle` | text | optional |
| `wein_empfehlung_ids` | text[] | Referenzen auf `wines.id` (kein FK) |
| `verknuepfte_rezepte_ids` | bigint[] | Referenzen auf andere `rezepte.id` (kein FK, einseitig) |

## Kategorien (dynamisch)

Tabelle `kategorien` (`name`, `icon` = SVG-Pfade 24×24, `farbe` = Icon-Farbe als `#rrggbb` (ab 3.5), `sortierung`, `aktiv`).
Die Kacheln der Startseite und das Kategorie-Dropdown im Formular werden bei
jedem Laden daraus aufgebaut. Neue Kategorie = neue Zeile in der Tabelle
(Supabase Table Editor); leeres `icon` ergibt ein Standard-Icon, leere `farbe` die blaue Akzentfarbe, `aktiv = false`
blendet sie aus. Umbenennen wirkt per `ON UPDATE CASCADE` auf alle Rezepte;
Löschen ist nur ohne zugeordnete Rezepte möglich.

## Fusszeile

Zeigt Anzahl Rezepte und App-Version (`APP_VERSION` in `js/config.js`) sowie den Link «Weine mit Claude zuordnen» mit dem Text «Startet den Skill «rezepte-weinzuordnung» in Claude (Vorschläge prüfen, dann freigeben).» (analog Weinkeller-App). Der Link öffnet `claude.ai/new` mit vorbereitetem Auftrag; Gian sendet ihn ab, Claude führt den Skill aus und schreibt erst nach Freigabe nach Supabase. Der Skill liegt als lesbare Kopie im Repo unter `skills/rezepte-weinzuordnung/SKILL.md`.

## Bilder (Supabase Storage)

Bucket `rezeptbilder` (öffentlich lesbar, Schreiben nur für angemeldete
Nutzer ausser Rolle `viewer` — analog zu `weinbilder` bei der
Weinkeller-App). Beim Speichern eines Rezepts wird ein neues Bild
hochgeladen und ein zuvor gesetztes Bild automatisch aus dem Storage
entfernt, wenn es ersetzt oder gelöscht wird.

## Backup & Restore

Die Daten dieser App (Tabellen `rezepte`, `rezept_weine` und `kategorien`, Bucket `rezeptbilder`) werden zusammen mit allen
anderen Tabellen des Projekts **Gourmet-Adlemsried** über ein gemeinsames Voll-Backup gesichert. Es liegt im
Projekt «Weinkeller APP», nicht in diesem Repo:

- Ordner: [`Weinkeller APP/outputs/backup`](file:///C:/Users/gianc/OneDrive/Documente/LLM_Projekte/projekte/Weinkeller%20APP/outputs/backup)
  (`C:\Users\gianc\OneDrive\Documente\LLM_Projekte\projekte\Weinkeller APP\outputs\backup`)
- **Backup:** `Backup-starten.bat` doppelklicken, Ergebnis in `backups/JJJJ-MM/`. Empfohlen: einmal im Monat.
  Es prüft jede Tabelle gegen die Datenbank und meldet «BACKUP UNVOLLSTÄNDIG», wenn etwas fehlt.
- **Restore:** `Restore-starten.bat` doppelklicken (erst Vorschau, dann Bestätigung mit `JA`). Er löscht nichts
  und schreibt in einer Transaktion. Dafür braucht die `.env` im Backup-Ordner einmalig `SUPABASE_DB_URL`,
  weil `rezepte` und `kategorien` eine automatisch vergebene ID haben. Bei Rezepten werden zuerst die
  Kategorien zurückgespielt, dann die Rezepte (Fremdschlüssel).
- Das Datenbankschema wird seit 31.12.2026 als `schema.sql` mitgesichert (braucht `SUPABASE_DB_URL`).
- Nicht gesichert: Benutzerkonten.
- Neue Tabellen im SQL-Editor anlegen? Danach `grant all on table public.<tabelle> to service_role;`
  ausführen, sonst kann das Backup sie nicht lesen. (Der `anon`-Key in `js/config.js` ist davon nicht betroffen.)

Projektordner: [Weinkeller APP](file:///C:/Users/gianc/OneDrive/Documente/LLM_Projekte/projekte/Weinkeller%20APP) · [Rezepte](file:///C:/Users/gianc/OneDrive/Documente/LLM_Projekte/projekte/Rezepte) ·
[Warenvorrat Adlemsried](file:///C:/Users/gianc/OneDrive/Documente/LLM_Projekte/projekte/Warenvorrat%20Adlemsried)

## Offene Punkte / mögliche nächste Schritte

- Vollimport der restlichen OneNote-Rezepte (siehe Projekt-Dokumentation).
