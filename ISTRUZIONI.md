# Diario di tirocinio – istruzioni

App per smartphone (Android e iPhone) in cui il/la tirocinante:

- accede con l'account Google aziendale e indica l'email della tutor;
- registra ogni giorno le attività svolte (orari e descrizione, con totale ore);
- sceglie una faccina per il proprio stato di benessere e scrive delle note;
- vede il mese in un calendario con le faccine di ogni giornata.

Ogni giornata salvata diventa un evento "Tirocinio" (tutto il giorno, colorato secondo l'umore) nel **Google Calendar** dell'account aziendale, così i dati restano anche cambiando telefono.
Se la faccina scelta è **Così così, Triste o Arrabbiato**, al salvataggio parte in automatico una **mail alla tutor**, inviata dal Gmail aziendale del/della tirocinante, con data, stato, note e attività. La mail parte una sola volta per giornata e stato d'animo.

L'app è una *Progressive Web App* (PWA): non passa dagli store, si installa dal browser con "Aggiungi alla schermata Home" e si apre a schermo intero come un'app normale.

---

## Parte 1 – Configurazione (una volta sola, a cura della cooperativa)

Servono: un account Google Workspace della cooperativa e un account GitHub gratuito (o un altro spazio web con HTTPS).

### 1. Pubblicare i file online (GitHub Pages, gratuito)

1. Vai su https://github.com, accedi e crea un nuovo repository pubblico chiamato `diario-tirocinio`.
2. Clicca **Add file → Upload files** e trascina tutto il contenuto della cartella `diario-tirocinio` (`index.html`, `app.js`, `config.js`, `sw.js`, `manifest.webmanifest` e le cartelle `icons`, `assets` e `fonts`). Conferma con **Commit changes**.
3. Vai in **Settings → Pages**, alla voce *Branch* scegli `main` e cartella `/ (root)`, poi **Save**.
4. Dopo un paio di minuti l'app è all'indirizzo `https://NOMEUTENTE.github.io/diario-tirocinio/`. Segnatelo: serve nei passi seguenti.

### 2. Creare l'accesso Google (Google Cloud Console)

Da fare con un account della cooperativa:

1. Vai su https://console.cloud.google.com e crea un nuovo progetto (es. "Diario tirocinio").
2. **API e servizi → Libreria**: cerca e abilita **Gmail API** e **Google Calendar API**.
3. **API e servizi → Schermata consenso OAuth** (o *Google Auth Platform → Branding/Pubblico*):
   - Tipo utente: **Interno** (solo gli account della cooperativa possono accedere, e non serve la verifica di Google).
   - Nome app: "Diario di tirocinio", email di supporto: un indirizzo della cooperativa.
   - Ambiti (*Data access*): aggiungi `gmail.send`, `calendar.events`, `openid`, `email`, `profile`.
4. **API e servizi → Credenziali → Crea credenziali → ID client OAuth**:
   - Tipo di applicazione: **Applicazione web**.
   - *Origini JavaScript autorizzate*: `https://NOMEUTENTE.github.io`
   - *URI di reindirizzamento autorizzati*: `https://NOMEUTENTE.github.io/diario-tirocinio/` (con la barra finale, identico all'indirizzo dell'app).
   - Crea e copia l'**ID client** (finisce con `.apps.googleusercontent.com`).

> Se l'amministratore di Google Workspace ha limitato le app di terze parti, deve consentire questa app in **Console di amministrazione → Sicurezza → Controlli API → Accesso app di terze parti**, cercandola per ID client e impostandola come "Attendibile".

### 3. Inserire i dati in `config.js`

Su GitHub apri `config.js`, clicca la matita ✏️ e compila:

```js
CLIENT_ID: "123456-abcdef.apps.googleusercontent.com",  // l'ID client copiato
ALLOWED_DOMAIN: "coopwn.it",                            // dominio delle email aziendali (già impostato)
ORG_NAME: "Cooperativa Nome",
ALERT_MOODS: ["cosi", "triste", "arrabbiato"]           // faccine che avvisano la tutor
```

Salva con **Commit changes**. Finché `CLIENT_ID` non è compilato, l'app parte in **modalità prova** (nessun accesso Google, nessuna mail inviata) ed è utile per farla vedere.

Ogni volta che modifichi i file, aumenta il numero di versione in `sw.js` (`diario-tirocinio-v1` → `v2`) così i telefoni scaricano l'aggiornamento.

---

## Parte 2 – Installare l'app sullo smartphone

Invia al/alla tirocinante il link `https://NOMEUTENTE.github.io/diario-tirocinio/`.

### Android (Chrome)

1. Apri il link con **Chrome**.
2. Tocca il menu **⋮** in alto a destra.
3. Tocca **Installa app** (oppure **Aggiungi a schermata Home → Installa**).
4. L'icona gialla con la faccina "Tirocinio" compare tra le app e nella schermata Home.

### iPhone / iPad (Safari)

1. Apri il link con **Safari**.
2. Tocca il pulsante **Condividi** (quadrato con la freccia verso l'alto) in basso.
3. Scorri e tocca **Aggiungi alla schermata Home** (se non lo vedi: *Modifica azioni* in fondo all'elenco).
4. Lascia il nome "Tirocinio" e tocca **Aggiungi**.

Da iOS 16.4 funziona anche da Chrome per iPhone, con lo stesso menu Condividi.

### Primo accesso

1. Apri l'app dall'icona.
2. Scrivi l'**email della tutor aziendale**.
3. Tocca **Accedi con Google**, scegli l'account aziendale e consenti i permessi richiesti (invio email e calendario).
4. L'email della tutor si può cambiare in seguito dalla scheda **Profilo**.

L'accesso dura circa un'ora: quando scade, al salvataggio successivo l'app torna un istante sulla pagina Google e riprende da sola. Le modifiche non ancora salvate restano sul telefono.

---

## Uso quotidiano

1. Scheda **Oggi**: tocca la faccina della giornata e scrivi le note.
2. Aggiungi le attività con orario di inizio, fine e descrizione.
3. Tocca **Salva la giornata**. Se la faccina è negativa, la tutor riceve subito la mail di segnalazione (l'app lo avvisa prima del salvataggio).
4. Scheda **Calendario**: vedi il mese con le faccine, i giorni registrati e le ore totali; tocca un giorno per rivederlo o completarlo.

## Grafica

L'interfaccia segue il design system di Why Not Cooperativa Sociale: Blu `#2378a2` per i titoli, Nero `#0c1c27` per il testo, Arancione `#ff8a00` per sottotitoli ed evidenze, Verdino `#80d7a2` per i riempimenti (attività, calendario, riepiloghi). I titoli usano DM Sans Bold e il testo Sofia Pro Soft Medium. Logo e icona dell'app vengono dal logo della cooperativa.

Il file del carattere Sofia Pro Soft (`fonts/SofiaProSoftMed.otf`) è la versione **DEMO** di Fontspring, quella presente nel design system. Prima di distribuire l'app conviene acquistare la licenza web del carattere e sostituire il file con lo stesso nome. In alternativa si può togliere: l'app userà DM Sans anche per il testo.

## Privacy

- I dati stanno solo nel Google Calendar dell'account aziendale del/della tirocinante e, in copia, sul suo telefono. Non c'è nessun server esterno.
- Gli eventi "Tirocinio" sono visibili solo a chi già vede il calendario personale dell'account.
- La mail alla tutor parte dalla casella Gmail aziendale del/della tirocinante e resta nella sua posta inviata.
- "Esci" (scheda Profilo) revoca l'accesso e cancella i dati dal telefono.
