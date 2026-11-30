// js/etichette.js — fonte unica delle etichette, condivisa da responsabile.html, operatore.html e ufficio.html.
//
// 1) Etichette di CONFIGURAZIONE (tipi prodotto, attributi con le loro opzioni, priorità con colore e peso):
//    lette dal database (RPC config_catalogo) e mai scritte nel codice. Un valore sconosciuto/storico
//    si mostra così com'è, mai un testo inventato.
// 2) Etichette degli STATI DI SISTEMA (stato ordine / fase / richiesta, azioni del registro): enumerazioni
//    chiuse del database, tutte qui, con testi coerenti fra le tre app.
//
// Script classico (come js/config.js): espone l'oggetto globale `Etichette`.
const Etichette = (() => {
  // Palette semantica dei colori di priorità: la configurazione salva solo la chiave,
  // il tema (chiaro/scuro) risolve i token CSS.
  const PALETTE = {
    neutro:  { etichetta: 'Neutro',   bg: 'var(--fill)',         ink: 'var(--ink-2)' },
    verde:   { etichetta: 'Verde',    bg: 'var(--ok-soft)',      ink: 'var(--ok-ink)' },
    azzurro: { etichetta: 'Azzurro',  bg: 'var(--info-soft)',    ink: 'var(--info-ink)' },
    arancio: { etichetta: 'Arancio',  bg: 'var(--urgente-bg)',   ink: 'var(--urgente-ink)' },
    giallo:  { etichetta: 'Giallo',   bg: 'var(--warn-soft)',    ink: 'var(--warn-ink)' },
    rosso:   { etichetta: 'Rosso',    bg: 'var(--alert-soft)',   ink: 'var(--alert-ink)' },
    viola:   { etichetta: 'Viola',    bg: 'var(--violet-soft)',  ink: 'var(--violet-ink)' },
    indaco:  { etichetta: 'Indaco',   bg: 'var(--indigo-soft)',  ink: 'var(--indigo-ink)' },
  };

  const STATI_ORDINE = { aperto: 'Aperto', sospeso: 'Sospeso', spedito: 'Spedito', attesa_spedizione: 'In attesa corriere' };
  const STATI_FASE = { disponibile: 'Disponibile', in_corso: 'In corso', in_attesa: 'In attesa', completata: 'Completata',
                       non_applicabile: 'Non applicabile', bloccata: 'Bloccata', assente: 'Assente', in_attesa_cliente: 'Attende il cliente' };
  // Piano del giorno: motivi per cui una voce esce dal piano e origine delle voci (enumerazioni chiuse del database)
  const MOTIVI_USCITA_PIANO = { responsabile: 'Tolta da te', non_piu_applicabile: 'Non più applicabile', ordine_non_attivo: 'Ordine non più attivo',
                                macchina_non_disponibile: 'Macchina non disponibile', dipendenza_non_soddisfatta: 'In attesa di una fase precedente',
                                sostituita_arrivo: 'Lasciato il posto a una fase sbloccata da un arrivo' };
  const ORIGINI_VOCE_PIANO = { riempimento: 'riempimento', ricalcolo: 'aggiunta in giornata', responsabile: 'aggiunta a mano' };
  // Motivo per cui una voce è entrata nel piano oltre la capacità (valori del database: piano_giorno_voci.motivo_ingresso)
  const MOTIVI_INGRESSO_PIANO = { stessa_fase: 'Aggiunta perché si sta già facendo la stessa fase' };
  // Tipo di fase (valori del database: standard / conferma_ricezione / spedizione_esterna): [valore, etichetta, spiegazione]
  // Fase automatica da dispositivo (manipolatore): testi per responsabile, operatore e ufficio
  const FASE_AUTOMATICA = {
    tipo: 'automatica_dispositivo', tag: 'Automatica', apreFinestra: 'apre finestra',
    daDispositivo: nome => 'da dispositivo: ' + nome,
    dispositivoDisattivato: 'dispositivo disattivato',
    anteprima: { nonRilevabile: 'Non rilevabile', notaNonRilevabile: ' (ordine già avanzato: la fase nasce «non rilevata»)', rigaNonRilevabile: 'non rilevabile' },
    config: {
      dispositivo: 'Dispositivo', dispositivoScegli: 'Scegli il dispositivo…', faseApertura: 'Fase che apre la finestra', faseAperturaScegli: 'Scegli la fase…',
      faseAperturaSpiega: 'Quando l’operatore preme «Inizia» su questa fase si apre la finestra in cui il dispositivo può completare la fase automatica.',
      finestra: 'Durata della finestra (minuti)', carico: 'Carico minimo (kg)', caricoSpiega: 'Sotto questo carico il sollevamento viene registrato ma non completa la fase.',
      blocca: 'Blocca la chiusura dell’ordine', bloccaSpiega: 'Spento: se il sollevamento non viene rilevato l’ordine si chiude lo stesso (la fase resta «non rilevata»). Acceso: l’ordine aspetta che la fase sia completata dal dispositivo o dal responsabile.',
      nessunDispositivo: 'Nessun dispositivo di campo: creane uno in Macchine ▸ Dispositivi di campo.',
      tempoSpiega: 'Fase automatica: non occupa tempo in officina e non conta nella capacità del giorno.',
      macchineSpiega: 'Fase automatica: nessuna macchina.',
      errori: {
        automatica_dati_mancanti: 'Scegli il dispositivo, la fase che apre la finestra, la durata e il carico minimo.',
        automatica_apertura_duplicata: 'Questa fase apre già la finestra di un’altra fase automatica.',
        automatica_apertura_non_standard: 'La fase che apre la finestra deve essere una fase interna normale (né automatica né esterna).',
        automatica_e_fase_di_apertura: 'Questa fase apre la finestra di un’altra fase automatica: non può diventare automatica.',
        fase_apertura_non_standard: 'Questa fase apre la finestra di una fase automatica: deve restare una fase interna.',
        fase_apertura_non_valida: 'La fase che apre la finestra non è valida.',
        dispositivo_non_valido: 'Il dispositivo scelto non è valido.',
        automatica_gruppo_non_ammesso: 'Una fase automatica non può avere la spedizione unica.',
        automatica_opzione_non_ammessa: 'Una fase automatica non può essere riempitiva, a più pressate, abbinata o avere il tempo dalle lavorazioni CNC.',
        dipendenza_da_fase_automatica: 'Nessuna fase può aspettare una fase automatica che non blocca la chiusura dell’ordine: accendi «Blocca la chiusura dell’ordine» o togli la dipendenza.',
        modo_automatico_non_valido: 'Il modo della fase automatica non è valido.',
        dispositivo_tipo_non_coerente: 'Il dispositivo scelto non è del tipo giusto per questo modo.',
        contapezzi_deve_bloccare_chiusura: 'La fase conta pezzi blocca sempre la chiusura dell’ordine.',
        blocca_chiusura_non_valido: 'Il blocco della chiusura si imposta solo sulle fasi automatiche.',
        finestra_minuti_non_valida: 'La durata della finestra deve essere tra 1 e 120 minuti.',
        carico_minimo_non_valido: 'Il carico minimo deve essere tra 0 e 1000 kg.',
      },
    },
    // Fase automatica nel dettaglio ordine del responsabile
    origine: { dispositivo: 'dal manipolatore', manuale_responsabile: 'chiusa a mano', non_rilevato: 'non rilevata' },
    chiudiAMano: 'Chiudi a mano', chiudiAManoConferma: 'Chiudere a mano questa fase? Verrà segnata come completata dal responsabile, senza il dato del manipolatore.',
    // Operatore: card e messaggi (mai tempi, durate, scadenze)
    operatore: {
      siCompleta: 'Si completa dal manipolatore', inAttesa: 'In attesa del sollevamento', premiInizia: nome => 'Premi Inizia su ' + nome,
      rilevata: kg => 'Rilevata' + (kg != null && kg !== '' ? ' · ' + kg + ' kg' : ''), chiusaResp: 'Chiusa dal responsabile', nonRilevata: 'Non rilevata',
      nonRilevataFinora: 'Non rilevata finora: la chiude il responsabile', dispositivoOff: 'Il manipolatore è disattivato: la fase la chiude il responsabile',
      inizia: 'Inizia', riapri: 'Riapri finestra', annulla: 'Annulla inizio', completata: '✓ Completata',
      annullaConferma: 'Annullare l’inizio? La finestra del manipolatore si chiude.',
      serveConnessione: 'Serve la connessione: la finestra del manipolatore parte dal server',
      iniziata: 'Finestra del manipolatore aperta', annullata: 'Inizio annullato', segnoApre: 'Apre la finestra del manipolatore',
      errori: {
        sessione_non_valida: 'Sessione scaduta, effettua di nuovo l’accesso', accesso_sola_lettura: 'Account in sola lettura, operazione non consentita',
        fase_non_trovata: 'Fase non trovata', ordine_non_trovato: 'Ordine non trovato', ordine_non_aperto: 'L’ordine non è aperto',
        stato_non_valido: 'La fase non è nello stato giusto',
        inizio_non_previsto: 'Questa fase non apre nessuna finestra, oppure il sollevamento è già stato chiuso',
        dispositivo_non_attivo: 'Il manipolatore è disattivato: contatta il responsabile',
        si_completa_dal_manipolatore: 'Questa fase si completa dal manipolatore',
      },
    },
    // Dispositivi di campo (responsabile)
    dispositivi: {
      titolo: 'Dispositivi di campo', spiega: 'Macchine che comunicano da sole con l’app, come il manipolatore. Ognuno ha un codice (non è un PIN) che si copia nello script del dispositivo.',
      nuovo: 'Nuovo dispositivo', modifica: 'Modifica', salva: 'Salva', annulla: 'Annulla', nessuno: 'Nessun dispositivo di campo.',
      mai: 'mai', contatto: 'ultimo contatto', contatore: 'ultimo contatore', finestra: 'finestra aperta', nessunaFinestra: 'nessuna finestra aperta',
      silenzio: min => 'Attivo ma senza contatti da più di ' + min + ' minuti', attivo: 'Attivo', disattivo: 'Disattivato',
      nome: 'Nome', tolleranza: 'Tolleranza (secondi)', soglia: 'Soglia di azzeramento del contatore', soglia2: 'Quando il contatore scende di più di questo valore si considera azzerato.',
      generaCodice: 'Genera codice', codicePresente: 'Codice generato il ', codiceAssente: 'Nessun codice generato',
      generaConferma: 'Generare un nuovo codice? Il codice attuale smette di funzionare subito e lo script del dispositivo va aggiornato.',
      codiceTitolo: 'Codice del dispositivo', codiceAvviso: 'Copialo ora: non sarà più mostrato.', copia: 'Copia', copiato: 'Codice copiato', chiudi: 'Chiudi',
      log: 'Eventi del dispositivo', logQuanti: 'Ultimi', logEsito: 'Esito', logTutti: 'Tutti gli esiti', logVuoto: 'Nessun evento.',
      colonne: { quando: 'Data e ora', contatore: 'Contatore', carico: 'Carico (kg)', esito: 'Esito', ordine: 'Ordine', fase: 'Fase' },
      esiti: { assegnato: 'Assegnato', assegnato_multiplo: 'Assegnato (più sollevamenti)', sotto_soglia: 'Sotto soglia', nessuna_finestra: 'Nessuna finestra aperta',
               duplicato: 'Duplicato', fuori_ordine: 'Fuori ordine', contatore_indietro: 'Contatore azzerato', fase_gia_chiusa: 'Fase già chiusa', non_completabile: 'Non completabile', avanzamento: 'Avanzamento', completato: 'Completato', ignorato: 'Ignorato', comando_non_valido: 'Comando non valido' },
      errori: { nome_duplicato: 'Esiste già un dispositivo con questo nome.', nome_obbligatorio: 'Il nome è obbligatorio.', nome_non_valido: 'Il nome deve avere da 1 a 60 caratteri.', soglia_non_valida: 'La soglia di azzeramento deve essere un numero intero da 1 a 100000.', tolleranza_non_valida: 'La tolleranza deve essere un numero intero di secondi da 0 a 120.', dispositivo_non_trovato: 'Dispositivo non trovato.', dati_non_validi: 'Dati non validi.', non_autorizzato: 'Operazione non consentita.' },
    },
    // Tempi delle fasi che aprono una finestra (KPI)
    kpi: { titolo: 'Fasi con avvio', spiega: 'Tempo tra «Inizia» e il completamento, per fase e macchina. Solo le fasi con un Inizia registrato; mai per persona.', fase: 'Fase', macchina: 'Macchina', numero: 'Numero', mediana: 'Mediana (min)', media: 'Media (min)', vuoto: 'Nessun dato nel periodo.' },
  };
  // Dispositivo «conta pezzi» (es. levigabordi): la commessa si invia dalla pagina operatore, la macchina restituisce i pezzi fatti
  const CONTAPEZZI = {
    tag: 'Conta pezzi',
    modo: 'Modo', modoFinestra: 'Finestra di sollevamento', modoContapezzi: 'Conta pezzi',
    modoSpiega: {
      finestra_sollevamento: 'Si completa quando il dispositivo rileva un sollevamento nella finestra aperta da un’altra fase.',
      contapezzi: 'La commessa si invia alla macchina dalla pagina operatore; la fase si chiude da sola quando la macchina ha fatto tutti i pezzi.',
    },
    tipoDispositivo: 'Tipo', tipoManipolatore: 'Manipolatore (finestra di sollevamento)', tipoContapezzi: 'Conta pezzi',
    tipoNonModificabile: 'Il tipo non si può cambiare dopo la creazione.',
    attributoLati: 'Attributo dell’ordine con i lati per pezzo', attributoLatiNessuno: '— nessuno (solo valore predefinito) —',
    latiDefault: 'Lati per pezzo predefiniti', latiDefaultSpiega: 'Usati quando l’ordine non ha l’attributo, o ha un valore non valido (1–20).',
    bloccaSempre: 'La fase conta pezzi blocca sempre la chiusura dell’ordine: le fasi successive possono dipenderne.',
    dispositivoConta: 'Dispositivo conta pezzi',
    pezzi: (f, t) => f + ' / ' + t + ' pezzi',
    automaticaPezzi: (f, t) => 'Automatica — ' + f + ' / ' + t + ' pezzi',
    stati: { in_coda: 'In coda', preso: 'Inviata alla macchina', eseguito: 'Caricata in macchina', errore: 'Errore', annullato: 'Annullata' },
    invia: nome => 'Invia a ' + nome,
    inviaConferma: (nome, codice, pezzi, lati) => ['Inviare a ' + nome + '?', '', 'Commessa: ' + codice, 'Pezzi da fare: ' + pezzi, 'Lati per pezzo: ' + lati].join('\n'),
    inviata: 'Commessa inviata', serveConnessione: 'Serve la connessione: la commessa parte dal server',
    macchinaOccupata: 'La macchina sta ricevendo un’altra commessa', dispositivoOff: 'Macchina disattivata: contatta il responsabile',
    nessunaCommessa: 'Nessuna commessa pronta per questa macchina.', caricamento: 'Caricamento…', tab: 'Macchina',
    oper: {
      errori: {
        comando_in_corso: 'La macchina sta ancora ricevendo un’altra commessa.',
        codice_non_valido: 'Il codice dell’ordine non è ammesso dalla macchina (massimo 30 caratteri: lettere, numeri, spazio . / _ -). Avvisa il responsabile.',
        lati_non_disponibili: 'Il numero di lati non è configurato per questo ordine. Avvisa il responsabile.',
        nessun_pezzo_da_fare: 'Non restano pezzi da fare.', quantita_non_valida: 'La quantità dell’ordine non è valida.',
        dispositivo_non_attivo: 'La macchina è disattivata: contatta il responsabile.', fase_bloccata_da_dipendenza: 'Prima vanno completate le fasi precedenti.',
        stato_non_valido: 'La fase non è nello stato giusto.', ordine_non_aperto: 'L’ordine non è aperto.', ordine_non_trovato: 'Ordine non trovato.',
        fase_non_contapezzi: 'Questa fase non si invia alla macchina.', sessione_non_valida: 'Sessione scaduta, effettua di nuovo l’accesso',
        accesso_sola_lettura: 'Account in sola lettura, operazione non consentita',
      },
    },
    resp: {
      invia: nome => 'Invia a ' + nome, chiudiAMano: 'Chiudi a mano', stato: 'Ultimo invio', mai: 'nessun invio',
      comandi: 'Ultimi comandi', annulla: 'Annulla', annullaConferma: 'Annullare questo comando?', nessunComando: 'Nessun comando.',
      annullato: 'Comando annullato', colonne: { quando: 'Data e ora', codice: 'Codice', pezzi: 'Pezzi', lati: 'Lati', stato: 'Stato', da: 'Inviato da', esito: 'Esito' },
      da: { operatore: 'operatore', responsabile: 'responsabile' },
      errori: {
        tipo_non_valido: 'Tipo di dispositivo non valido.', tipo_non_modificabile: 'Il tipo non si può cambiare dopo la creazione.',
        parametri_solo_contapezzi: 'L’attributo dei lati e i lati predefiniti valgono solo per i dispositivi conta pezzi.',
        attributo_lati_non_valido: 'L’attributo scelto non esiste.', lati_default_non_valido: 'I lati predefiniti devono essere un numero intero da 1 a 20.',
        comando_non_trovato: 'Comando non trovato.', comando_non_annullabile: 'Il comando è già stato preso dalla macchina da poco: si può annullare solo dopo il tempo di attesa.',
      },
    },
  };
  const TIPI_GESTIONE_FASE = [
    ['standard', 'Interna', 'Lavorata in officina. Usa tempo e macchine.'],
    ['automatica_dispositivo', 'Automatica (dispositivo)', 'Si completa da sola quando il dispositivo rileva un sollevamento nella finestra aperta da un’altra fase.'],
    ['conferma_ricezione', 'Arrivo da fuori', 'Si chiude confermando che il materiale è arrivato.'],
    ['spedizione_esterna', 'Lavorazione esterna', 'Si spedisce e si conferma il rientro. Non usa tempo interno.'],
  ];
  // Macchine: stati (valori del database) e tempo macchina per fase (quanto la macchina resta occupata rispetto al tempo di riferimento).
  // I valori offerti sono qui; un valore salvato diverso si mostra comunque (`fattoreTempoEtichetta`).
  const STATI_MACCHINA = [['attiva', 'Attiva'], ['manutenzione', 'In manutenzione'], ['fuori_uso', 'Fuori uso']];
  const FATTORI_TEMPO_MACCHINA = [[1, 'tempo normale'], [1.5, 'tempo ×1,5'], [2, 'tempo ×2'], [3, 'tempo ×3']];
  const fattoreTempoEtichetta = f => (FATTORI_TEMPO_MACCHINA.find(x => x[0] === Number(f)) || [0, 'tempo ×' + String(Number(f)).replace('.', ',')])[1];
  const STATI_RICHIESTA = { in_attesa: 'In attesa', approvata: 'Approvata', rifiutata: 'Non approvata', annullata: 'Annullata' };
  const AZIONI_LOG = {
    ordine_creato: 'Ordine creato', ordine_modificato: 'Ordine modificato', ordine_sospeso: 'Ordine sospeso',
    ordine_riattivato: 'Ordine riattivato', ordine_spedito: 'Ordine spedito', ordine_archiviato: 'Ordine archiviato',
    fase_iniziata: 'Fase iniziata', fase_completata: 'Fase completata', fase_riassegnata: 'Fase riassegnata',
    fase_messa_in_attesa: 'Fase messa in attesa', fase_ripresa: 'Fase ripresa', fase_confermata_ricezione: 'Ricezione confermata',
    fase_annullata: 'Fase annullata', fase_riaperta: 'Fase riaperta', fase_eliminata: 'Fase eliminata',
    fase_pausa_automatica: 'Pausa automatica a fine turno', pressata_registrata: 'Pressata registrata', nc_segnalata: 'Non conformità segnalata', nc_chiusa: 'Non conformità chiusa',
  };

  // ── Consegna dell'ordine (da spedire / ritira / da avvisare) e "quando si fa" una fase ──
  const MODALITA_CONSEGNA = [['da_spedire', 'Da spedire'], ['ritira', 'Ritira il cliente'], ['da_avvisare', 'Da avvisare']];
  const modalitaConsegna = m => (MODALITA_CONSEGNA.find(x => x[0] === m) || [m, vuotoTesto(m)])[1];
  function vuotoTesto(v) { return (v === null || v === undefined || v === '') ? '—' : v; }
  // Casi in cui si fa una fase (fasi.solo_per_consegna): nessuna scelta = sempre
  const QUANDO_SI_FA = [['da_spedire', 'Da spedire'], ['ritira', 'Ritira il cliente'], ['avvisare_con_pedana', 'Da avvisare, se vuole la pedana']];
  const QUANDO_SI_FA_TESTI = {
    titolo: 'Quando si fa',
    spiega: 'Togli la spunta dai casi in cui questa fase non serve. Con tutte le spunte la fase si fa sempre. Per gli ordini «Da avvisare» la fase aspetta la risposta del cliente: se vuole la pedana entra nel piano, se ritira senza pedana non si fa.',
    almenoUno: 'Lascia almeno un caso.',
  };
  const ritiraOrdine = o => !!o && (o.modalita_consegna === 'ritira' || (o.modalita_consegna === 'da_avvisare' && o.risposta_cliente_consegna === 'senza_pedana'));
  // Stato dell'avviso al cliente, per le schede e gli elenchi del responsabile (data e ora senza secondi)
  const _dataOra = iso => { if (!iso) return ''; const d = new Date(iso); return d.getDate() + '/' + (d.getMonth() + 1) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  function statoAvviso(o, avvisatoDaNome) {
    if (!o || o.modalita_consegna !== 'da_avvisare') return '';
    if (o.risposta_cliente_consegna === 'con_pedana') return 'Il cliente vuole la pedana';
    if (o.risposta_cliente_consegna === 'senza_pedana') return 'Il cliente ritira senza pedana';
    if (o.avvisato_il) return 'Avvisato il ' + _dataOra(o.avvisato_il) + (avvisatoDaNome ? ' da ' + avvisatoDaNome : '') + ', aspetta risposta';
    return 'Non ancora avvisato';
  }
  // App operatore: solo la modalità, mai date né tempi
  function consegnaOperatore(o) {
    if (!o) return '';
    if (o.modalita_consegna === 'ritira') return 'Ritira il cliente';
    if (o.modalita_consegna === 'da_avvisare') return o.risposta_cliente_consegna === 'con_pedana' ? 'Pedana richiesta dal cliente' : o.risposta_cliente_consegna === 'senza_pedana' ? 'Ritira il cliente (senza pedana)' : 'Cliente da avvisare';
    return 'Da spedire';
  }
  // Pronto per il ritiro / Ritirato: stesso stato del database, cambia solo il testo
  function statoOrdineConsegna(stato, o) {
    if (ritiraOrdine(o) && stato === 'attesa_spedizione') return 'Pronto per il ritiro';
    if (ritiraOrdine(o) && stato === 'spedito') return 'Ritirato';
    return STATI_ORDINE[stato] || vuoto(stato);
  }
  // Da quando un ordine pronto aspetta di essere spedito: data (GG/MM) e giorni di calendario nel fuso locale
  function attesaSpedizione(o, adesso) {
    if (!o || o.stato !== 'attesa_spedizione' || !o.completato_il) return '';
    const d = new Date(o.completato_il);
    if (isNaN(d)) return '';
    const data = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
    const oggi = adesso || new Date();
    const giorni = Math.round((new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
    const testo = 'Pronto per la spedizione dal ' + data;
    if (giorni < 0) return testo;
    return testo + ' · ' + (giorni === 0 ? 'da oggi' : giorni === 1 ? 'da 1 giorno' : 'da ' + giorni + ' giorni');
  }
  const azioneSpedito = o => ritiraOrdine(o) ? 'Ritirato' : 'Spedito';
  const SUGGERIMENTO_CONSEGNA = (cliente, s) => !s || !s.modalita ? '' : cliente + ' di solito: ' + modalitaConsegna(s.modalita) + ' (' + s.conteggio + ' degli ultimi ' + s.su + ' ordini)';
  const CONSEGNA_TESTI = {
    etichetta: 'Consegna', obbligatoria: 'Scegli la consegna.',
    gruppoCambio: codici => 'La consegna vale per tutta la spedizione unica: cambia anche ' + codici.join(', ') + '.',
    fasiLasciate: l => 'Alcune fasi già iniziate o completate restano come sono: ' + l.map(x => x.codice + ' — ' + x.fase).join('; ') + '.',
    errori: { consegne_diverse: 'Gli ordini di una spedizione unica devono avere la stessa consegna (e la stessa risposta del cliente): allinea prima la consegna.',
              spedizione_piu_clienti: "Questa spedizione ha più clienti: togli prima l'ordine dalla spedizione unica",
              modalita_consegna_non_valida: 'Consegna non valida.', ordine_gia_spedito: "L'ordine è già spedito." },
  };
  // Fasi con tempo di presa (incollaggio in pressa / strettoio): il pezzo resta sulla macchina senza l'operatore
  const PRESA = {
    config: {
      titolo: 'Tempo di presa', minuti: 'Minuti sotto pressa', ordini: 'Ante per pressata',
      spiega: 'Il pezzo resta sulla macchina senza bisogno dell\'operatore. Quante ante stanno in una pressata su questa macchina. Ogni anta occupa la macchina per i minuti di presa divisi per questo numero: più ordini nella stessa pressata si dividono le 2 ore. La fase successiva di ogni ordine parte comunque solo a presa finita.',
      moltiplicatore: 'Con la presa il moltiplicatore di tempo non si usa.',
      errore: 'Tempo di presa non valido: minuti da 1 a 1440 e ante per pressata da 1 a 50, sempre insieme.',
      occupa: (presa, ante) => 'Occupa la macchina ' + (Math.round(presa / ante * 10) / 10) + ' min per anta',
    },
  };
  // Errore tecnico (database, rete) durante un'azione: all'operatore non si mostra mai il messaggio di sistema
  const ERRORE_SALVATAGGIO = 'Non sono riuscito a salvare, riprova.';
  // Fasi che possono richiedere più pressate: alla chiusura l'operatore risponde a "È l'ultima pressata?"
  const PRESSATE = {
    domanda: "È l'ultima pressata?", si: 'Sì, ho finito', no: "No, ne serve un'altra", annulla: 'Annulla',
    toastNo: 'Pressata registrata: la fase resta da fare',
    fatte: n => n === 1 ? '1 pressata già fatta' : n + ' pressate già fatte',
    fatteResp: n => 'Pressate fatte: ' + n,
    unaAllaVolta: 'Le fasi con più pressate si completano una alla volta.',
    config: {
      casella: 'Può richiedere più pressate',
      serveMacchina: 'Per richiedere più pressate serve almeno una macchina associata: aggiungi una macchina oppure togli la spunta.',
      spiega: "Quando l'operatore completa la fase, l'app chiede se è l'ultima pressata. Se risponde no, la fase resta da fare e si conta una pressata.",
      previste: 'Pressate previste',
      previsteSpiega: 'Il tempo di questa fase vale per una pressata. Il piano conta le pressate ancora da fare: previste meno quelle già fatte, almeno una finché la fase non è chiusa.',
      tempoPerPressata: 'per pressata',
      errori: { pressate_previste_non_valide: 'Le pressate previste devono essere un numero intero da 1 a 20.', pressate_previste_senza_piu_pressate: 'Le pressate previste servono solo se la fase può richiedere più pressate.', minuti_non_validi: 'Il tempo per pezzo deve essere maggiore di 0 e al massimo 1440 minuti.', macchina_non_trovata: 'Una macchina scelta non esiste più.', tempo_non_ammesso_fase_esterna: 'Il tempo per pezzo non vale per le fasi di ricezione o spedizione esterna.', piu_pressate_non_valido: 'Il valore di "Può richiedere più pressate" non è valido.', piu_pressate_non_ammesso_fase_esterna: 'Le fasi di ricezione o spedizione esterna non possono richiedere più pressate.', fase_completata: 'La fase è già completata.' },
    },
  };
  // Fasi abbinate: due fasi dello stesso ordine che il piano mette sempre insieme (stesso giorno e stessa macchina). Restano due fasi: si completano da sole e in qualunque ordine.
  const FASI_ABBINATE = {
    titolo: 'Fase abbinata',
    nessuna: 'Nessuna',
    spiega: "Se l'ordine ha entrambe le fasi da fare, il piano le mette sempre insieme: stesso giorno, stessa macchina, una dopo l'altra. Restano due fasi distinte, che l'operatore completa da sole e in qualunque ordine. Se una delle due non c'è o non è ancora sbloccata, l'altra viene pianificata da sola.",
    spiegaRegole: "Servono due fasi standard con almeno una macchina in comune (o nessuna macchina in entrambe). Non vale per le fasi a più passaggi, a spedizione unica, di ricezione o di spedizione esterna.",
    legame: nome => 'Si pianifica sempre insieme a «' + nome + '»',
    tagPiano: nome => 'abbinata a ' + nome,
    aggiuntaInsieme: n => 'Aggiunte al piano ' + n + ' attività: la fase abbinata entra insieme.',
    nonCompatibile: 'Questa fase non può essere abbinata: è a più passaggi, a spedizione unica o di ricezione / spedizione esterna.',
    errori: {
      abbinata_non_valida: 'La fase abbinata non è valida.',
      abbinata_stessa_fase: 'Una fase non può essere abbinata a se stessa.',
      abbinata_fase_inesistente: 'La fase abbinata non esiste più.',
      abbinata_fase_non_attiva: 'La fase abbinata non è attiva.',
      abbinata_catena: 'Una fase può avere una sola fase abbinata, e non può essere abbinata a una fase già in coppia: togli prima il legame esistente.',
      abbinata_nessuna_macchina_comune: 'Le due fasi devono avere almeno una macchina in comune (oppure nessuna macchina in entrambe).',
      abbinata_piu_passate: 'Una fase a più passaggi non può far parte di una coppia.',
      abbinata_fase_esterna: 'Le fasi di ricezione o di spedizione esterna non possono far parte di una coppia.',
      abbinata_spedizione_unica: 'Una fase a spedizione unica non può far parte di una coppia.',
      abbinata_non_normalizzata: 'Coppia non valida.',
    },
  };
  // Spedizione unica nel piano e nell'app operatore
  const SPEDIZIONE_UNICA = {
    // clienti distinti del gruppo in ordine alfabetico: g.clienti (elenco) oppure g.ordini[].cliente
    clienti: g => {
      const visti = new Map();
      ((g && g.clienti) || ((g && g.ordini) || []).map(x => x.cliente)).forEach(c => { const t = String(c || '').trim(); if (t && !visti.has(t.toUpperCase())) visti.set(t.toUpperCase(), t); });
      return [...visti.values()].sort((a, b) => a.localeCompare(b, 'it', { sensitivity: 'base' }));
    },
    // etichetta unica del gruppo: il nome se c'è, altrimenti i clienti uniti da " + "
    etichetta: g => (g && g.nome && String(g.nome).trim()) || SPEDIZIONE_UNICA.clienti(g).join(' + '),
    riga: (g, codici) => 'Spedizione unica ' + SPEDIZIONE_UNICA.etichetta(g) + ' · ' + (codici || []).join(', '),
    soloDaSpedire: 'Più clienti nella stessa spedizione solo per ordini da spedire',
    selezione: 'Seleziona 2 o più ordini da spedire insieme',
    nomeEtichetta: 'Nome della spedizione (facoltativo)', nomeSegnaposto: 'Es. Camion di giovedì', nomeSalvato: 'Nome della spedizione salvato',
    clientiDelGruppo: 'Clienti',
    aggiungi: 'Aggiungi un ordine da spedire', aggiungiScegli: 'Scegli un ordine…', aggiungiBottone: 'Aggiungi', nessunoDaAggiungere: 'Nessun altro ordine da spedire disponibile.',
    errori: {
      clienti_diversi: 'Più clienti nella stessa spedizione solo per ordini da spedire',
      consegne_diverse: 'Gli ordini di una spedizione unica devono avere la stessa consegna (e la stessa risposta del cliente): allinea prima la consegna.',
      spedizione_piu_clienti: "Questa spedizione ha più clienti: togli prima l'ordine dalla spedizione unica",
      nome_troppo_lungo: 'Il nome può avere al massimo 60 caratteri.', gruppo_non_trovato: 'Spedizione non trovata.', ordine_non_trovato: 'Ordine non trovato.', nessun_ordine: 'Seleziona almeno un ordine.',
      non_autorizzato: 'Non hai il permesso per questa operazione.', sessione_non_valida: 'Sessione scaduta: accedi di nuovo.',
    },
    // l'etichetta compare solo se distingue la spedizione: ha un nome o più clienti
    distintiva: g => !!(g && ((g.nome && String(g.nome).trim()) || SPEDIZIONE_UNICA.clienti(g).length > 1)),
    chiusura: (codici, g) => 'Si chiude per tutta la spedizione' + (SPEDIZIONE_UNICA.distintiva(g) ? ' (' + SPEDIZIONE_UNICA.etichetta(g) + ')' : '') + ': ' + (codici || []).join(', '),
    chiusa: codici => 'Completata per tutta la spedizione: ' + (codici || []).join(', '),
    // fasi ancora da fare di un ordine del gruppo: «manca X» / «mancano X, Y e altre N» (al massimo 3 nomi)
    manca: fasi => {
      const f = fasi || [];
      const mostrate = f.slice(0, 3).join(', ');
      return (f.length > 1 ? 'mancano ' : 'manca ') + mostrate + (f.length > 3 ? ' e altre ' + (f.length - 3) : '');
    },
    // operatore: avviso dopo la chiusura; nonPronti = [{ codice, fasi }]
    nonProntiOperatore: nonPronti => (nonPronti || []).map(x => x.codice + ' non è ancora pronto: ' + SPEDIZIONE_UNICA.manca(x.fasi)),
    nonProntiTitolo: 'Spedizione chiusa',
    nonProntiChiudi: 'Ho capito',
    // responsabile: riga d'avviso sulla card dell'ordine
    nonProntaRiga: (codice, fasi) => 'Spedizione non pronta: ' + codice + ' — ' + SPEDIZIONE_UNICA.manca(fasi),
    // «Spedito» / «Ritirato» su un ordine di una spedizione unica
    spedisciTitolo: 'Spedizione unica',
    spedisciIntro: ritira => 'Questo ordine fa parte di una spedizione unica. Vuoi segnare come ' + (ritira ? 'ritirati' : 'spediti') + ' tutti gli ordini pronti?',
    spedisciTutti: ritira => ritira ? 'Ritira tutti' : 'Spedisci tutti',
    spedisciSoloQuesto: 'Solo questo', spedisciAnnulla: 'Annulla',
    membroPronto: codice => codice + ': pronto',
    membroNonPronto: (codice, fasi) => codice + ': ' + SPEDIZIONE_UNICA.manca(fasi) + ' (non parte)',
    riepilogoTutti: (codici, ritira) => (ritira ? 'Ritirati: ' : 'Spediti: ') + (codici || []).join(', '),
    riepilogoSpediti: (codici, ritira) => (ritira ? 'Ritirati: ' : 'Spediti: ') + (codici || []).join(', '),
    riepilogoNonSpedito: (codice, fasi, ritira) => codice + (ritira ? ' non ritirato: ' : ' non spedito: ') + SPEDIZIONE_UNICA.manca(fasi),
  };
  // Clienti da avvisare (responsabile e segreteria)
  const AVVISI = {
    titolo: 'Clienti da avvisare', vuoto: 'Nessun cliente da avvisare adesso.', risposteTitolo: 'Risposte registrate (correggibili)',
    azioni: { con_pedana: 'Vuole la pedana', senza_pedana: 'Ritira senza pedana', avvisato: 'Avvisato, aspetta risposta' },
    ok: { con_pedana: 'Registrato: il cliente vuole la pedana', senza_pedana: 'Registrato: il cliente ritira senza pedana', avvisato: 'Registrato: cliente avvisato' },
    permesso: 'Può registrare gli avvisi ai clienti',
    errori: { fasi_gia_iniziate: 'Le fasi interessate sono già iniziate: la risposta non si può più cambiare.', non_autorizzato: 'Non hai il permesso di registrare gli avvisi.',
              sessione_non_valida: 'Sessione scaduta: accedi di nuovo.', ordine_non_da_avvisare: "L'ordine non è più da avvisare.", risposta_gia_registrata: 'La risposta è già registrata.',
              ordine_non_trovato: 'Ordine non trovato.', ordine_non_modificabile: "L'ordine non è più modificabile." },
    riga: x => (x.stato_avviso === 'avvisato') ? 'Avvisato il ' + _dataOra(x.avvisato_il) + (x.avvisato_da ? ' da ' + x.avvisato_da : '') : 'Non ancora avvisato',
  };

  let tipi = [];        // [{id, label, posizione}]
  let attributi = [];   // [{chiave, etichetta, tipo, opzioni:[{valore, etichetta, posizione, attivo}], ...}]
  let priorita = [];    // [{id, etichetta, peso, posizione, attivo, colore}]
  let lati = [];        // [{codice, etichetta, posizione, attivo}] lati dell'anta (etichette configurabili)

  function imposta(cat) {
    tipi = cat?.tipi_prodotto || [];
    attributi = cat?.attributi || [];
    priorita = cat?.priorita || [];
    lati = cat?.lati || [];
  }
  const esporta = () => ({ tipi_prodotto: tipi, attributi, priorita, lati });

  // Carica dal database: RPC config_catalogo (sessione PIN per operatore/ufficio, Supabase Auth per il responsabile).
  async function carica(sb, utenteId, sessionToken) {
    const { data } = await sb.rpc('config_catalogo', { p_utente_id: utenteId || null, p_session_token: sessionToken || null });
    if (data?.ok) { imposta(data); return true; }
    return false;
  }

  const vuoto = v => (v === null || v === undefined || v === '') ? '—' : v;

  function tipoProdotto(id) { const t = tipi.find(x => x.id === id); return t ? t.label : vuoto(id); }
  function attributo(chiave) { return attributi.find(a => a.chiave === chiave) || null; }
  function opzione(chiave, valore) {
    const o = attributo(chiave)?.opzioni.find(x => x.valore === valore);
    return o ? o.etichetta : vuoto(valore);
  }
  const struttura = v => opzione('struttura', v);
  const materiale = v => opzione('materiale', v);

  // Attributi d'ordine aggiuntivi (non colonne di ordini): configurabili dal responsabile, salvati in ordini.attributi
  const attributiCustom = () => attributi.filter(a => !a.su_colonna && a.ambito !== 'lato');
  const attributiLato = () => attributi.filter(a => a.ambito === 'lato');
  const latoEtichetta = codice => lati.find(l => l.codice === codice)?.etichetta || vuoto(codice);
  const latiAttivi = () => lati.filter(l => l.attivo);
  function valoreAttributoCustom(a, valore) {
    if (valore === null || valore === undefined || valore === '') return a.tipo === 'numero' && a.numero_default != null ? String(a.numero_default) : '—';
    return a.tipo === 'numero' ? String(valore) : opzione(a.chiave, String(valore));
  }
  // Elenco {etichetta, valore} degli attributi custom di un ordine, per le schermate di dettaglio
  function attributiOrdine(o) {
    return attributiCustom().filter(a => a.attivo || (o?.attributi || {})[a.chiave] != null)
      .map(a => ({ chiave: a.chiave, etichetta: a.etichetta, valore: valoreAttributoCustom(a, (o?.attributi || {})[a.chiave]) }));
  }

  // Valori per lato di un ordine: attributi_lato [{lato, lato_etichetta, chiave, valore}] (ordini nuovi e migrati), con fallback
  // alla colonna storica. Restituisce [{chiave, etichetta, valori:[{lato, lato_etichetta, valore, testo}]}].
  function valoriLatoOrdine(o) {
    const righe = o?.attributi_lato || [];
    return attributiLato().filter(a => a.attivo || righe.some(r => r.chiave === a.chiave) || (a.su_colonna && o?.[a.chiave]))
      .map(a => {
        let valori = righe.filter(r => r.chiave === a.chiave).map(r => ({ lato: r.lato, lato_etichetta: latoEtichetta(r.lato), valore: r.valore }));
        if (!valori.length && a.su_colonna && o?.[a.chiave]) valori = [{ lato: null, lato_etichetta: null, valore: o[a.chiave] }];
        return { chiave: a.chiave, etichetta: a.etichetta,
          valori: valori.map(v => ({ ...v, testo: a.tipo === 'numero' ? String(v.valore) : opzione(a.chiave, v.valore) })) };
      }).filter(x => x.valori.length);
  }
  // Testo breve per elenchi/export: "HDF" se uguale su tutti i lati, altrimenti "Lato interno: HDF · Lato esterno: Placcato"
  function riepilogoLato(o, chiave) {
    const x = valoriLatoOrdine(o).find(y => y.chiave === chiave);
    if (!x) return '—';
    const tutti = new Set(x.valori.map(v => v.testo));
    return (tutti.size === 1 || x.valori.every(v => !v.lato)) ? x.valori[0].testo : x.valori.map(v => v.lato_etichetta + ': ' + v.testo).join(' · ');
  }
  // Lavorazioni CNC dell'ordine: [{nome, ambito, lati, testo}] ("Doghe — Lato esterno"); per gli ordini vecchi la lavorazione combinata storica
  function lavorazioniCncOrdine(o, nomeStorica) {
    const v = (o?.lavorazioni_cnc || []).map(l => ({ nome: l.nome, ambito: l.ambito, lati: l.lati_etichette || [], testo: l.ambito === 'lato' ? l.nome + ' — ' + (l.lati_etichette || []).join(' + ') : l.nome }));
    if (!v.length && o?.lavorazione_cnc_id && nomeStorica) v.push({ nome: nomeStorica, ambito: 'anta', lati: [], testo: nomeStorica });
    return v;
  }

  function prio(id) { return priorita.find(p => p.id === id) || null; }
  const prioritaEtichetta = id => prio(id)?.etichetta || vuoto(id);
  const prioritaPeso = id => prio(id)?.peso ?? 0;
  // Ordinamento: priorità più alta (peso maggiore) per prima
  const confrontaPriorita = (a, b) => prioritaPeso(b) - prioritaPeso(a);
  const colorePriorita = id => PALETTE[prio(id)?.colore] || PALETTE.neutro;
  function badgePriorita(id) {
    const c = colorePriorita(id);
    const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    return `<span class="badge" style="background:${c.bg};color:${c.ink}">${esc(prioritaEtichetta(id))}</span>`;
  }

  // Ricezioni, data limite di arrivo e badge "Urgente": tutti i testi stanno qui (app operatore e pagina responsabile)
  const ATTESA_ESTERNA = {
    titolo: 'In attesa esterna', urgente: 'Urgente', nonStimabile: 'Non stimabile', senzaScadenza: '—',
    motivi: { oltre_orizzonte: "il lavoro non finisce entro l'orizzonte della simulazione" },
  };
  const _GIORNI_BREVI = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
  const dataBreve = iso => { if (!iso) return '—'; const d = new Date(String(iso).slice(0, 10) + 'T12:00:00'); return _GIORNI_BREVI[d.getDay()] + ' ' + d.getDate() + '/' + (d.getMonth() + 1); };
  const minutiTesto = m => { const n = Math.round(Number(m) || 0); return n >= 90 ? Math.floor(n / 60) + ' h ' + String(n % 60).padStart(2, '0') : n + ' min'; };
  const _elencoMacchine = ip => ip.length === 1 ? ip[0] : ip.slice(0, -1).join(', ') + ' e ' + ip[ip.length - 1];
  const _avvisoMacchine = ip => '⚠ Stima fatta come se ' + _elencoMacchine(ip) + (ip.length === 1 ? ' funzionasse' : ' funzionassero') + ': se restano ferme, la data va anticipata';

  // ── App operatore: pannello "Ricevi materiale" ──
  const RICEZIONE = {
    gruppoSenzaNome: 'Altro', serveLavorare: 'Serve per lavorare',
    intestazioneGruppo: g => g.nome + ' · ' + g.totale,
    nServonoLavorare: n => n + (n === 1 ? ' serve per lavorare' : ' servono per lavorare'),
    nBloccanoLavoro: n => n + (n === 1 ? ' blocca lavoro' : ' bloccano lavoro'),
    nDaSollecitare: n => n + ' da sollecitare',
    cercaPlaceholder: 'Cerca materiale, cliente o codice ordine…',
    materiale: r => r.materiale || r.fase_nome || '',
    sotto: r => (r.cliente || '') + ' — ' + (r.codice || ''),
    quandoArriva: r => (r.urgente && (r.sblocca || []).length) ? 'Quando arriva si potrà fare: ' + r.sblocca.join(', ') : '',
    pulsante: r => '✓ ' + (r.tipo === 'rientro' ? 'Conferma rientro ' + (r.materiale || r.fase_nome || '') : 'Conferma arrivo ' + String(r.materiale || r.fase_nome || '').toLowerCase()),
    conferma: r => 'Confermi che è ' + (r.tipo === 'rientro' ? 'rientrato' : 'arrivato') + ' il materiale «' + (r.materiale || r.fase_nome || '') + '» per ' + (r.codice || '') + ' (' + (r.cliente || '') + ')?',
    toast: r => (r.tipo === 'rientro' ? 'Rientro' : 'Arrivo') + ' di «' + (r.materiale || r.fase_nome || '') + '» confermato per ' + (r.codice || ''),
    cercabile: r => [r.cliente, r.codice, r.materiale, r.fase_nome].filter(Boolean).join(' ').toLowerCase(),
  };

  // ── PDF «Solleciti materiali in arrivo» (pagina responsabile, riquadro «In attesa esterna»): solo ricezioni in ritardo o in scadenza, in due sezioni ──
  const SOLLECITI_PDF = {
    pulsante: 'Scarica PDF solleciti', nienteDaSollecitare: 'Nessun materiale da sollecitare',
    titolo: 'Solleciti materiali in arrivo', generatoIl: 'Generato il', prefissoFile: 'solleciti-materiali-',
    tipoArrivo: 'Arrivo di materiale', tipoRientro: 'Rientro da lavorazione esterna',
    entro: 'Deve arrivare entro', attesaDa: 'In attesa da', blocca: 'Blocca', segue: '(segue)',
    titoloRitardo: n => 'In ritardo · ' + n, titoloScadenza: n => 'In scadenza · ' + n,
    intestazioneConteggi: (tot, rit, sca) => tot + ' da sollecitare (' + [rit ? rit + ' in ritardo' : '', sca ? sca + ' in scadenza' : ''].filter(Boolean).join(', ') + ')',
    nEscluse: n => n + (n === 1 ? ' ricezione senza scadenza o non stimabile non inclusa' : ' ricezioni senza scadenza o non stimabili non incluse'),
    nGiorni: n => n + (n === 1 ? ' giorno' : ' giorni'),
    titoloGruppo: (nome, n) => nome + ' · ' + n,
    piede: (data, p, n) => 'MangoApp — Solleciti materiali del ' + data + ' — Pagina ' + p + '/' + n,
    dataEstesa: iso => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : '—'; },
    toastErrore: 'Impossibile scaricare il PDF: controlla la connessione e riprova.',
    toastNonDisponibile: 'PDF non disponibile', toastOk: 'PDF dei solleciti scaricato',
  };

  // ── Pagina responsabile: riquadro "In attesa esterna" ──
  // Verdetto (cosa fare) → perché → avvertenze. oggiIso = giorno di oggi (yyyy-mm-dd).
  function limiteArrivoTesti(r, oggiIso) {
    const mat = r.materiale || r.fase_nome || '';
    const dl = String(r.data_limite || '').slice(0, 10);
    const ms = new Date(oggiIso + 'T12:00:00').getTime() + 86400000; const dd = new Date(ms);
    const domani = dd.getFullYear() + '-' + String(dd.getMonth() + 1).padStart(2, '0') + '-' + String(dd.getDate()).padStart(2, '0');
    const entro = dl === oggiIso ? 'oggi' : dl === domani ? 'domani' : dataBreve(dl);
    const t = { stato: r.stato_limite, tono: 'neutro', badge: '—', principale: '', esito: '', perche: '', avvertenze: [] };
    const ip = r.macchine_ipotizzate_attive || [];
    if (r.stato_limite === 'in_ritardo') {
      t.tono = 'alert'; t.badge = 'In ritardo di ' + Math.abs(r.giorni_lavorativi_mancanti || 0) + ' g';
      t.principale = 'Sollecita subito: ' + mat + ' doveva arrivare entro ' + dataBreve(dl);
      if (r.fine_prevista_se_arriva_oggi) {
        t.esito = 'Anche arrivando oggi, ' + (r.codice || "l'ordine") + ' sarebbe pronto ' + dataBreve(r.fine_prevista_se_arriva_oggi)
          + (r.esito_spedizione === 'dopo_spedizione' ? ', dopo la spedizione del ' + dataBreve(r.scadenza)
             : r.esito_spedizione === 'appena_in_tempo' ? ', troppo a ridosso della spedizione del ' + dataBreve(r.scadenza) + ': va finito il giorno lavorativo prima'
             : r.esito_spedizione === 'in_tempo' ? ', in tempo per la spedizione del ' + dataBreve(r.scadenza) : '');
      }
    } else if (r.stato_limite === 'in_scadenza' || r.stato_limite === 'ok') {
      const sc = r.stato_limite === 'in_scadenza';
      t.tono = sc ? 'warn' : 'neutro'; t.badge = sc ? 'Da sollecitare' : 'Nessun sollecito';
      t.principale = (sc ? 'Sollecita il fornitore: ' + mat + ' deve arrivare entro ' + entro : 'Nessun sollecito per ora: ' + mat + ' deve arrivare entro ' + dataBreve(dl));
      t.esito = 'Se arriva entro ' + dataBreve(dl) + ', ' + (r.codice || "l'ordine") + ' è pronto per la spedizione di ' + dataBreve(r.scadenza);
    } else if (r.stato_limite === 'non_stimabile') {
      t.badge = ATTESA_ESTERNA.nonStimabile; t.principale = 'Impossibile stimare: ' + (ATTESA_ESTERNA.motivi[r.motivo] || 'dati insufficienti');
    } else {
      t.badge = ATTESA_ESTERNA.senzaScadenza; t.principale = 'Ordine senza data di spedizione: impossibile calcolare';
    }
    if ('fasi_dopo' in r && r.stato_limite !== 'non_stimabile' && r.stato_limite !== 'senza_scadenza') {
      const n = r.fasi_dopo || 0, g = r.giorni_necessari || 0, m = r.margine_giorni || 0;
      t.perche = n ? "Perché: dopo l'arrivo " + (n === 1 ? 'resta 1 fase' : 'restano ' + n + ' fasi') + ' (' + minutiTesto(r.minuti_dopo) + ' di lavoro); con gli altri ordini in coda '
                     + (g === 1 ? 'serve 1 giorno lavorativo' : 'servono ' + g + ' giorni lavorativi') + (m > 0 ? ', più ' + m + (m === 1 ? ' giorno' : ' giorni') + ' di margine' : '')
                 : "Perché: dopo l'arrivo non restano fasi interne da fare" + (m > 0 ? ', più ' + m + (m === 1 ? ' giorno' : ' giorni') + ' di margine' : '');
    }
    if (ip.length) t.avvertenze.push(_avvisoMacchine(ip));
    if (r.rientro_ipotizzato) t.avvertenze.push('⚠ Si è ipotizzato che la lavorazione esterna rientri il giorno dopo la spedizione');
    return t;
  }
  // Riepilogo in cima al riquadro: "Da sollecitare: 3 (di cui 1 in ritardo)"
  function riepilogoSolleciti(lista) {
    const rit = lista.filter(r => r.stato_limite === 'in_ritardo').length, sc = lista.filter(r => r.stato_limite === 'in_scadenza').length;
    return rit + sc ? 'Da sollecitare: ' + (rit + sc) + (rit ? ' (di cui ' + rit + ' in ritardo)' : '') : '';
  }
  // Motivo per cui un ordine è "a rischio" (da rischio_ordini): prima l'esito, poi le avvertenze sulle macchine ipotizzate
  function rischioTesto(r, scadenzaIso) {
    if (!r) return '';
    const sc = scadenzaIso ? dataBreve(scadenzaIso) : '';
    let t = r.motivo === 'scadenza_passata' ? 'Rischia di non essere pronto' + (sc ? ': la spedizione era prevista ' + sc : '') + ' e c’è ancora lavoro da fare'
          : r.motivo === 'oltre_orizzonte' ? 'Rischia di non essere pronto' + (sc ? ' per la spedizione di ' + sc : '') + ": il lavoro non finisce entro l'orizzonte della simulazione"
          : 'Rischia di non essere pronto' + (sc ? ' per la spedizione di ' + sc : '') + ': finirebbe ' + dataBreve(r.fine_prevista);
    const ip = r.macchine_ipotizzate || [];
    if (ip.length) t += ' · ' + _avvisoMacchine(ip);
    return t;
  }

  // Riquadro «Da chiudere oggi» nel piano Oggi del responsabile: titolo, spiegazione e motivo di ogni voce.
  // Il motivo di rischio (se l'ordine è a rischio) lo dà rischioTesto; qui solo il caso «non a rischio ma da finire».
  const DA_CHIUDERE = {
    titolo: 'Da chiudere oggi',
    spiega: 'Ordini con scadenza oggi o già passata, o che la simulazione prevede di finire oggi. Sono le stesse attività dei blocchi per fase, in ordine di priorità.',
    conteggio: n => n + ' attività',
    // schermata Oggi dell'operatore: solo ordine e fasi, nessun motivo, data o tempo
    operatore: { altre: 'Altre fasi di oggi', altreVoci: 'Altre voci della fase' },
    fase: nome => 'Fase: ' + nome,
    motivo(dc, oggiIso) {
      if (!dc) return '';
      const oggi = String(oggiIso || '').slice(0, 10), sc = dc.scadenza ? String(dc.scadenza).slice(0, 10) : '', fp = dc.fine_prevista ? String(dc.fine_prevista).slice(0, 10) : '';
      if (dc.per_scadenza && sc) return sc < oggi ? 'Scadenza passata (' + dataBreve(sc) + ')' : sc === oggi ? 'Scade oggi' : 'Scade ' + dataBreve(sc);
      if (dc.per_fine_prevista && fp) return fp < oggi ? 'Fine prevista già passata (' + dataBreve(fp) + ')' : fp === oggi ? 'Fine prevista oggi' : 'Fine prevista ' + dataBreve(fp);
      return '';
    },
  };

  // Flusso di produzione a schermo (modalità schermo del responsabile e pagina schermo.html): testi e frasi
  const FLUSSO = {
    pulsante: 'Modalità schermo', pulsanteAiuto: 'Mostra a tutto schermo il flusso di produzione di tutti gli ordini aperti, per uno schermo in reparto',
    apriPagina: 'Apri pagina schermo', paginaTitolo: 'Pagina per lo schermo di reparto',
    paginaSpiega: 'Per uno schermo fisso in reparto usa questa pagina di sola lettura: si apre su un PC già approvato come telefono, con un utente «sola lettura» dedicato, e non richiede l’account del responsabile.',
    paginaCopia: 'Copia indirizzo', paginaCopiato: 'Indirizzo copiato',
    esci: 'Esci', uscitaAiuto: 'Esci dalla modalità schermo (Esc)',
    titolo: 'Flusso di produzione', ordiniAperti: 'Ordini aperti', aRischio: 'In ritardo o a rischio', pronti: 'Pronti da spedire',
    nota: 'Un ordine compare in tutte le fasi che ha aperte in parallelo: i numeri sulle singole fasi non si sommano al totale degli ordini.',
    stati: { in_corso: 'In corso', disponibili: 'Pronte', bloccate: 'Aspettano fasi precedenti', in_attesa_cliente: 'Attesa risposta cliente', attesa_esterna: 'In attesa da fuori' },
    esternaLegenda: 'Tratteggio: fase esterna o arrivo da fuori',
    extra: 'Fasi extra', nessunaFase: 'Nessuna fase configurata.', nessunOrdine: 'Nessun ordine aperto',
    esterna: (tipo, opzionale) => (tipo === 'conferma_ricezione' ? 'Arrivo da fuori' : 'Esterna') + (opzionale ? ' · opzionale' : ''),
    altriCodici: n => '+' + n,
    aggiornatoAlle: hhmm => 'Aggiornato alle ' + hhmm, inCaricamento: 'Caricamento…',
    live: 'In diretta', ritardo: 'Aggiornamento in ritardo', scollegato: 'Scollegato',
    datoVecchio: 'Dato non aggiornato', riproviamo: 'Riprovo tra poco…',
    sessioneTitolo: 'Sessione scaduta', sessioneTesto: 'Per continuare serve accedere di nuovo.', accediDiNuovo: 'Accedi di nuovo',
    schermoScollegatoTitolo: 'Schermo scollegato', schermoScollegatoTesto: 'Chiedi al responsabile di riapprovare questo dispositivo, oppure inserisci di nuovo il PIN.',
    schermoNonAutorizzato: 'Questo utente non può usare lo schermo di reparto: serve un utente in sola lettura.',
    wakeLockNo: 'Questo browser non può impedire lo spegnimento dello schermo: imposta il PC in modo che non vada in standby.',
    wakeLockSi: 'Questo browser può impedire lo spegnimento dello schermo mentre il flusso è aperto.',
    schermoIntero: 'Schermo intero',
    legenda: 'Legenda',
  };

  // Sezione Sistema ▸ Link delle viste: testi e requisiti di accesso (verificati su operatore.html, ufficio.html, schermo.html, responsabile.html, index.html, js/accesso.js)
  const LINK_VISTE = {
    titolo: 'Link delle viste', sotto: 'Gli indirizzi da mandare alle persone. Copiali con un clic.',
    // file = pagina nella cartella dell'app; vuoto = pagina iniziale (la cartella stessa)
    viste: [
      { file: 'operatore.html', nome: 'Operatore', per: 'Per gli operatori di reparto.', accesso: 'Serve un telefono (o PC) approvato dal responsabile e il proprio PIN a 6 cifre.' },
      { file: 'ufficio.html', nome: 'Ufficio', per: 'Per l’ufficio, in sola lettura.', accesso: 'Serve un telefono o PC approvato dal responsabile e il PIN di un utente in sola lettura.' },
      { file: 'schermo.html', nome: 'Schermo di reparto', per: 'Per lo schermo fisso in reparto (flusso di produzione, sola lettura).', accesso: 'Serve un PC approvato dal responsabile e il PIN di un utente in sola lettura dedicato.' },
      { file: 'responsabile.html', nome: 'Responsabile', per: 'Per il responsabile.', accesso: 'Serve email e password; se è attiva la verifica a due fattori, anche il codice dell’app di autenticazione.' },
      { file: 'guida_operatori.html', nome: 'Guida per gli operatori', per: 'Le istruzioni per usare l’app Operatore.', accesso: 'Pagina libera: non serve accedere.' },
      { file: '', nome: 'Pagina iniziale', per: 'Porta alla scelta tra Responsabile, Operatore e Ufficio.', accesso: 'Pagina libera: non serve accedere (poi si entra nella vista scelta).' },
    ],
    copia: 'Copia', apri: 'Apri', condividi: 'Condividi', copiato: nome => 'Link copiato: ' + nome, nonCopiato: 'Non riesco a copiare: seleziona l’indirizzo e copialo a mano',
    ariaCopia: nome => 'Copia il link dell’app ' + nome, ariaApri: nome => 'Apri la vista ' + nome + ' in una nuova scheda', ariaCondividi: nome => 'Condividi il link dell’app ' + nome, ariaIndirizzo: nome => 'Indirizzo della vista ' + nome,
    avvisoLocale: 'Stai usando l’app da un indirizzo locale: questi link non funzionano per altre persone.',
    avvisoTest: 'Ambiente di TEST: non mandare questi link.',
    avvisoDedotto: 'L’indirizzo dell’app non è impostato nella configurazione: i link sono dedotti dall’indirizzo di questa pagina.',
    installa: 'Per installare l’app su un telefono: apri il link sul telefono e scegli «Aggiungi a schermata Home» dal menu del browser.',
    approva: 'Ogni telefono o PC nuovo deve essere approvato dal responsabile in Operatori ▸ Telefoni prima di poter entrare.',
    nota: 'Questi link sono pagine pubbliche dell’app: la protezione è l’approvazione del dispositivo, il PIN e la sessione. Nei link non c’è nessun dato riservato.',
  };

  return {
    linkViste: LINK_VISTE, daChiudere: DA_CHIUDERE, flusso: FLUSSO, attesaEsterna: ATTESA_ESTERNA, sollecitiPdf: SOLLECITI_PDF, ricezione: RICEZIONE, limiteArrivoTesti, riepilogoSolleciti, rischioTesto, dataBreve, minutiTesto,
    PALETTE, imposta, esporta, carica,
    tipoProdotto, attributo, opzione, struttura, materiale, attributiCustom, attributiLato, latoEtichetta, latiAttivi, valoriLatoOrdine, riepilogoLato, lavorazioniCncOrdine, valoreAttributoCustom, attributiOrdine,
    priorita: () => priorita, lati: () => lati, tipi: () => tipi, attributi: () => attributi,
    prioritaEtichetta, prioritaPeso, confrontaPriorita, colorePriorita, badgePriorita,
    statoOrdine: (s, o) => o ? statoOrdineConsegna(s, o) : (STATI_ORDINE[s] || vuoto(s)),
    modalitaConsegna, modalitaConsegnaElenco: () => MODALITA_CONSEGNA, quandoSiFa: () => QUANDO_SI_FA, quandoSiFaTesti: QUANDO_SI_FA_TESTI, ritiraOrdine, attesaSpedizione, statoAvviso, consegnaOperatore,
    erroreSalvataggio: ERRORE_SALVATAGGIO, presa: PRESA, pressate: PRESSATE, fasiAbbinate: FASI_ABBINATE, faseAutomatica: FASE_AUTOMATICA, contapezzi: CONTAPEZZI, azioneSpedito, suggerimentoConsegna: SUGGERIMENTO_CONSEGNA, consegnaTesti: CONSEGNA_TESTI, spedizioneUnica: SPEDIZIONE_UNICA, avvisi: AVVISI, dataOraBreve: _dataOra,
    statoFase: s => STATI_FASE[s] || vuoto(s),
    statoRichiesta: s => STATI_RICHIESTA[s] || vuoto(s),
    azioneLog: a => AZIONI_LOG[a] || a,
    tipiGestioneFase: () => TIPI_GESTIONE_FASE,
    statiMacchina: () => STATI_MACCHINA,
    statoMacchina: s => (STATI_MACCHINA.find(x => x[0] === s) || [s, s])[1],
    fattoriTempoMacchina: () => FATTORI_TEMPO_MACCHINA,
    fattoreTempoEtichetta,
    motivoUscitaPiano: m => MOTIVI_USCITA_PIANO[m] || vuoto(m),
    origineVocePiano: o => ORIGINI_VOCE_PIANO[o] || '',
    motivoIngressoPiano: m => MOTIVI_INGRESSO_PIANO[m] || '',
    dopoFase: n => 'Aggiunta dopo «' + n + '»',
    STATI_RICHIESTA,
  };
})();
