// Les plats des Fontaines : enregistrement des notes dans une feuille Google.
// À coller dans Extensions > Apps Script d'une feuille Google (voir LISEZMOI.md).

// ---------- Réglages (les mêmes que dans config.js) ----------

var SEMAINE = "2026-12-21";            // le lundi
var FUSEAU = "+01:00";

var EQUIPES = [
  { id: "laurent",     jour: "lundi",    membres: ["Laurent", "Laura", "Eva"] },
  { id: "grand-maman", jour: "mardi",    membres: ["Grand Maman", "Raph", "Madeleine"] },
  { id: "caro",        jour: "mercredi", membres: ["Caro", "Véra", "Zoé"] },
  { id: "camille",     jour: "vendredi", membres: ["Camille", "Pierre", "Anaïs"] },
  { id: "isa",         jour: "samedi",   membres: ["Isa", "Lucy", "Olivier"] }
];

var CRITERES = ["gout", "visuel", "amabilite", "ecologie", "originalite", "quantite", "effort", "local"];
var NOTE_MAX = 10;
var POIDS = { "Grand Maman": 2 };

var JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

// ---------- Points d'entrée ----------

function doGet() {
  return repondre({ ok: true, message: "Le carnet de notes fonctionne." });
}

function doPost(e) {
  var verrou = LockService.getScriptLock();
  try {
    var req = JSON.parse(e.postData.contents);
    verrou.waitLock(20000);
    return repondre(traiter(req));
  } catch (err) {
    return repondre({ ok: false, erreur: err && err.message ? err.message : String(err) });
  } finally {
    try { verrou.releaseLock(); } catch (x) {}
  }
}

function repondre(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- Traitement ----------

function traiter(req) {
  // Page /admin : résultats provisoires, et bouton pour les révéler à tous.
  var proprietes = PropertiesService.getScriptProperties();
  if (req.action === "reveler") proprietes.setProperty("revele", req.valeur ? "oui" : "non");
  var resultatsOuverts = proprietes.getProperty("revele") === "oui";
  if (req.action === "admin" || req.action === "reveler") {
    return { ok: true, revele: resultatsOuverts, resultats: calculer(lireVotes()) };
  }

  var votant = String(req.votant || "");
  var eqVotant = equipeDe(votant);
  if (!eqVotant) throw new Error("Cette personne ne fait pas partie de la liste.");

  var maintenant = new Date();

  if (req.action === "voter") {
    var eq = equipe(req.equipe);
    if (!eq) throw new Error("Équipe inconnue.");
    if (eq === eqVotant) throw new Error("On ne note pas sa propre équipe !");
    if (maintenant < dateDuJour(eq.jour)) throw new Error("Ce repas n'a pas encore eu lieu.");
    if (resultatsOuverts) throw new Error("Les votes sont clos.");
    var notes = {};
    CRITERES.forEach(function (c) {
      var n = Number(req.notes && req.notes[c]);
      if (!(n >= 1 && n <= NOTE_MAX && Math.round(n) === n)) throw new Error("Une note est manquante ou incorrecte.");
      notes[c] = n;
    });
    enregistrer(votant, eq.id, notes);
  } else if (req.action === "resultats") {
    if (!resultatsOuverts) throw new Error("Les résultats ne sont pas encore dévoilés.");
    return { ok: true, resultats: calculer(lireVotes()) };
  } else if (req.action !== "entrer") {
    throw new Error("Demande inconnue.");
  }

  var votes = lireVotes();
  return {
    ok: true,
    resultatsOuverts: resultatsOuverts,
    equipes: EQUIPES.map(function (eq) {
      var mien = null;
      votes.forEach(function (v) { if (v.votant === votant && v.equipe === eq.id) mien = v.notes; });
      return { id: eq.id, ouvert: maintenant >= dateDuJour(eq.jour), monEquipe: eq === eqVotant, mesNotes: mien };
    })
  };
}

// ---------- Outils ----------

function equipe(id) {
  for (var i = 0; i < EQUIPES.length; i++) if (EQUIPES[i].id === id) return EQUIPES[i];
  return null;
}

function equipeDe(nom) {
  for (var i = 0; i < EQUIPES.length; i++) if (EQUIPES[i].membres.indexOf(nom) >= 0) return EQUIPES[i];
  return null;
}

function dateDuJour(jour) {
  var debut = new Date(SEMAINE + "T00:00:00" + FUSEAU).getTime();
  return new Date(debut + JOURS.indexOf(jour) * 86400000);
}

function feuille(nom, entetes) {
  var classeur = SpreadsheetApp.getActiveSpreadsheet();
  var f = classeur.getSheetByName(nom);
  if (!f) {
    f = classeur.insertSheet(nom);
    f.appendRow(entetes);
    f.setFrozenRows(1);
  }
  return f;
}

function feuilleVotes() {
  return feuille("Votes", ["Date", "Personne", "Équipe"].concat(CRITERES));
}

function lireVotes() {
  var lignes = feuilleVotes().getDataRange().getValues();
  var votes = [];
  for (var i = 1; i < lignes.length; i++) {
    var notes = {};
    CRITERES.forEach(function (c, k) { notes[c] = Number(lignes[i][3 + k]); });
    votes.push({ ligne: i + 1, votant: lignes[i][1], equipe: lignes[i][2], notes: notes });
  }
  return votes;
}

function enregistrer(votant, idEquipe, notes) {
  var f = feuilleVotes();
  var valeurs = [new Date(), votant, idEquipe].concat(CRITERES.map(function (c) { return notes[c]; }));
  var existant = null;
  lireVotes().forEach(function (v) { if (v.votant === votant && v.equipe === idEquipe) existant = v; });
  if (existant) f.getRange(existant.ligne, 1, 1, valeurs.length).setValues([valeurs]);
  else f.appendRow(valeurs);
}

// Moyenne pondérée par critère (Grand Maman compte double), puis moyenne des critères.
function calculer(votes) {
  var equipes = EQUIPES.map(function (eq) {
    var crit = {};
    var avis = 0;
    CRITERES.forEach(function (c) {
      var somme = 0, poids = 0;
      votes.forEach(function (v) {
        if (v.equipe !== eq.id) return;
        var p = POIDS[v.votant] || 1;
        somme += p * v.notes[c];
        poids += p;
      });
      crit[c] = poids ? somme / poids : null;
    });
    votes.forEach(function (v) { if (v.equipe === eq.id) avis++; });
    var valeurs = CRITERES.map(function (c) { return crit[c]; }).filter(function (x) { return x !== null; });
    var moy = valeurs.length ? valeurs.reduce(function (a, b) { return a + b; }, 0) / valeurs.length : null;
    return { id: eq.id, moyenne: moy, criteres: crit, avis: avis };
  });
  equipes.sort(function (a, b) { return (b.moyenne || 0) - (a.moyenne || 0); });
  equipes.forEach(function (eq, i) {
    eq.rang = i > 0 && Math.abs((eq.moyenne || 0) - (equipes[i - 1].moyenne || 0)) < 1e-9 ? equipes[i - 1].rang : i + 1;
  });
  return { equipes: equipes };
}
