# Shopify: Datum und Uhrzeit in der Bestätigungs-Mail ergänzen

Shopify verweist für die elektronische Widerrufsfunktion auf Storno- und Rückgabeanfragen im Kundenkonto. Laut [Shopify-Hilfe](https://help.shopify.com/en/manual/fulfillment/managing-orders/returns/self-serve-returns/setup) fehlen in der automatischen Bestätigungs-Mail ab Werk Datum und Uhrzeit der Anfrage. § 356a Abs. 4 BGB verlangt beides.

1. In Shopify *Settings → Notifications → Customer notifications → Returns and cancellations → Request received* öffnen.
2. Den Inhalt von [`request-received-zeitstempel.liquid`](request-received-zeitstempel.liquid) an der passenden Stelle einfügen und speichern.
3. Mit einer Testbestellung eine Anfrage auslösen und die Mail prüfen: Stehen Datum, Uhrzeit **und** der Inhalt der Erklärung darin?

Die Variablen sind [von Shopify dokumentiert](https://help.shopify.com/en/manual/fulfillment/setup/notifications/email-variables#request-properties). Geprüft ist der Baustein mit Beispieldaten in LiquidJS, **nicht in einem echten Shopify-Shop**. Rückmeldungen gern als Issue.

Der Baustein allein macht den Shop nicht rechtskonform. Offen bleiben Footer-Link, Code-Anmeldung und Beschriftung: [Anleitung mit allen Schritten](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop?utm_source=github#shopify). Keine Rechtsberatung.

*English: Shopify's default "Request received" e-mail omits the date and time of the customer's request. This Liquid snippet adds it, using the properties documented by Shopify.*
