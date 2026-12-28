# Spektrum · Optische Komponenten

[Live-Demo](https://spektrum.michaeldewald.com/) · [Projektbeschreibung](https://michaeldewald.com/work/spektrum)

Arbeitsprobe mit neun fiktiven Bauteilen. Die Demo zeigt, wie ein gespeicherter Vergleich auf geänderte Leserechte reagiert und wie PostgreSQL unerlaubte Änderungen abweist.

## Start

Voraussetzungen sind Node.js 22.18 oder neuer (getestet mit Node 24), npm und ein lokaler, ausschließlich für Tests genutzter PostgreSQL-Server (getestet mit PostgreSQL 19). Der lokale Testnutzer muss Datenbanken und Rollen erstellen und wieder entfernen können. Niemals einen produktiven Cluster verwenden.

Im Projektverzeichnis ausführen:

```sh
npm ci
npx playwright install chromium
# TEST_PG_URL auf die lokale Testinstanz setzen, falls noch nicht gesetzt.
# Beispiel für eine lokale Installation mit passendem lokalen Login:
# export TEST_PG_URL=postgresql://localhost/postgres
npm test
npm run demo
```

Der letzte Befehl zeigt eine Adresse auf 127.0.0.1 mit freiem Port an. Strg+C beendet die Demo. Beide Befehle erstellen vorher den Produktionsbuild, daher bitte nacheinander ausführen. Für einen reinen Typcheck nach dem Build dient `npm run check`.

Der Runner erzeugt je Durchlauf eine zufällig benannte Datenbank und vier temporäre Logins. Nur der Runner nutzt den administrativen Zugang. Der Next.js-Prozess erhält die drei eingeschränkten Demo-Zugänge. Der vierte Login hat keine Lesepolicy und dient als Negativkontrolle. Beim Beenden löscht der Runner seine Datenbank und Rollen und prüft das Ergebnis. Ein harter Prozessabbruch kann die automatische Bereinigung verhindern.

## Rundgang

„Rundgang starten“ öffnet den Vergleich in der Leserolle Nord und setzt nur die Demo-Entscheidung für NX-420 zurück. Wechseln Sie mit „Zu Labor Süd“ bei gleicher URL das Labor und mit „In Nord prüfen“ zur Prüfrolle. Dort können Sie NX-420 freigeben. „Technik & Tests“ verlinkt die Server Component, die Drizzle-Abfrage, SQL-Regeln und Tests. Die Schritte verwenden dieselben Rollen und Datenbankzugriffe wie der freie Katalog.

## Selbst ausprobieren

1. In „Nord · Lesen“ nach NX suchen. NX-410 und NX-420 markieren und vergleichen (Differenz 0,14 dB).
2. Bei unveränderter URL zu „Süd · Lesen“ wechseln. Der gespeicherte Vergleich ist jetzt gesperrt. „Filter löschen“ zeigt die drei Modelle des Südlabors.
3. „Nord · Prüfen“ wählen und NX-420 freigeben. PostgreSQL prüft das UPDATE. Die Transaktion setzt es per Savepoint zurück. Nur das Ergebnis aus RETURNING bleibt als Cookie für bis zu 30 Minuten im eigenen Browser. „Demo zurücksetzen“ löscht die Auswahl.
4. Über `/?id=101&id=201` eine gemischte Auswahl laden. Der Vergleich bleibt für beide Labore gesperrt.

## Was die Tests zeigen

- `db/catalog.sql` legt Rollenrechte und Row-Level-Security-Policies fest. Die Platzhalter :north, :editor, :south und :empty ersetzt der Runner durch seine zufälligen Rollennamen. Ohne passende Policy sind keine Zeilen sichtbar. UPDATE ist auf die Spalte approved beschränkt.
- `db/catalog.ts` verwendet Drizzle mit einem Pool je Datenbankrolle. Suche und direkter Vergleich setzen bewusst keinen Laborfilter. PostgreSQL wendet die Regeln an.
- `app/page.tsx` ist eine Server Component. In `app/actions.ts` prüft die Server Action die Perspektive und reicht diese an den Datenzugriff weiter.
- `tests/verify.mjs` prüft den Datenzugriff mit echten PostgreSQL-Logins und die Oberfläche mit Chromium, inklusive Rollenwechsel und mobiler Breite.

## Abgrenzung

Die drei Perspektiven sind für die Demonstration frei wählbar. Das Cookie simuliert eine Rollenauswahl und authentifiziert niemanden. Die Anwendung ist ausschließlich für synthetische Testdaten bestimmt. Eine produktive Umsetzung muss die Rolle aus einer geprüften Sitzung ableiten und den freien Rollenwechsel entfernen. Es werden keine Kundendaten und keine Daten einer Forschungseinrichtung verwendet.

## Containerbetrieb

Für einen lokalen Test mit Docker im Projektverzeichnis ausführen:

```sh
docker buildx build --output type=local,dest=deploy/runtime .
# Buildx kann den Ausgabeordner mit Modus 0700 anlegen.
chmod 755 deploy/runtime
cp db/catalog.sql deploy/catalog.sql
DEMO_HTTPS=0 docker compose -f deploy/compose.yaml up -d
curl -f http://127.0.0.1:13154/healthz
docker compose -f deploy/compose.yaml down -v
```

Den Rollenwechsel auch über die öffentliche URL testen, da Server Actions den Hostnamen prüfen. Der Healthcheck ist verfügbar, sobald der Webserver gestartet ist. Für den öffentlichen Betrieb HTTPS am Reverse Proxy terminieren, den öffentlichen Hostnamen per Host oder X-Forwarded-Host weitergeben und DEMO_HTTPS auf der Voreinstellung 1 belassen. PostgreSQL startet bei jedem Neustart mit frischen Beispieldaten im RAM. Es gibt keinen Datenbankport. Nur die drei Demo-Logins sind über den gemeinsam eingebundenen Unix-Socket ohne Kennwort erreichbar. Der Webprozess hat keinen administrativen Datenbankzugang. Keine weiteren Container an das Socket-Volume hängen.
