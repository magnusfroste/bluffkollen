# Bluffkollen – känn igen bedrägerier (åk 7–9)

En skolapp för Skolappar.org. Eleven lär sig känna igen bedrägerier i sms, chatt, mejl, spelchatt, samtal
och på köp-sälj-sajter: paket-sms, "hej mamma", gratis mynt och billiga skins, kapade konton och
engångskoder, falska nätbutiker, samtal från "banken" – och värvning till penningmålvakt, med vad det
får för följder. Alla företag, appar, spel, adresser och nummer är påhittade.

Ren HTML, CSS och JavaScript utan byggsteg. `core.js` är Skolappars motor från startmallen "stationer"
(oförändrad), `content.js` innehållet, `app.js` stationerna, `app.css` utseendet.

## Stationer
1. **Hitta signalerna** – ett genomgånget exempel, sedan fem meddelanden ur 18 (13 bluffar, 5 äkta). Tryck på
   fraserna som är varningssignaler (13 sorter), avgör bluff eller äkta, se varje signal förklarad.
2. **Om du klickar** – följ tre bluffar steg för steg (gissa först, se sedan vad bedragaren får), sedan fyra
   kedjor ur 12 att sätta i ordning, med var kedjan bryts.
3. **Reglerna** – åtta situationer ur 24; dra kortet till "Gör det" / "Gör det aldrig" (eller tryck på facket).
4. **Om det redan hänt** – fyra fall ur 12: välj vad du gör, sedan vad du gör först.
5. **Bluffverkstan** – bygg ett sms av delar och se vad läsarens radar fångar; fem uppdrag ur 15.
6. **Slutkollen** – åtta frågor ur 24 med en förklaring till just det felsvar man valt; missade frågor kommer tillbaka.

Varje station slutar med "Bluffradar x/y", "Det här kan du nu" och en diskussionsfråga; startsidan visar
bluffradarn som ett diagram. En station är klar vid minst 80 %. Fel svar kommer tillbaka en gång i omgången.

## Lgr22
- **SH.7-9.6.2** Kritisk granskning av information, ståndpunkter och argument som rör samhällsfrågor i såväl digitala medier som i andra typer av källor.
- **SH.7-9.4.4** Rättssystemet i Sverige och principer för rättssäkerhet. Möjliga orsaker till och konsekvenser av olika typer av kriminalitet … Kriminalvårdens uppgifter.
- **TK.7-9.1.2** Möjligheter, risker och säkerhet vid teknikanvändning i samhället, däribland vid lagring av data.
- **HKK.7-9.2.4** Konsumenters rättigheter och skyldigheter. Garanti, reklamation, ångerrätt, öppet köp och köp från privatperson samt skillnad mellan köp i butik och på internet.

Även `curriculum.json`.

## Speldata
`window.skolappar?.event(...)`: `round_start` och `level` (stationens nummer 1–6) när en station startar,
`round_done` med procent när den är klar, `hint` för ledtrådar och nya försök, `sound_off` när ljudet stängs av.
