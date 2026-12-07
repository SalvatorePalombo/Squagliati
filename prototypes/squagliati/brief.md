# Game Brief: Squagliati

## In your words
"Hai presente crash bash? Se volessi ricostruirlo cosa mi proporresti" · "Vorrei renderlo originale anche nei minigiochi però, non copiare"
1. Minigioco: 1 (Ombra contesa) · 2. Chi gioca: ognuno per sé · 4. Aspetto: arena 3D · 5. Difficoltà: come dici tu · 6. Obiettivo: come dici tu
After play: "Mi piace" · migliore e peggiore: "Nessuno in particolare andiamo avanti"

**Pitch:** Quattro gelati sotto un sole che si sposta si contendono a spintoni le poche ombre dell'arena: chi resta al sole si scioglie.

**Genre:** party game in arena

**Controls:** G1 WASD + Spazio (spinta), G2 frecce + Invio, gamepad dal 3° in poi; si entra premendo un tasto *(guessed)*

**Question:** litigarsi un'ombra a spintoni è divertente per 5 round di fila?

**Hooks:** l'ombra è l'unico posto sicuro, si muove e non basta per tutti.

**Intent:** needs 4 players: bot nei posti vuoti *(provisional)*

## Look and references
- Look: cartoon morbido e tondeggiante *(provisional)*: gelati con 1–3 palline che si sciolgono a vista, ognuno col suo colore e un segnalino; spiaggia calda e sabbiosa, ombre blu fredde e nette; segno distintivo: le gocce colorate che ognuno lascia sulla sabbia. Ogni figura disegnata, niente emoji o cerchi piatti.
- References: Crash Bash solo come genere (arena fissa, 4 giocatori, round brevi)
- View: 3D · Camera: fissa, angolata dall'alto (~55°), tutta l'arena in vista

## First minute
Ognuno preme un tasto e i bot riempiono i posti. "STAI ALL'OMBRA!" al centro. Si sente il caldo: chi sta al sole perde gocce. Due nuvole scivolano via e l'ombrellone si sposta: corri, trovi un bot nella tua ombra e lo spingi fuori. Prima risata.

## Challenge
Dal 2° round le ombre sono più piccole e veloci, al 4° il sole picchia più forte. Chi si scioglie è fuori dal round. Chi è ultimo in classifica parte con una pallina in più *(provisional)*. Bot leali ma capaci *(provisional)*.

## Core loop
- Cerchi l'ombra → ti sciogli meno
- Spingi chi la occupa → lui si scioglie, tu resisti
- L'ombra si sposta → di nuovo tutti in corsa
- Ultimo gelato in piedi vince il round → classifica → round dopo

## Goal & fail state
- Vince la partita chi arriva per primo a 3 round vinti *(provisional)*; nel round sei fuori quando ti sciogli del tutto.

## Features
- [ ] Arena 3D fissa con sole in movimento, 2 nuvole e un ombrellone come ombre
- [ ] Barra di scioglimento visibile sul gelato stesso (palline che calano)
- [ ] Spinta con breve ricarica, urti un po' molli e comici
- [ ] Entra-premendo-un-tasto, bot nei posti vuoti
- [ ] Round brevi, scritta dell'obiettivo, classifica, momento del vincitore
- [ ] Aiuto a chi è ultimo

## Keep
- il gioco così com'è, nessun momento in particolare *(you said: "Mi piace")*

## Avoid
- Nome, personaggi, grafica, interfaccia e minigiochi di Crash Bash

## Out of scope
- Partite online con amici su altre macchine: needs a server
- Un tabellone con decine di minigiochi: grow it
- Cappelli e costumi da sbloccare: change it after play

## Build order
1. Un match completo di Ombra contesa: 4 gelati, round fino a 3 vittorie, chi si scioglie perde.

---
**Kill condition:** se dopo due giri di ritocchi stare all'ombra è solo aspettare e non litigarsi *(guessed)*

**Who it's for / what they feel:** amici sul divano, la risata di chi ti ruba l'ombra all'ultimo *(guessed)*

**Games you love / don't:** Crash Bash come riferimento di genere *(you said)*
