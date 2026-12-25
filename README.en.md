# EU withdrawal button: labels in 24 languages, checker, reference implementation

Online shops in the EU must offer an electronic withdrawal function for distance contracts concluded through an online interface ([Directive (EU) 2023/2673](https://eur-lex.europa.eu/eli/dir/2023/2673/oj), new Article 11a of the Consumer Rights Directive 2011/83/EU). The directive applies from 19 June 2026, member states implement it in national law. In Germany it is § 356a of the Civil Code (BGB), in force since that date. Austria followed on 1 October 2026 (§ 13a FAGG).

*[Deutsche Fassung](README.md)*

## What Article 11a requires

| Requirement | Article 11a |
|---|---|
| A withdrawal function labelled “withdraw from contract here” or an unambiguous corresponding formulation, easily legible | (1) |
| Continuously available throughout the withdrawal period, prominently displayed, easily accessible | (1) |
| The consumer can provide or confirm name, details identifying the contract, and where to send the confirmation | (2) |
| A second step labelled only “confirm withdrawal” or an unambiguous corresponding formulation | (3) |
| Acknowledgement of receipt on a durable medium (e.g. e-mail) without undue delay, with the content, date and time of submission | (4) |
| Withdrawal counts as in time if submitted before the period expired, so store the server time | (5), storing is our recommendation |

## Labels in all 24 official languages

Taken word for word from the language versions in the Official Journal, also as [`labels.json`](labels.json). **National law can use different words**, so check it for each country you sell to.

| Language | Code | Withdrawal function | Confirmation function |
|---|---|---|---|
| Bulgarian | bg | откажете се от договора тук | потвърждавам отказа |
| Czech | cs | zde odstoupit od smlouvy | potvrdit odstoupení od smlouvy |
| Danish | da | Fortryd aftale | Bekræft fortrydelse |
| German | de | Vertrag widerrufen | Widerruf bestätigen |
| Greek | el | Πατήστε εδώ για υπαναχώρηση | επιβεβαίωση υπαναχώρησης |
| English | en | withdraw from contract here | confirm withdrawal |
| Spanish | es | desistir del contrato aquí | confirmar desistimiento |
| Estonian | et | Taganen lepingust | Kinnitan taganemise |
| Finnish | fi | Peruuta sopimus tästä | Vahvista peruuttaminen |
| French | fr | renoncer au contrat ici | confirmer la rétractation |
| Irish | ga | tarraing siar ón gconradh anseo | dearbhaigh an tarraingt siar |
| Croatian | hr | odustati od ugovora | potvrditi odustajanje |
| Hungarian | hu | elállás a szerződéstől | elállás megerősítése |
| Italian | it | recedere dal contratto qui | conferma recesso |
| Lithuanian | lt | atsisakyti sutarties čia | patvirtinti sutarties atsisakymą |
| Latvian | lv | Atteikties no līguma | Apstiprināt atteikumu |
| Maltese | mt | irtira mill-kuntratt hawnhekk | ikkonferma r-reċess |
| Dutch | nl | hier de overeenkomst herroepen | herroeping bevestigen |
| Polish | pl | odstąp od umowy tutaj | potwierdź odstąpienie od umowy |
| Portuguese | pt | retrate-se do contrato aqui | confirmar retratação |
| Romanian | ro | retrageți-vă din contract aici | confirmați retragerea |
| Slovak | sk | odstúpiť od zmluvy tu | potvrdiť odstúpenie od zmluvy |
| Slovenian | sl | kliknite tukaj za odstop od pogodbe | potrdi odstop od pogodbe |
| Swedish | sv | ångra avtalet här | bekräfta frånträde |

## Check your shop on localhost, staging or in CI

[`pruefen.mjs`](pruefen.mjs) is a single file without dependencies (Node.js 20 or later). It recognises the labels above in every language. Its output is in German.

```sh
curl -O https://raw.githubusercontent.com/bfsgradar/widerrufsbutton/main/pruefen.mjs
node pruefen.mjs http://localhost:3000 http://localhost:3000/product/1   # submits nothing
node pruefen.mjs http://localhost:3000 --absenden=me@example.org         # test withdrawal, local addresses only
node pruefen.mjs http://localhost:3000 --browser                         # client-side rendering, needs Playwright in your project
```

It looks for the button on each page, follows it (including into an app's iframe) and checks the confirmation label, field labels, forced login, page title and language. Exit code 1 means errors, `--json` prints machine-readable results. You still have to check the e-mail yourself: content, date and time.

## Reference implementation

For Laravel 11 to 13 there is a [Composer package](https://github.com/bfsgradar/laravel-widerrufsbutton/blob/main/README.en.md) with German and English texts, for TYPO3 13.4 and 14.3 an [extension](https://github.com/bfsgradar/typo3-widerrufsbutton).

[`widerruf.php`](widerruf.php) (PHP 8, single file) and [`widerruf.mjs`](widerruf.mjs) (Node.js, `node:http` or Express) provide the form, storage with server time and the confirmation e-mail. All texts are German; translate them for other countries. There is also a [Magento 2 add-on](magento2/) and a [Liquid snippet for Shopify's confirmation e-mail](shopify/).

Two design decisions worth copying: store first, then send the e-mail, so a mail failure never loses a withdrawal. And do not reject unknown order numbers, because a typo must not prevent the withdrawal.

## More

[German guide with tests of Shopware, WooCommerce, JTL, Magento and PrestaShop](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop?utm_source=github) by [BFSG-Radar](https://bfsgradar.de/?utm_source=github). Technical template without warranty, not legal advice. MIT licence.
