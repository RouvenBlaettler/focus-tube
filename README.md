# 🎓 FocusTube

Chrome-Extension gegen YouTube-Ablenkung beim Lernen. YouTube bleibt nutzbar für Tutorials und Vorlesungen, aber jeder Video-Klick wird zu einer bewussten Entscheidung.

## Features

- **Frage bei jedem Video:** "Ist das fürs Studium?" Das Video pausiert, bis du antwortest.
  - **Ja:** Du schreibst kurz auf, was du lernst (z. B. "Rekursion"). Das Video bleibt in diesem Tab freigegeben.
  - **Nein:** "Zurück zum Lernen" oder nach 10 Sekunden Wartezeit eine 5-Minuten-Pause. Danach kommt die Frage wieder.
- **Ablenkungen ausblenden:** Startseiten-Feed, Empfehlungen in der Seitenleiste, Endscreen, Shorts und optional Kommentare
- **Statistik im Popup:** wie viele Lern-Videos, Freizeit-Videos und widerstandene Impulse heute, plus eine Liste deiner Lern-Themen

## Installation (Entwicklermodus)

1. Repo klonen oder als ZIP herunterladen und entpacken
2. In Chrome `chrome://extensions` öffnen
3. Oben rechts den **Entwicklermodus** einschalten
4. **Entpackte Erweiterung laden** und den Ordner `focus-tube` wählen
5. Extension anheften (Puzzle-Symbol → Pin) und YouTube neu laden

## Dateien

| Datei | Zweck |
|---|---|
| `manifest.json` | Beschreibt die Extension für Chrome (Manifest V3) |
| `content.js` | Läuft auf YouTube: erkennt Video-Wechsel und zeigt das Overlay |
| `content.css` | Overlay-Design und das Ausblenden der Ablenkungen |
| `popup.html` / `popup.js` | Einstellungen und Statistik im Extension-Menü |
