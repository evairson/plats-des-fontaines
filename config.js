// Réglages du site.
// Si vous changez les équipes ou les dates ici, faites la même chose dans apps-script/Code.gs.

window.CONFIG = {
  // Adresse de l'application Web Google Apps Script (voir LISEZMOI.md).
  API_URL: "https://script.google.com/macros/s/AKfycbyenfdd-Anl8Lpeul5HQNt5iwborjtefLF87L0eqv_ZSGcnm7i7NNz2f3ln0AFmOf4/exec",

  // Le lundi de la semaine du concours.
  SEMAINE: "2026-12-21",
  FUSEAU: "+01:00",

  // Date et heure à partir desquelles les résultats sont dévoilés.
  RESULTATS: "2026-12-27T10:00:00+01:00",

  EQUIPES: [
    { id: "laurent",     nom: "Laurent",     jour: "lundi",    membres: ["Laurent", "Laura", "Eva"] },
    { id: "grand-maman", nom: "Grand Maman", jour: "mardi",    membres: ["Grand Maman", "Raph", "Madeleine"] },
    { id: "caro",        nom: "Caro",        jour: "mercredi", membres: ["Caro", "Véra", "Zoé"] },
    { id: "camille",     nom: "Camille",     jour: "vendredi", membres: ["Camille", "Pierre", "Anaïs"] },
    { id: "isa",         nom: "Isa",         jour: "samedi",   membres: ["Isa", "Lucy", "Olivier"] }
  ],

  CRITERES: [
    { id: "gout",        nom: "Le goût",                  aide: "Est-ce que c'était bon ?" },
    { id: "visuel",      nom: "Le visuel",                aide: "La présentation, l'assiette, la table." },
    { id: "amabilite",   nom: "L'amabilité des serveurs", aide: "L'accueil et le service." },
    { id: "ecologie",    nom: "L'écologie",               aide: "Produits de saison, peu de déchets, pas de gaspillage." },
    { id: "originalite", nom: "L'originalité",            aide: "Une recette qui sort de l'ordinaire." },
    { id: "quantite",    nom: "La quantité",              aide: "Assez pour tout le monde, sans excès." },
    { id: "effort",      nom: "L'effort",                 aide: "Le travail et le soin apportés." },
    { id: "local",       nom: "Le local",                 aide: "Des produits de la région." }
  ],

  NOTE_MAX: 10,

  // Les notes de ces personnes comptent plusieurs fois dans la moyenne.
  POIDS: { "Grand Maman": 2 }
};
