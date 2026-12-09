// Configurazione dell'app: modifica solo questo file.
window.APP_CONFIG = {
  // ID client OAuth creato su Google Cloud Console (tipo "Applicazione web").
  // Finché resta questo segnaposto l'app parte in "modalità prova" (nessun accesso Google, nessuna mail inviata).
  CLIENT_ID: "18114692352-4ifa31v57tugtb7525n35poop87ip10n.apps.googleusercontent.com",

  // Dominio dell'account aziendale (la parte dopo la @). Solo questi account potranno accedere.
  ALLOWED_DOMAIN: "coopwn.it",

  // Nome mostrato nell'app e nelle mail.
  ORG_NAME: "Why Not Cooperativa Sociale",

  // Stati d'animo che fanno partire la segnalazione alla tutor.
  // Valori possibili: "ottimo", "bene", "cosi", "triste", "arrabbiato"
  ALERT_MOODS: ["cosi", "triste", "arrabbiato"]
};
