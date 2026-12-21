(function () {
  "use strict";

  var C = window.CONFIG;
  var JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août",
              "septembre", "octobre", "novembre", "décembre"];
  var CLE_SESSION = "petits-plats-session";

  var contenu = document.getElementById("contenu");
  var menu = document.getElementById("menu");
  var session = null;
  var etat = null;

  // ---------- Outils ----------

  function echapper(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function equipe(id) {
    for (var i = 0; i < C.EQUIPES.length; i++) if (C.EQUIPES[i].id === id) return C.EQUIPES[i];
    return null;
  }

  function equipeDe(nom) {
    for (var i = 0; i < C.EQUIPES.length; i++) if (C.EQUIPES[i].membres.indexOf(nom) >= 0) return C.EQUIPES[i];
    return null;
  }

  function dateDuJour(jour) {
    var debut = new Date(C.SEMAINE + "T00:00:00" + C.FUSEAU).getTime();
    return new Date(debut + JOURS.indexOf(jour) * 86400000);
  }

  function dateLisible(d) {
    var parties = new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit"
    }).formatToParts(d);
    var p = {};
    parties.forEach(function (x) { p[x.type] = x.value; });
    var texte = p.weekday + " " + p.day + " " + p.month;
    if (p.hour !== "00" || p.minute !== "00") texte += " à " + Number(p.hour) + " h" + (p.minute !== "00" ? " " + p.minute : "");
    return texte;
  }

  function jourEtDate(jour) {
    var d = dateDuJour(jour);
    var j = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric" }).format(d);
    var m = Number(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", month: "numeric" }).format(d));
    return jour + " " + j + " " + MOIS[m - 1];
  }

  // « de Laurent », « d'Isa »
  function de(nom) {
    return (/^[aeiouyéèêàâîôûh]/i.test(nom) ? "d'" : "de ") + nom;
  }

  function majuscule(t) {
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  function chiffre(n) {
    return n === null || n === undefined ? "&ndash;" : n.toFixed(1).replace(".", ",");
  }

  function afficher(html) {
    contenu.innerHTML = html;
    window.scrollTo(0, 0);
  }

  function marquerMenu(vue) {
    var liens = menu.querySelectorAll("a");
    for (var i = 0; i < liens.length; i++) liens[i].classList.toggle("actif", liens[i].getAttribute("data-vue") === vue);
  }

  function messageErreur(e) {
    return '<p class="erreur">' + echapper(e && e.message ? e.message : e) + "</p>";
  }

  // ---------- Échanges avec le serveur ----------

  function api(action, donnees) {
    var corps = { action: action, votant: session ? session.votant : "" };
    for (var k in donnees || {}) corps[k] = donnees[k];

    if (!C.API_URL) {
      return Promise.reject(new Error("Le site n'est pas encore relié à la feuille de notes."));
    }

    return fetch(C.API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(corps)
    }).then(function (r) {
      if (!r.ok) throw new Error("Le serveur ne répond pas correctement. Réessayez dans un instant.");
      return r.json();
    }, function () {
      throw new Error("Impossible de joindre le serveur. Vérifiez la connexion internet.");
    }).then(function (j) {
      if (!j.ok) throw new Error(j.erreur || "Une erreur est survenue.");
      return j;
    });
  }

  // ---------- Entrée ----------

  function vueEntree(erreur) {
    menu.hidden = true;
    var options = '<option value="">Choisir&hellip;</option>';
    C.EQUIPES.forEach(function (eq) {
      options += '<optgroup label="Équipe ' + echapper(de(eq.nom)) + '">';
      eq.membres.forEach(function (m) { options += "<option>" + echapper(m) + "</option>"; });
      options += "</optgroup>";
    });

    afficher(
      '<h2>Qui êtes-vous ?</h2>' +
      '<p class="centre discret">Choisissez votre nom pour entrer.</p>' +
      '<form id="form-entree" class="carnet" autocomplete="off">' +
        (erreur ? messageErreur(erreur) : "") +
        '<label class="champ" for="votant">Je suis</label>' +
        '<select id="votant" required>' + options + "</select>" +
        '<div class="actions"><button type="submit">Entrer</button></div>' +
      "</form>"
    );

    if (session) {
      document.getElementById("votant").value = session.votant || "";
    }

    document.getElementById("form-entree").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var votant = document.getElementById("votant").value;
      if (!votant) return vueEntree("Choisissez votre nom dans la liste.");
      session = { votant: votant };
      var bouton = ev.target.querySelector("button");
      bouton.disabled = true;
      bouton.textContent = "Un instant…";
      entrer(true);
    });
  }

  function entrer(nouvelle) {
    api("entrer").then(function (r) {
      etat = r;
      localStorage.setItem(CLE_SESSION, JSON.stringify(session));
      menu.hidden = false;
      vueProgramme();
    }).catch(function (e) {
      if (!nouvelle) {
        localStorage.removeItem(CLE_SESSION);
      }
      vueEntree(e);
    });
  }

  function sortir() {
    localStorage.removeItem(CLE_SESSION);
    session = null;
    etat = null;
    vueEntree();
  }

  // ---------- Programme ----------

  function etatEquipe(id) {
    for (var i = 0; i < etat.equipes.length; i++) if (etat.equipes[i].id === id) return etat.equipes[i];
    return {};
  }

  function vueProgramme(info) {
    marquerMenu("programme");
    var mienne = equipeDe(session.votant);
    var lignes = "";
    var aNoter = 0;

    var equipes = C.EQUIPES.slice().sort(function (a, b) { return JOURS.indexOf(a.jour) - JOURS.indexOf(b.jour); });
    equipes.forEach(function (eq) {
      var e = etatEquipe(eq.id);
      var action;
      if (e.monEquipe) {
        action = '<span class="etat-attente">Votre équipe</span>';
      } else if (etat.resultatsOuverts) {
        action = e.mesNotes ? '<span class="etat-ok">Noté</span>' : '<span class="etat-attente">Non noté</span>';
      } else if (!e.ouvert) {
        action = '<span class="etat-attente">Pas encore</span>';
      } else if (e.mesNotes) {
        action = '<span class="etat-ok">Noté</span> &middot; <a href="#" data-noter="' + eq.id + '">modifier</a>';
      } else {
        aNoter++;
        action = '<button data-noter="' + eq.id + '">Noter</button>';
      }
      lignes +=
        '<tr' + (e.monEquipe ? ' class="vous"' : "") + ">" +
          '<td class="jour">' + echapper(jourEtDate(eq.jour)) + "</td>" +
          "<td>L'équipe " + echapper(de(eq.nom)) + ' <span class="cuisiniers">(' + echapper(eq.membres.join(", ")) + ")</span></td>" +
          '<td class="nb">' + action + "</td>" +
        "</tr>";
    });

    var phrase;
    if (etat.resultatsOuverts) {
      phrase = 'Le concours est terminé. <a href="#" data-vue="resultats">Voir les résultats</a>.';
    } else if (aNoter > 0) {
      phrase = aNoter === 1 ? "Un repas attend votre note." : aNoter + " repas attendent votre note.";
    } else {
      phrase = "Vous êtes à jour. Revenez après le prochain repas.";
    }

    afficher(
      '<p class="salut">Bonjour ' + echapper(session.votant) + ", de l'équipe " + echapper(de(mienne.nom)) + ".</p>" +
      (info ? '<p class="note-info">' + echapper(info) + "</p>" : "") +
      "<h2>Le programme de la semaine</h2>" +
      '<table><thead><tr><th>Jour</th><th>Cuisiniers</th><th class="nb"></th></tr></thead><tbody>' + lignes + "</tbody></table>" +
      '<p class="centre">' + phrase + "</p>" +
      (etat.resultatsOuverts ? "" :
        '<p class="centre discret petit">Chacun note les repas des autres équipes, à partir du jour du repas. ' +
        "Les notes restent secrètes ; les résultats seront dévoilés le " + echapper(dateLisible(new Date(C.RESULTATS))) + ".</p>")
    );
  }

  // ---------- Noter un repas ----------

  function vueNoter(id, erreur, brouillon) {
    marquerMenu("");
    var eq = equipe(id);
    var e = etatEquipe(id);
    var notes = brouillon || e.mesNotes || {};
    var max = C.NOTE_MAX;

    var html = "";
    C.CRITERES.forEach(function (cr) {
      var cases = "";
      for (var n = 1; n <= max; n++) {
        cases +=
          '<label><input type="radio" name="' + cr.id + '" value="' + n + '"' + (Number(notes[cr.id]) === n ? " checked" : "") + ">" +
          "<span>" + n + "</span></label>";
      }
      var manque = erreur && brouillon && !brouillon[cr.id];
      html +=
        '<fieldset class="critere' + (manque ? " manque" : "") + '" style="border:none;margin:0;padding-left:0;padding-right:0">' +
          '<legend class="critere-titre">' + echapper(cr.nom) + '<span class="critere-aide">' + echapper(cr.aide) + "</span></legend>" +
          '<div class="echelle">' + cases + "</div>" +
          '<div class="bornes"><span>pas du tout</span><span>parfait</span></div>' +
        "</fieldset>";
    });

    afficher(
      "<h2>Le repas de l'équipe " + echapper(de(eq.nom)) + "</h2>" +
      '<p class="centre discret">' + echapper(jourEtDate(eq.jour)) + ", préparé par " + echapper(eq.membres.join(", ")) + ".</p>" +
      '<p class="centre petit">Donnez une note de 1 à ' + max + " pour chaque point. Personne ne saura ce que vous avez mis.</p>" +
      '<form id="form-notes">' +
        (erreur ? messageErreur(erreur) : "") +
        html +
        '<div class="actions">' +
          '<button type="button" class="simple" id="retour">Retour</button>' +
          '<button type="submit">Enregistrer mes notes</button>' +
        "</div>" +
      "</form>"
    );

    document.getElementById("retour").addEventListener("click", function () { vueProgramme(); });
    document.getElementById("form-notes").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var choix = {};
      var manquants = 0;
      C.CRITERES.forEach(function (cr) {
        var coche = ev.target.querySelector('input[name="' + cr.id + '"]:checked');
        if (coche) choix[cr.id] = Number(coche.value); else manquants++;
      });
      if (manquants) {
        return vueNoter(id, manquants === 1 ? "Il manque une note." : "Il manque " + manquants + " notes.", choix);
      }
      var bouton = ev.target.querySelector('button[type="submit"]');
      bouton.disabled = true;
      bouton.textContent = "Enregistrement…";
      api("voter", { equipe: id, notes: choix }).then(function (r) {
        etat = r;
        vueProgramme("Merci ! Vos notes pour l'équipe " + de(eq.nom) + " sont enregistrées.");
      }).catch(function (err) {
        vueNoter(id, err, choix);
      });
    });
  }

  // ---------- Résultats ----------

  function vueResultats(admin) {
    marquerMenu("resultats");
    if (!admin && !etat.resultatsOuverts) {
      afficher(
        "<h2>Les résultats</h2>" +
        '<p class="centre">Patience&hellip;</p>' +
        '<p class="centre">Les résultats seront dévoilés le <strong>' + echapper(dateLisible(new Date(C.RESULTATS))) + "</strong>, " +
        "une fois que toutes les équipes seront passées en cuisine.</p>" +
        '<p class="centre fleuron">&#10086;</p>'
      );
      return;
    }

    afficher('<h2>Les résultats</h2><p class="centre discret">Dépouillement en cours&hellip;</p>');
    api(admin ? "admin" : "resultats").then(function (r) {
      var res = r.resultats;
      var podium = "";
      res.equipes.forEach(function (eq) {
        var info = equipe(eq.id);
        podium +=
          '<tr' + (eq.rang === 1 ? ' class="premier"' : "") + ">" +
            "<td>" + (eq.moyenne === null ? "" : eq.rang === 1 ? "1<sup>er</sup>" : eq.rang + "<sup>e</sup>") + "</td>" +
            "<td>L'équipe " + echapper(de(info.nom)) + ' <span class="cuisiniers">(' + echapper(info.membres.join(", ")) + ")</span></td>" +
            (admin ? '<td class="nb">' + eq.avis + "</td>" : "") +
            '<td class="nb moyenne">' + (eq.moyenne === null ? '<span class="discret">aucune note</span>' : chiffre(eq.moyenne) + " / " + C.NOTE_MAX) + "</td>" +
          "</tr>";
      });

      var prix = "";
      C.CRITERES.forEach(function (cr) {
        var meilleurs = [];
        var top = null;
        res.equipes.forEach(function (eq) {
          var v = eq.criteres[cr.id];
          if (v === null) return;
          if (top === null || v > top + 1e-9) { top = v; meilleurs = [eq.id]; }
          else if (Math.abs(v - top) < 1e-9) meilleurs.push(eq.id);
        });
        if (top === null) return;
        prix += "<li><span>" + echapper(cr.nom) + "</span> l'équipe " +
          meilleurs.map(function (id) { return echapper(de(equipe(id).nom)); }).join(" et ") +
          " (" + chiffre(top) + ")</li>";
      });

      var entete = "<th>Équipe</th>";
      C.CRITERES.forEach(function (cr) { entete += '<th class="nb">' + echapper(majuscule(cr.nom.replace(/^(Le |La |L')/, ""))) + "</th>"; });
      var detail = "";
      res.equipes.forEach(function (eq) {
        detail += "<tr><td>" + echapper(equipe(eq.id).nom) + "</td>";
        C.CRITERES.forEach(function (cr) { detail += '<td class="nb">' + chiffre(eq.criteres[cr.id]) + "</td>"; });
        detail += "</tr>";
      });

      afficher(
        (admin ? '<p class="note-info">Page de contrôle : résultats provisoires, visibles avant la date. ' +
          "Dévoilement prévu le " + echapper(dateLisible(new Date(C.RESULTATS))) + ".</p>" : "") +
        "<h2>Les résultats</h2>" +
        '<p class="centre discret">Le classement de la semaine</p>' +
        '<table class="podium"><thead><tr><th></th><th>Équipe</th>' + (admin ? '<th class="nb">Avis</th>' : "") + '<th class="nb">Moyenne</th></tr></thead><tbody>' + podium + "</tbody></table>" +
        "<h3>Les mentions</h3>" +
        '<ul class="prix">' + prix + "</ul>" +
        "<h3>Le détail des notes</h3>" +
        '<div class="detail"><table><thead><tr>' + entete + "</tr></thead><tbody>" + detail + "</tbody></table></div>" +
        '<p class="discret petit">Moyennes sur ' + C.NOTE_MAX + ". Chaque moyenne est calculée à partir des notes données par chaque personne ; " +
        "quand Grand Maman vote, ses notes comptent double. Les votes sont anonymes : seules les moyennes sont affichées.</p>"
      );
    }).catch(function (e) {
      afficher("<h2>Les résultats</h2>" + messageErreur(e));
    });
  }

  // ---------- Navigation ----------

  menu.addEventListener("click", function (ev) {
    var a = ev.target.closest("a[data-vue]");
    if (!a) return;
    ev.preventDefault();
    aller(a.getAttribute("data-vue"));
  });

  contenu.addEventListener("click", function (ev) {
    var n = ev.target.closest("[data-noter]");
    if (n) { ev.preventDefault(); return vueNoter(n.getAttribute("data-noter")); }
    var a = ev.target.closest("a[data-vue]");
    if (a) { ev.preventDefault(); aller(a.getAttribute("data-vue")); }
  });

  function aller(vue) {
    if (vue === "sortir") return sortir();
    if (!etat) return vueEntree();
    // On rafraîchit l'état pour suivre l'ouverture des votes et des résultats.
    api("entrer").then(function (r) {
      etat = r;
      if (vue === "resultats") vueResultats(); else vueProgramme();
    }).catch(function (e) { vueEntree(e); });
  }

  // ---------- Démarrage ----------

  if (window.MODE_ADMIN) {
    vueResultats(true);
    return;
  }

  try { session = JSON.parse(localStorage.getItem(CLE_SESSION)); } catch (e) { session = null; }
  if (session && session.votant) entrer(false); else vueEntree();
})();
