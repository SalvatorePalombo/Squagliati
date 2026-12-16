# Game Brief: Squagliatela!

## In your words
"Hai presente crash bash? Se volessi ricostruirlo cosa mi proporresti" · "Vorrei renderlo originale anche nei minigiochi però, non copiare"
1. Minigioco: 1 (Ombra contesa) · 2. Chi gioca: ognuno per sé · 4. Aspetto: arena 3D · 5. Difficoltà: come dici tu · 6. Obiettivo: come dici tu
After play: "Mi piace" · "Non mi piace palloncino, è da bilanciare e poi non capisco perché sono sempre dei gelati" → personaggi da scegliere prima di iniziare e casuali per i bot
After play (earlier): "Mi piace" · migliore e peggiore: "Nessuno in particolare andiamo avanti"

**Pitch:** Il Gorgo, un vortice con il papillon che presenta il game show «SQUAGLIATELA!», risucchia nel suo studio gli abitanti di mondi chiusi in palle di vetro: per tornare a casa devono vincere i suoi minigiochi a spintoni.

**Genre:** party game in arena

**Controls:** G1 WASD + Spazio (spinta), G2 frecce + Invio, gamepad dal 3° in poi; si entra premendo un tasto *(guessed)*

**Question:** litigarsi un'ombra a spintoni è divertente per 5 round di fila?

**Hooks:** l'ombra è l'unico posto sicuro, si muove e non basta per tutti.

**Intent:** needs 4 players: bot nei posti vuoti *(provisional)*

## Look and references
- Look: giocattolo in vinile, dalla key art fatta con Gemini (design/ e chat del 2 dic.); prima era cartoon morbido e tondeggiante *(provisional)*: gelati con 1–3 palline che si sciolgono a vista, ognuno col suo colore e un segnalino; spiaggia calda e sabbiosa, ombre blu fredde e nette; segno distintivo: le gocce colorate che ognuno lascia sulla sabbia. Ogni figura disegnata, niente emoji o cerchi piatti.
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
- [x] Arena 3D fissa con sole in movimento, 2 nuvole e un ombrellone come ombre
- [x] Barra di scioglimento visibile sul gelato stesso (palline che calano)
- [x] Spinta con breve ricarica, urti un po' molli e comici
- [x] Entra-premendo-un-tasto, bot nei posti vuoti
- [x] Round brevi, scritta dell'obiettivo, classifica, momento del vincitore
- [x] Aiuto a chi è ultimo
- [x] Comandi touch per G1 sul telefono
- [x] Pulsanti a schermo per pausa (menu Riprendi / Esci al titolo) e schermo intero
- [x] Impatti più sentiti: fermo-immagine, scossa, codette, sudore, suoni nuovi
- [x] Schermo intero a qualsiasi proporzione (F o primo tocco)
- [x] Secondo minigioco: Palloncino (passalo con una spinta prima che scoppi; chi lo tiene troppo vola via), round alternati
- [x] Menu opzioni: round da vincere, minigiochi, bot, volume (salvati nel browser)
- [x] Cast di 6 personaggi (Gelato, Granchio, Pinguino, Cocco, Paperella, Polpo) scelti prima della partita, casuali per i bot
- [x] Palloncino ribilanciato: chi lo tiene è più veloce, si passa anche al contatto
- [x] Look dalla key art di Gemini: isola giocattolo gialla con bordo spesso, mare turchese con alone chiaro, onde stilizzate, nuvola gonfia, ombrellone a spicchi, stelle marine e conchiglie
- [x] Gelato: modello Hunyuan 3D dalla concept art di Gemini, ricolorato per giocatore (fragola, menta, limone, mirtillo); al sole si affloscia. Il gelato costruito a forme è stato tolto *(you said: "cancella il tuo gelato lascia solo questo di hunyuan")*
- [x] Granchio blu con occhiali da sole; nuovo Coccodrillo con cappello di paglia (7 personaggi)
- [x] Terzo minigioco: Castelli di sabbia a squadre (2 contro 2 dalla classifica, secchielli al centro, lancia o scava il castello avversario), i round girano sui tre giochi *(you said: "e se invece lo rendessimo a squadre?")*
- [x] Movimento da giocattolo morbido per tutto il cast: la parte alta segue a molla, saltello a ogni passo, respiro da fermi
- [x] Arti animati per i personaggi a forme (granchio, pinguino, paperella, polpo, cocco): passi, chele, ali, tentacoli e gesti per spinta, vittoria, stordimento, secchiello, scavo *(you said: "molto meglio, bravissimo")*
- [x] Arti per i modelli Hunyuan (gelato: braccine e piedini; coccodrillo: braccia, gambe e coda) con uno scheletro fatto nel codice dalla sagoma del modello *(you said: "va bene cosi grazie mille")*
- [x] Quarto minigioco: Onde (tasto azione = salto; basse si saltano, alte si scansano dalla striscia blu, atterrare sugli altri li schiaccia; 3 palline, l'ultimo sull'isola vince); le onde salgono sulla riva seguendo il bordo *(you said: "onde mi piace tantissimo")*
- [x] Onde in stile giocattolo dai riferimenti Gemini (design/riferimento-onde-*.jpeg): gelatina turchese lucida a ricciolo, schiuma a bolle, gocce; ondeggiano come gelatina *(you said: "sì tieni la grafica")*
- [x] Onde: schianto (in aria premi di nuovo: piombi giù, l'anello di sabbia spinge via e frastorna chi è vicino) *(you said: "vai con l'atterraggio pesante" · "vai")*
- [x] Il Lungomare al posto del menu: scenografia di Gemini (design/riferimento-lungomare.png) vista di lato, i giocatori (senza bot) camminano sulla passerella ed entrano nelle cabine; si parte quando tutti sono nella stessa; chiosco Opzioni, barca per la Foresta (presto), coppe vinte sotto le porte *(you said: "la amo così, rendimela giocabile" · "mi piace tutto")*
- [x] Caratteri: Fredoka per tutto, Luckiest Guy per titoli e messaggi grandi; targhe delle cabine con icone dipinte (ritagliate da una seconda immagine Gemini) e nome grande quando ti avvicini *(you said: "Fredoka, e Luckiest Guy per i titoli" · "sì tieni tutto")*
- [x] Pinguino: modello Hunyuan col salvagente, con ali e piedi animati *(you said: "sì tieni tutto")*
- [x] Il pubblico dello show attorno all'arena: mare e tribune dipinti da Gemini (design/riferimento-tribune-larga.jpg, 21:9 per i telefoni lunghi) proiettati sul piano dell'acqua, spettatori ritagliati da una seconda immagine (design/riferimento-pubblico.jpg) seduti sulle panche *(you said: "vai")*; ridono a chi cade in acqua o viene schiacciato, "ooooh" a chi è fuori, applausi al round, boato alla vittoria, "uuuh" negli ultimi 5 s dei Castelli; mai due reazioni piccole di fila (`crowdGap`) *(you said: "scegli tu, mi va bene come hai suggerito")*
- [x] Lungomare: la ringhiera davanti (pali, corde, salvagenti) ritagliata dal dipinto e ridisegnata sopra i personaggi, che ci passano dietro *(you said: "facciamo le rifiniture")*
- [x] Il Gorgo commenta le partite: ritratto sotto i punteggi con le sue facce e un fumetto (inizio del gioco, tuffi, schiacciate, eliminati, ultimi secondi, round, vittoria), in lingua-Gorgo; una battuta più grossa parla sopra una più piccola *(you said: "e dopo il gorgo che commenta")*
- [x] Scelta del mondo nello studio: una palla di neve per mondo sui sei piedistalli (Isola aperta; Foresta, Neve, Deserto, Dolcelandia, Abissi con lucchetto e "Presto!"); palle dipinte da Gemini (design/riferimento-palle.jpg) *(you said: "andiamo avanti?")*
- [x] La Foresta (secondo mondo): si apre vincendo la Sfida dell'Isola (con un giocatore vero); il Sentiero del bosco (design/sentiero-foresta.jpg) con quattro casette, la Sfida della Foresta nel grande albero e il ponte per tornare all'Isola; vincendo la Sfida della Foresta i suoi abitanti diventano giocabili ovunque *(you said: "Foresta!", "Vinci all'Isola")*
  - Pioggia di pigne: le pigne cadono (l'ombra avvisa), ogni colpo costa una pallina, vince l'ultimo in piedi
  - Un, due, tre… Gufo!: corsa verso il gufo sul ceppo a destra; chi si muove mentre guarda torna alla partenza
  - Lucciole: di notte, si riempie il barattolo; una spinta o il ruscello ne fanno scappare metà; vince il più pieno in 45 s
  - Miele e api: chi tiene il miele fa punti, lo sciame lo punge e il vaso vola via; una spinta lo ruba; primo a 15 s
  - Abitanti: riccio, gufo, scoiattolo, volpe, rana, lumaca (provvisori fatti di forme, in attesa dei modelli Hunyuan); nella Foresta i bot sono abitanti della Foresta

## Storia
*(you said: "magari tutti i personaggi vengono portati via dal proprio mondo per fare questi giochi" · "anche il game show è bello… magari ci puoi mettere il presentatore" · "squagliatela come nome del gioco" · "vai, andiamo avanti così")*

**Titolo:** SQUAGLIATELA! (prima: Squagliati). "Squagliarsela" = svignarsela: è quello che vogliono i concorrenti, ed è il tormentone del presentatore: «Vinci… e SQUAGLIATELA!»
**Il Gorgo:** un vortice vivo con gli occhi, il papillon e un microfono. Presenta lo show, commenta le partite. *(provisional: aspetto da fare con Gemini)*
**I mondi:** Isola, Foresta e Neve sono palle di vetro sullo scaffale dello studio, la collezione del Gorgo. Il Gorgo scuote una palla e ne risucchia gli abitanti in studio. Le palle non ancora vinte sono appannate.
**Chi gioca dove** *(you said: "andiamo sull'isola e posso scegliere solo i personaggi dell'isola" · "mi va bene così")*: il Gorgo pesca da una palla alla volta, quindi in ogni mondo si gioca con gli abitanti di quel mondo. Vincendo un mondo i suoi abitanti restano in studio come ex concorrenti e da lì si possono usare in tutti i mondi. Ogni mondo ha 5-6 abitanti. L'intro e lo studio non nominano nessun mondo: lo studio ha piedistalli vuoti, ogni mondo porta la sua palla di vetro.
**Intro (fatta):** 6 vignette Gemini (design/intro/) montate come un piccolo film di ~35 s in src/intro.ts: movimenti di camera, didascalie a macchina da scrivere, neve, SLUUURP!, atterraggio, coriandoli, faccia del Gorgo con l'occhiolino, logo che si accende sull'insegna, musichetta e suoni. Parte la prima volta; "Salta" e "Intro: Rivedi" nelle opzioni.
**L'inizio del gioco:** intro a vignette (30–40 s, saltabile, solo la prima volta; "Rivedi l'intro" nelle opzioni) → lo studio dello show è il titolo: sul palco si entra e si sceglie il personaggio, dallo scaffale si sceglie il mondo → il mondo (per l'Isola il Lungomare) → i minigiochi. Le vecchie schermate del titolo e della scelta sull'isola spariscono.

## Mondi
*(you said: "vorrei un gioco più completo, come crash bash" · "stesso cast con personaggi locali, Isola Foresta Neve va bene")*

**Struttura:** due modi di giocare. In *Avventura* si gioca un mondo alla volta e vincendolo si sblocca il successivo. In *Partita libera* si sceglie tra i minigiochi già sbloccati.
**Cast:** ~~gli stessi 7 personaggi in tutti i mondi~~ → ogni mondo ha i suoi 5-6 abitanti (vedi Storia). L'Isola: gelato, granchio, coccodrillo, polpo, cocco, paperella. Il pinguino passa alla Neve. *(provisional)*
**Il gelato** soffre il sole sull'Isola, nella Foresta soffre meno, sulla Neve è al suo meglio.
**Regola della varietà:** ogni minigioco deve avere un modo di giocare che nessun altro ha.

| # | Mondo | Minigioco | Modo di giocare |
|---|---|---|---|
| 1 | Isola | Ombra contesa ✅ | resistere: stare all'ombra |
| 2 | Isola | Palloncino ✅ | patata bollente |
| 3 | Isola | Castelli di sabbia ✅ | a squadre: raccogliere e consegnare, rubare agli altri |
| 4 | Isola | Onde ✅ | saltare e schivare: basse si saltano, alte si scansano, atterrare sugli altri li stordisce |
| 5 | Foresta | Fiume in canoa | guidare: correnti, tronchi, speronate |
| 6 | Foresta | Gufo ladro | mirare e lanciare: pigne contro chi tiene il bottino |
| 7 | Foresta | Lucciole | al buio: vedi solo vicino alla tua lanterna |
| 8 | Foresta | Picchio | ritmo e memoria: ripeti i colpi del picchio |
| 9 | Neve | Palle di neve | spingere una palla che cresce rotolando e travolgere gli altri |
| 10 | Neve | Slittino | corsa in discesa a ostacoli |
| 11 | Neve | Curling | precisione: lanciarsi sul ghiaccio verso il bersaglio |
| 12 | Neve | Pesca nel ghiaccio | tempismo: tirare su il pesce al momento giusto |

**Personaggi del posto:** Foresta → Riccio, Scoiattolo · Neve → Orsetto polare, Cucciolo di yeti *(provisional)*

**Ordine di costruzione** (un punto a sessione, poi si gioca):
1. Castelli di sabbia
2. Onde
3. ✅ Il Lungomare (prima idea: il Pontile dall'alto, scartato) al posto del menu: una piazzetta sull'acqua da girare coi personaggi, una cabina da spiaggia per minigioco con zerbino (si parte quando tutti gli umani sono sullo stesso zerbino), cabine bloccate con le assi, barchetta per il mondo dopo, bacheca dei trofei; Avventura = la sfida del mondo, Partita libera = la cabina che vuoi *(you said: "e se invece di un menù facessimo una selezione alla crash bash? non proprio uguale" · "vai così")*
4. Arena della Foresta
5. I 4 minigiochi della Foresta
6. Arena della Neve e i suoi 4 minigiochi

## Keep
- il gioco così com'è, nessun momento in particolare *(you said: "Mi piace")*

## Avoid
- Nome, personaggi, grafica, interfaccia e minigiochi di Crash Bash

## Out of scope
- Partite online con amici su altre macchine: needs a server
- Un tabellone di gioco: il piano sono 12 minigiochi in 3 mondi (vedi Mondi), senza tabellone
- Cappelli e costumi da sbloccare: change it after play

## Build order
1. Un match completo di Ombra contesa: 4 gelati, round fino a 3 vittorie, chi si scioglie perde.

---
**Kill condition:** se dopo due giri di ritocchi stare all'ombra è solo aspettare e non litigarsi *(guessed)*

**Who it's for / what they feel:** amici sul divano, la risata di chi ti ruba l'ombra all'ultimo *(guessed)*

**Games you love / don't:** Crash Bash come riferimento di genere *(you said)*
