// Volley 4x4 — moteur du jeu. Les schémas sont dans schemas.js.
const CLE = "volley4x4-v1";
const app = document.getElementById("app");
const SCHEMAS = window.SCHEMAS;

const SITUATIONS = {
  service: { titre: "Au service", sous: "Ton équipe sert" },
  reception: { titre: "En réception", sous: "L'adversaire sert" },
  defense: { titre: "En défense", sous: "Pendant l'échange" },
  regles: { titre: "Les règles", sous: "Quiz du 4 contre 4" }
};
const COULEURS = { P: "#ff8a3c", A: "#37d67a", B: "#ffc928", C: "#5ec8ff" };
const nomJoueur = j => (j === "P" ? "le passeur (P)" : j);

// ---------- Points ----------
// Appelée à chaque réponse. juste : vrai ou faux ; tempsMs : temps de réponse
// en millisecondes ; serie : nombre de bonnes réponses d'affilée, celle-ci comprise.
// faute : vrai si la place choisie est une faute de position (elle fait perdre des points).
function calculerPoints({ juste, tempsMs, serie, faute }) {
  if (faute) return -5; // barème provisoire
  // TODO(human) : règle de points (vitesse, série…). En attendant : 10 points par bonne réponse.
  return juste ? 10 : 0;
}

// ---------- Règlement FFVolley M13 ----------
// Contrôle un placement au moment du service (première étape d'un schéma) :
// celui du schéma lui-même, ou celui que l'enfant vient de proposer.
function verifierReglement(schema, etape = 0, positions = schema.etapes[0] && schema.etapes[0].positions) {
  if (etape !== 0 || !positions) return [];
  const p = {}, ecarts = [];
  for (const j in schema.postes) p[schema.postes[j]] = positions[j];
  if (schema.situation === "reception") {
    if (!(p[4][0] < p[3][0] && p[3][0] < p[2][0]))
      ecarts.push("Les avants doivent être dans l'ordre 4, 3, 2 de gauche à droite.");
    if (!(p[1][1] > Math.max(p[2][1], p[3][1], p[4][1])))
      ecarts.push("L'arrière (1) doit être derrière les trois avants.");
  }
  if (schema.situation === "service" && p[1][1] <= 7)
    ecarts.push("Le serveur doit être derrière la ligne de fond.");
  return ecarts;
}

// ---------- Sauvegarde ----------
const VIDE = () => ({ moi: null, avatar: null, pseudo: "", points: 0, meilleureSerie: 0, etoiles: {}, parcours: {}, succes: [], eclair: false });
let sauvegardeEnPanne = false;
let sauvegarde = lire();
let serie = 0;
// Une sauvegarde ancienne ou abîmée ne doit jamais bloquer le jeu : chaque champ est contrôlé,
// et ce qui est illisible reprend sa valeur de départ.
function lire() {
  const s = VIDE();
  let lu = {};
  try { lu = JSON.parse(localStorage.getItem(CLE) || "{}") || {}; } catch (e) { /* illisible : on repart de zéro */ }
  const objet = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const etoilesSures = v => Object.fromEntries(Object.entries(objet(v)).filter(([, n]) => [0, 1, 2, 3].includes(n)));
  if (["P", "A", "B", "C"].includes(lu.moi)) s.moi = lu.moi;
  if (typeof lu.avatar === "string") s.avatar = lu.avatar;
  if (typeof lu.pseudo === "string") s.pseudo = lu.pseudo.slice(0, 12);
  if (Number.isFinite(lu.points)) s.points = lu.points;
  if (Number.isFinite(lu.meilleureSerie)) s.meilleureSerie = lu.meilleureSerie;
  s.etoiles = etoilesSures(lu.etoiles);
  for (const j in objet(lu.parcours)) s.parcours[j] = etoilesSures(lu.parcours[j]);
  if (Array.isArray(lu.succes)) s.succes = lu.succes.filter(x => typeof x === "string");
  s.eclair = lu.eclair === true;
  return s;
}
function ecrire() {
  try { localStorage.setItem(CLE, JSON.stringify(sauvegarde)); sauvegardeEnPanne = false; }
  catch (e) { sauvegardeEnPanne = true; }
}
const totalEtoiles = () => Object.values(sauvegarde.etoiles).reduce((a, b) => a + b, 0);

const SUCCES = [
  { id: "premier", titre: "Premier ballon", texte: "Termine un premier schéma",
    test: s => Object.keys(s.etoiles).length >= 1 },
  { id: "sansfaute", titre: "Sans faute", texte: "3 étoiles sur un schéma",
    test: s => Object.values(s.etoiles).some(n => n === 3) },
  { id: "serie5", titre: "En feu", texte: "5 bonnes réponses d'affilée",
    test: s => s.meilleureSerie >= 5 },
  { id: "eclair", titre: "Éclair", texte: "Une bonne réponse en moins de 3 secondes",
    test: s => s.eclair },
  { id: "arbitre", titre: "Arbitre", texte: "3 étoiles au quiz des règles",
    test: s => s.etoiles["regles-m13"] === 3 },
  { id: "complet", titre: "Joueur complet", texte: "Un schéma terminé au service, en réception et en défense",
    test: s => ["service", "reception", "defense"].every(sit => SCHEMAS.some(x => x.situation === sit && x.id in s.etoiles)) },
  { id: "champion", titre: "Champion", texte: "3 étoiles partout",
    test: s => SCHEMAS.every(x => s.etoiles[x.id] === 3) }
];

// ---------- Dessins ----------
const etoile = pleine => `<svg viewBox="0 0 24 24"><path d="M12 2l3 6.6 7 .8-5.2 4.8 1.5 7-6.3-3.6-6.3 3.6 1.5-7L2 9.400l7-.8z" fill="${pleine ? "#ffc928" : "#c9cde0"}" stroke="#0b1030" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const etoiles = n => `<span class="etoiles">${[1, 2, 3].map(i => etoile(i <= n)).join("")}</span>`;
const medaille = gagne => `<svg viewBox="0 0 24 24"><path d="M7 2h10l-2.500 7h-5z" fill="${gagne ? "#5ec8ff" : "#c9cde0"}" stroke="#0b1030" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="15" r="6.500" fill="${gagne ? "#ffc928" : "#c9cde0"}" stroke="#0b1030" stroke-width="1.6"/></svg>`;
const eclairIcone = `<svg viewBox="0 0 24 24"><path d="M13 2L4 14h6l-1 8 9-12h-6z" fill="#ffc928" stroke="#0b1030" stroke-width="1.6" stroke-linejoin="round"/></svg>`;

const vers = ([x, y]) => `transform:translate(${x * 100}px,${y * 100}px)`;

// Avatars : douze personnages dessinés, au choix de l'enfant. Aucune photo.
const AVATARS = ["renard", "couettes bleues", "robot", "rouquin", "requin", "casquette", "dragon", "ninja",
  "astronaute", "panda", "casque audio", "chat pirate"].map((nom, k) => ({ id: String(k + 1).padStart(2, "0"), nom }));
// La variante en un seul fichier (construire.py) range les images dans AVATARS_INTEGRES.
const imageAvatar = a => (window.AVATARS_INTEGRES || {})[a.id] || `avatars/${a.id}.jpg`;
const dessinAvatar = a => `<image href="${imageAvatar(a)}" x="-37" y="-37" width="74" height="74" preserveAspectRatio="xMidYMid slice"/>`;
const monAvatar = () => AVATARS.find(a => a.id === sauvegarde.avatar);
const vignette = a => `<img src="${imageAvatar(a)}" alt="${a.nom}">`;
const propre = t => t.replace(/[<>&"]/g, "");

function joueur(n, pos, moi, cache) {
  return `<g class="joueur${moi ? " moi" : ""}" data-poste="${n}" style="${vers(pos)}${cache ? ";opacity:0" : ""}">
    ${moi ? `<circle class="halo" r="64" fill="#fff"/>` : ""}
    <circle cx="-30" cy="-34" r="13" fill="${COULEURS[n]}" stroke="#0b1030" stroke-width="6"/>
    <circle cx="30" cy="-34" r="13" fill="${COULEURS[n]}" stroke="#0b1030" stroke-width="6"/>
    <circle r="44" fill="${COULEURS[n]}" stroke="#0b1030" stroke-width="7"/>
    ${n === sauvegarde.moi && monAvatar()
      ? `<g clip-path="url(#rond)">${dessinAvatar(monAvatar())}</g>
         <circle cx="34" cy="32" r="19" fill="${COULEURS[n]}" stroke="#0b1030" stroke-width="5"/>
         <text x="34" y="41" text-anchor="middle" font-size="26" font-weight="900" fill="#0b1030">${n}</text>`
      : `<text y="17" text-anchor="middle" font-size="50" font-weight="900" fill="#0b1030">${n}</text>`}
  </g>`;
}

// Demi-terrain vu du dessus : filet en haut (trait entre deux poteaux), ligne des 3 m.
function terrain(positions, { ballon = null, moi = null, moiCache = false, attaque = null } = {}) {
  return `<svg class="terrain" viewBox="-50 -70 800 920" font-family="inherit">
    <defs><clipPath id="rond"><circle r="36"/></clipPath></defs>
    <rect x="-50" y="-70" width="800" height="920" fill="#1f8a5b"/>
    <rect width="700" height="700" fill="#f2a45c"/>
    <rect width="700" height="300" fill="#e98f45"/>
    <rect width="700" height="700" fill="none" stroke="#fff" stroke-width="8"/>
    <line x1="0" y1="300" x2="700" y2="300" stroke="#fff" stroke-width="8"/>
    <text x="688" y="288" text-anchor="end" font-size="28" font-weight="900" fill="#fff" opacity=".85">3 m</text>
    <line x1="-28" y1="0" x2="728" y2="0" stroke="#0b1030" stroke-width="12"/>
    <circle cx="-28" r="15" fill="#0b1030"/><circle cx="728" r="15" fill="#0b1030"/>
    <text x="350" y="-28" text-anchor="middle" font-size="28" font-weight="900" fill="#fff" opacity=".85">FILET</text>
    <circle class="cible" r="56" fill="none" stroke="#fff" stroke-width="10" stroke-dasharray="18 12" style="display:none"/>
    <g class="fleche" style="${fleche(attaque)}"><path d="M0 -62 V-14 M-16 -30 L0 -12 L16 -30" fill="none" stroke="#ff5468" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>
    ${Object.keys(positions).map(n => joueur(n, positions[n], n === moi, n === moi && moiCache)).join("")}
    <g class="ballon" style="${vers(ballon || [3.5, 3.5])};opacity:${ballon ? 1 : 0}">
      <circle r="24" fill="#fff" stroke="#0b1030" stroke-width="6"/>
      <path d="M-22 -6 Q0 -22 22 -6 M-18 14 Q0 0 18 14" fill="none" stroke="#2b46c8" stroke-width="5"/>
    </g>
  </svg>`;
}

const fleche = cote => (cote ? `transform:translate(${cote === "gauche" ? 120 : 580}px,0px)` : "display:none");

function deplacer(svg, positions, ballon, attaque) {
  svg.querySelector(".fleche").style.cssText = fleche(attaque);
  for (const n in positions) svg.querySelector(`[data-poste="${n}"]`).style.cssText = vers(positions[n]);
  const b = svg.querySelector(".ballon");
  if (ballon) b.style.cssText = vers(ballon) + ";opacity:1"; else b.style.opacity = 0;
}

// ---------- Écrans ----------
function voir(html) { app.innerHTML = html; window.scrollTo(0, 0); }
function clic(sel, fn) { app.querySelectorAll(sel).forEach(el => el.addEventListener("click", () => fn(el))); }
const barre = (titre, extra = "") => `<div class="barre"><button class="retour">Retour</button><h2>${titre}</h2>${extra}</div>`;

function quiEsTu() {
  const complet = monAvatar() && sauvegarde.pseudo;   // profil déjà fait : on peut revenir au menu sans rien changer
  voir(`${complet ? barre("Change de poste") : "<h1>Qui es-tu ?</h1>"}
    <div class="cartes">${Object.keys(COULEURS).map(j => `<button class="carte" data-moi="${j}" style="background:${COULEURS[j]}"><span class="gros" style="text-shadow:none">${j}</span><small>${j === "P" ? "Passeur" : "Joueur " + j}</small></button>`).join("")}</div>
    <div class="centre"><button class="retour" id="coach">Coach</button></div>
    ${complet ? '<p class="centre rotation">Tes étoiles sont gardées pour chaque poste.</p><div class="centre"><button class="retour" id="avatar">Changer d\'avatar ou de pseudo</button></div>' : ""}`);
  if (complet) { clic(".barre .retour", accueil); clic("#avatar", profil); }
  clic("#coach", porteCoach);
  clic("[data-moi]", el => {
    // Les étoiles valent pour un joueur : on range celles du joueur quitté et on reprend celles du nouveau.
    const nouveau = el.dataset.moi;
    if (sauvegarde.moi && sauvegarde.moi !== nouveau) {
      sauvegarde.parcours[sauvegarde.moi] = sauvegarde.etoiles;
      sauvegarde.etoiles = sauvegarde.parcours[nouveau] || {};
    }
    sauvegarde.moi = nouveau; ecrire(); accueil();   // accueil renvoie vers le profil tant qu'il n'est pas fait
  });
}

function profil() {
  let choisi = monAvatar() ? sauvegarde.avatar : null;
  voir(`${barre("Ton avatar")}
    <div class="avatars">${AVATARS.map(a => `<button class="avatar${a.id === choisi ? " choisi" : ""}" data-avatar="${a.id}" aria-label="${a.nom}">${vignette(a)}</button>`).join("")}</div>
    <input id="pseudo" type="text" maxlength="12" placeholder="Ton pseudo" autocomplete="off" autocapitalize="words" value="${propre(sauvegarde.pseudo)}">
    <p class="centre rotation">Choisis un pseudo, pas ton vrai nom.</p>
    <button id="ok">C'est parti</button>`);
  clic(".barre .retour", quiEsTu);
  const pret = () => { app.querySelector("#ok").disabled = !choisi || !propre(app.querySelector("#pseudo").value).trim(); };
  clic("[data-avatar]", el => {
    choisi = el.dataset.avatar;
    app.querySelectorAll(".avatar").forEach(b => b.classList.toggle("choisi", b === el));
    pret();
  });
  app.querySelector("#pseudo").addEventListener("input", pret);
  pret();
  clic("#ok", () => {
    sauvegarde.avatar = choisi;
    sauvegarde.pseudo = propre(app.querySelector("#pseudo").value).trim();
    ecrire(); accueil();
  });
}

// Parcours : les schémas un par un, dans l'ordre du fichier.
const ouvrir = s => (s.etapes.length ? regarder(s) : quiz(s));
const prochain = () => SCHEMAS.find(s => !(s.id in sauvegarde.etoiles)) || SCHEMAS[0];

function accueil() {
  if (!sauvegarde.moi) return quiEsTu();
  if (!monAvatar() || !sauvegarde.pseudo) return profil();
  voir(`<h1>Bidouille</h1>
    <p class="centre rotation">Volley 4 contre 4</p>
    ${sauvegardeEnPanne ? '<div class="alerte">Cet appareil refuse de garder ta progression : elle sera perdue en fermant le jeu.</div>' : ""}
    <div class="compteurs">
      <span class="compteur">${etoile(true)}${totalEtoiles()}</span>
      <span class="compteur">${eclairIcone}${sauvegarde.points} pts</span>
      <button class="retour moi" id="moi" style="background:${COULEURS[sauvegarde.moi]}">${vignette(monAvatar())}${propre(sauvegarde.pseudo)} · ${sauvegarde.moi}</button>
    </div>
    <button id="jouer">${prochain().titre === SCHEMAS[0].titre ? "Jouer" : "Continuer : " + prochain().titre}</button>
    <div class="cartes">
      ${Object.entries(SITUATIONS).map(([cle, s]) => `<button class="carte ${cle}" data-sit="${cle}"><span>${s.titre}</span><small>${s.sous}</small></button>`).join("")}
      <button class="carte large" id="poste"><span>Changer de poste</span><small style="margin-left:10px">Tu joues ${sauvegarde.moi === "P" ? "passeur" : "joueur " + sauvegarde.moi}</small></button>
      <button class="carte large" id="succes">${medaille(true).replace("<svg", '<svg width="34" height="34"')}<span style="margin-left:10px">Succès ${sauvegarde.succes.length} / ${SUCCES.length}</span></button>
    </div>`);
  clic("[data-sit]", el => liste(el.dataset.sit));
  clic("#succes", ecranSucces);
  clic("#moi", quiEsTu);
  clic("#poste", quiEsTu);
  clic("#jouer", () => ouvrir(prochain()));
}

function liste(sit) {
  const schemas = SCHEMAS.filter(s => s.situation === sit);
  voir(barre(SITUATIONS[sit].titre) + schemas.map(s =>
    `<button class="ligne" data-id="${s.id}"><span>${s.titre}${s.exemple ? '<span class="etiquette">exemple</span>' : ""}</span>${etoiles(sauvegarde.etoiles[s.id] || 0)}</button>`).join(""));
  clic(".retour", accueil);
  clic("[data-id]", el => {
    ouvrir(SCHEMAS.find(x => x.id === el.dataset.id));
  });
}

function regarder(s) {
  let i = 0;
  const ecarts = verifierReglement(s);
  voir(barre(s.titre)
    + ecarts.map(e => `<div class="alerte">Règlement : ${e}</div>`).join("")
    + `<p class="centre rotation">${[1, 2, 3, 4].map(n => `poste ${n} : ${Object.keys(s.postes).find(j => s.postes[j] === n)}`).join(" · ")}</p>`
    + terrain(s.etapes[0].positions, { ballon: s.etapes[0].ballon })
    + `<div class="pas">${s.etapes.map(() => "<i></i>").join("")}</div>
       <div class="bulle" id="texte"></div>
       <div class="actions"><button class="second" id="revoir">Revoir</button><button id="suite"></button></div>`);
  const svg = app.querySelector("svg");
  const maj = () => {
    const e = s.etapes[i];
    deplacer(svg, e.positions, e.ballon, e.attaque);
    app.querySelector("#texte").textContent = e.texte;
    app.querySelectorAll(".pas i").forEach((el, k) => el.classList.toggle("on", k <= i));
    app.querySelector("#suite").textContent = i < s.etapes.length - 1 ? "Suivant" : "À toi de jouer";
  };
  maj();
  clic(".retour", () => liste(s.situation));
  clic("#revoir", () => { i = 0; maj(); });
  clic("#suite", () => { if (i < s.etapes.length - 1) { i++; maj(); } else quiz(s); });
}

// Sans questions écrites : le joueur choisi par l'enfant est à placer à chaque étape du schéma.
function tirerQuestions(s) {
  const j = sauvegarde.moi;
  return s.etapes.map((e, k) => ({
    type: "placer", joueur: j, etape: k, tolerance: 1.2,
    consigne: `${s.titre.split(" ").pop()} — tu es ${nomJoueur(j)}. ${e.question}`,
    explication: (e.roles && e.roles[j]) || e.texte
  }));
}

function quiz(s) {
  let i = 0, bonnes = 0, gagnes = 0;
  const qs = s.questions || tirerQuestions(s);

  const question = () => {
    const q = qs[i];
    const debut = performance.now();
    const tete = barre(s.titre, `<span class="compteur">${i + 1} / ${qs.length}</span>`)
      + `<div class="bulle" id="consigne">${q.consigne}</div>`;

    const repondre = (juste, faute) => {
      const tempsMs = performance.now() - debut;
      serie = juste ? serie + 1 : 0;
      if (juste) bonnes++;
      const pts = calculerPoints({ juste, tempsMs, serie, faute: !!faute });
      gagnes += pts;
      sauvegarde.points = Math.max(0, sauvegarde.points + pts);
      sauvegarde.meilleureSerie = Math.max(sauvegarde.meilleureSerie, serie);
      if (juste && tempsMs < 3000) sauvegarde.eclair = true;
      ecrire();
      const b = app.querySelector("#consigne");
      b.className = "bulle " + (juste ? "juste" : "faux");
      b.innerHTML = `<b>${juste ? "Bien joué !" : faute ? "Faute de position !" : "Pas tout à fait."}${pts ? (pts > 0 ? " +" : " −") + Math.abs(pts) + " pts" : ""}</b>${faute ? faute + " " : ""}${q.explication}`;
      const fin = i === qs.length - 1;
      // Étoiles et succès sont enregistrés dès la dernière réponse, même si l'enfant ferme l'application ensuite.
      const bilan = fin ? enregistrer(s, bonnes, qs.length) : null;
      app.querySelector("#bas").innerHTML = `<button id="suite">${fin ? "Voir mon résultat" : "Suivant"}</button>`;
      clic("#suite", () => { if (fin) resultat(s, bonnes, gagnes, qs.length, bilan); else { i++; question(); } });
    };

    if (q.type === "choix") {
      const ordre = q.options.map((_, k) => k).sort(() => Math.random() - 0.5);
      voir(tete + `<div class="options">${ordre.map(k => `<button data-k="${k}">${q.options[k]}</button>`).join("")}</div><div class="actions" id="bas"></div>`);
      clic("[data-k]", el => {
        const k = +el.dataset.k;
        app.querySelectorAll("[data-k]").forEach(b => {
          b.disabled = true;
          if (+b.dataset.k === q.bonne) b.classList.add("bonne");
        });
        if (k !== q.bonne) el.classList.add("mauvaise");
        repondre(k === q.bonne);
      });
    } else {
      const etape = s.etapes[q.etape];
      const cible = etape.positions[q.joueur];
      const positions = Object.assign({}, etape.positions, { [q.joueur]: [3.5, 8] });
      let choix = null, fini = false;
      voir(tete + terrain(positions, { ballon: etape.ballon, moi: q.joueur, moiCache: true, attaque: etape.attaque }).replace('class="terrain"', 'class="terrain jouable"')
        + `<div class="actions" id="bas"><button id="valider" disabled>Touche le terrain</button></div>`);
      const svg = app.querySelector("svg");
      const moi = svg.querySelector(".moi");
      svg.addEventListener("pointerdown", e => {
        if (fini) return;
        const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        choix = [Math.min(6.7, Math.max(0.3, pt.x / 100)), Math.min(8.1, Math.max(0.4, pt.y / 100))];
        moi.style.cssText = vers(choix);
        const v = app.querySelector("#valider");
        v.disabled = false; v.textContent = "Valider";
      });
      clic("#valider", () => {
        fini = true;
        // Une place proche de la bonne mais contraire au règlement reste une faute.
        const faute = verifierReglement(s, q.etape, Object.assign({}, etape.positions, { [q.joueur]: choix }))[0];
        const juste = !faute && Math.hypot(choix[0] - cible[0], choix[1] - cible[1]) <= q.tolerance;
        const c = svg.querySelector(".cible");
        c.style.cssText = vers(cible);
        if (!juste) setTimeout(() => { moi.style.cssText = vers(cible); }, 700);
        repondre(juste, faute);
      });
    }
    clic(".retour", () => liste(s.situation));
  };
  question();
}

function enregistrer(s, bonnes, total) {
  const part = bonnes / total;
  const n = part === 1 ? 3 : part >= 0.6 ? 2 : part > 0 ? 1 : 0;
  sauvegarde.etoiles[s.id] = Math.max(sauvegarde.etoiles[s.id] || 0, n);
  const nouveaux = SUCCES.filter(x => !sauvegarde.succes.includes(x.id) && x.test(sauvegarde));
  nouveaux.forEach(x => sauvegarde.succes.push(x.id));
  ecrire();
  return { n, nouveaux };
}

function resultat(s, bonnes, gagnes, total, { n, nouveaux }) {
  const suivant = SCHEMAS[SCHEMAS.indexOf(s) + 1];
  voir(`<h1>${n === 3 ? "Parfait !" : n ? "Bien joué !" : "On réessaie ?"}</h1>
    <div class="grandes-etoiles">${[1, 2, 3].map(k => etoile(k <= n)).join("")}</div>
    <p class="centre">${bonnes} bonne${bonnes > 1 ? "s" : ""} réponse${bonnes > 1 ? "s" : ""} sur ${total}</p>
    <p class="centre gros">${gagnes < 0 ? "−" : "+"}${Math.abs(gagnes)} pts</p>
    ${nouveaux.map(x => `<div class="nouveau">${medaille(true)}<span>Succès débloqué : ${x.titre}</span></div>`).join("")}
    <div class="actions"><button class="second" id="rejouer">Rejouer</button><button id="continuer">${suivant ? "Suivant : " + suivant.titre : "Terminé !"}</button></div>
    <div class="centre"><button class="retour" id="menu">Menu</button></div>`);
  clic("#rejouer", () => ouvrir(s));
  clic("#continuer", () => (suivant ? ouvrir(suivant) : accueil()));
  clic("#menu", accueil);
}

function ecranSucces() {
  voir(barre("Succès") + SUCCES.map(x => {
    const ok = sauvegarde.succes.includes(x.id);
    return `<div class="succes${ok ? "" : " verrou"}">${medaille(ok)}<span>${x.titre}<small>${x.texte}</small></span></div>`;
  }).join(""));
  clic(".retour", accueil);
}

// ---------- Coach ----------
// La coach modifie les schémas sur son appareil, puis les exporte ; une fois publiés
// (fichier equipe.js), ils remplacent ceux de schemas.js chez tous les joueurs.
const CLE_COACH = "bidouille-coach";
const JOUEURS = ["P", "A", "B", "C"];
const EQUIPE = window.EQUIPE || {};
const copie = v => JSON.parse(JSON.stringify(v));
const ORIGINE = Object.fromEntries(SCHEMAS.map(s => [s.id, copie(s.etapes)]));

// Une phase lue dans une sauvegarde ou un fichier : on ne garde que ce qui a la bonne forme.
const point = v => (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? [v[0], v[1]] : null);
function etapeSure(e) {
  if (!e || typeof e !== "object") return null;
  const texte = t => (typeof t === "string" ? propre(t).slice(0, 300) : "");
  const positions = {}, roles = {};
  for (const j of JOUEURS) {
    positions[j] = point((e.positions || {})[j]);
    if (!positions[j]) return null;
    roles[j] = texte((e.roles || {})[j]);
  }
  return { texte: texte(e.texte), question: texte(e.question), roles, positions, ballon: point(e.ballon),
    attaque: ["gauche", "droite"].includes(e.attaque) ? e.attaque : null };
}
function schemasSurs(v) {
  const surs = {};
  for (const s of SCHEMAS) {
    const m = v && typeof v === "object" && v[s.id];
    if (!s.etapes.length || !m || !Array.isArray(m.etapes) || !m.etapes.length) continue;
    const etapes = m.etapes.map(etapeSure);
    if (etapes.every(Boolean)) surs[s.id] = { etapes };
  }
  return surs;
}
// Garde-fou contre les curieux, pas un coffre-fort : le code du jeu est public.
function empreinte(t) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const c of "bidouille:" + t) { const k = c.codePointAt(0); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return [b, a].map(n => (n >>> 0).toString(16).padStart(8, "0")).join("");
}

const PUBLIES = schemasSurs(EQUIPE.schemas);
const coach = (() => {
  let lu = {};
  try { lu = JSON.parse(localStorage.getItem(CLE_COACH) || "{}") || {}; } catch (e) { /* illisible : rien de modifié */ }
  return { code: typeof lu.code === "string" ? lu.code : null, schemas: schemasSurs(lu.schemas) };
})();
const ecrireCoach = () => { try { localStorage.setItem(CLE_COACH, JSON.stringify(coach)); } catch (e) { sauvegardeEnPanne = true; } };
// Ordre de priorité : ce que la coach a modifié ici, puis ce qui est publié pour l'équipe, puis schemas.js.
function appliquer() {
  for (const s of SCHEMAS) s.etapes = copie((coach.schemas[s.id] || PUBLIES[s.id] || { etapes: ORIGINE[s.id] }).etapes);
}
appliquer();

let coachOuvert = false;
function porteCoach() {
  if (coachOuvert) return coachMenu();
  const attendu = typeof EQUIPE.codeCoach === "string" ? EQUIPE.codeCoach : coach.code;
  voir(`${barre("Coach")}
    <p class="centre rotation">${attendu ? "Entre le code coach." : "Première fois : choisis ton code coach, 4 caractères au moins. Garde-le pour toi."}</p>
    <input class="champ" id="code" type="password" maxlength="20" placeholder="Code coach" autocomplete="off">
    <div class="bulle faux" id="refus" style="display:none">${attendu ? "Ce n'est pas le bon code." : "Il faut 4 caractères au moins."}</div>
    <button id="ok">Entrer</button>`);
  clic(".barre .retour", accueil);
  clic("#ok", () => {
    const saisi = app.querySelector("#code").value.trim();
    if (attendu ? empreinte(saisi) !== attendu : saisi.length < 4) { app.querySelector("#refus").style.display = ""; return; }
    if (!attendu) { coach.code = empreinte(saisi); ecrireCoach(); }
    coachOuvert = true; coachMenu();
  });
}

function coachMenu(message = "") {
  voir(`${barre("Coach")}${message ? `<div class="bulle juste">${message}</div>` : ""}
    <p class="centre rotation">Touche un schéma pour le modifier. Tes changements restent sur cet appareil : exporte-les pour les donner à l'équipe.</p>
    ${SCHEMAS.filter(s => s.etapes.length).map(s => `<button class="ligne" data-id="${s.id}"><span>${s.titre}${s.id in coach.schemas ? '<span class="etiquette">modifié</span>' : ""}</span><small>${s.etapes.length} phase${s.etapes.length > 1 ? "s" : ""}</small></button>`).join("")}
    <button id="export">Exporter pour l'équipe</button>`);
  clic(".barre .retour", accueil);
  clic("[data-id]", el => coachSchema(SCHEMAS.find(x => x.id === el.dataset.id)));
  clic("#export", exporter);
}

function exporter() {
  const donnees = { format: "bidouille-equipe-1", date: new Date().toISOString().slice(0, 10),
    codeCoach: typeof EQUIPE.codeCoach === "string" ? EQUIPE.codeCoach : coach.code,
    schemas: Object.assign({}, PUBLIES, coach.schemas) };
  const fichier = new File([JSON.stringify(donnees)], "bidouille-schemas.txt", { type: "text/plain" });
  if (navigator.canShare && navigator.canShare({ files: [fichier] }))
    return navigator.share({ files: [fichier], title: "Schémas Bidouille" }).catch(() => {});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(fichier); a.download = fichier.name; a.click();
}

// Une phase à la fois : on choisit un joueur (ou le ballon), on touche le terrain, on écrit le rôle de chacun.
function coachSchema(s, etapes = s.etapes.map(etapeSure), i = 0) {
  const e = etapes[i];
  let choisi = "P";
  const ecarts = () => verifierReglement(s, i, e.positions).map(x => `<div class="alerte">Règlement : ${x}</div>`).join("");
  voir(`${barre(s.titre)}
    <div class="puces">${etapes.map((_, k) => `<button class="puce${k === i ? " choisi" : ""}" data-etape="${k}">Phase ${k + 1}</button>`).join("")}<button class="puce" id="plus" aria-label="Ajouter une phase">+</button></div>
    <div id="ecarts">${ecarts()}</div>
    ${terrain(e.positions, { ballon: e.ballon, attaque: e.attaque }).replace('class="terrain"', 'class="terrain jouable"')}
    <p class="centre rotation">Choisis qui déplacer, puis touche le terrain.</p>
    <div class="puces">${[...JOUEURS, "ballon"].map(j => `<button class="puce${j === choisi ? " choisi" : ""}" data-qui="${j}"${COULEURS[j] ? ` style="background:${COULEURS[j]}"` : ""}>${j === "ballon" ? "Ballon" : j}</button>`).join("")}</div>
    <label class="champ">Attaque adverse<select id="attaque">${[["", "Aucune"], ["gauche", "À gauche"], ["droite", "À droite"]].map(([v, t]) => `<option value="${v}"${(e.attaque || "") === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="champ">Ce qu'on explique aux joueurs<textarea id="texte" rows="3" maxlength="300">${e.texte}</textarea></label>
    <label class="champ">La question du quiz<input id="question" maxlength="300" value="${e.question}"></label>
    ${JOUEURS.map(j => `<label class="champ">Rôle de ${j}<input data-role="${j}" maxlength="300" value="${e.roles[j]}"></label>`).join("")}
    <div class="actions"><button class="second" id="oter"${etapes.length < 2 ? " disabled" : ""}>Supprimer la phase</button><button id="garder">Enregistrer</button></div>
    ${s.id in coach.schemas ? '<div class="centre"><button class="retour" id="origine">Annuler mes modifications</button></div>' : ""}`);
  const svg = app.querySelector("svg");
  // Les textes saisis sont repris avant de changer d'écran.
  const capter = () => {
    e.texte = propre(app.querySelector("#texte").value).trim();
    e.question = propre(app.querySelector("#question").value).trim();
    app.querySelectorAll("[data-role]").forEach(el => { e.roles[el.dataset.role] = propre(el.value).trim(); });
  };
  const arrondi = (v, min, max) => Math.round(Math.min(max, Math.max(min, v)) * 10) / 10;
  svg.addEventListener("pointerdown", ev => {
    const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const x = arrondi(pt.x / 100, 0.3, 6.7);
    if (choisi === "ballon") e.ballon = [x, arrondi(pt.y / 100, -0.4, 8.1)];
    else e.positions[choisi] = [x, arrondi(pt.y / 100, 0.4, 8.1)];
    deplacer(svg, e.positions, e.ballon, e.attaque);
    app.querySelector("#ecarts").innerHTML = ecarts();
  });
  clic("[data-qui]", el => {
    choisi = el.dataset.qui;
    app.querySelectorAll("[data-qui]").forEach(b => b.classList.toggle("choisi", b === el));
  });
  app.querySelector("#attaque").addEventListener("change", ev => {
    e.attaque = ev.target.value || null;
    deplacer(svg, e.positions, e.ballon, e.attaque);
  });
  clic("[data-etape]", el => { capter(); coachSchema(s, etapes, +el.dataset.etape); });
  clic("#plus", () => { capter(); etapes.push(copie(e)); coachSchema(s, etapes, etapes.length - 1); });
  clic("#oter", () => { etapes.splice(i, 1); coachSchema(s, etapes, Math.max(0, i - 1)); });
  clic("#garder", () => {
    capter();
    coach.schemas[s.id] = { etapes: copie(etapes) }; ecrireCoach(); appliquer();
    coachMenu(`${s.titre} : enregistré.`);
  });
  clic("#origine", () => { delete coach.schemas[s.id]; ecrireCoach(); appliquer(); coachMenu(`${s.titre} : modifications annulées.`); });
  clic(".barre .retour", () => coachMenu());
}

accueil();
