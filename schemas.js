// Schémas tactiques — volley M13 en 4 contre 4.
// Source : les deux feuilles de la coach (« Positions volley.pdf », 23/12/2026) et son commentaire oral du même jour.
// Système de jeu : « en carré ».
// Ce fichier ne contient que des données : on corrige ou on ajoute un schéma ici,
// sans toucher au jeu (app.js).
//
// Repère : demi-terrain de 7 m x 7 m vu du dessus, filet en haut.
//   x = 0 (ligne de gauche) … 7 (ligne de droite), en regardant le filet
//   y = 0 (filet) … 3 (ligne des 3 m) … 7 (ligne de fond) ; y > 7 = derrière le terrain
// Joueurs : P = passeur, A, B, C.
// Rotations : P1, P4, P3, P2 = le passeur est au poste 1, 4, 3, 2.
// Postes (FFVolley M13) : 1 = arrière, 2 = avant droit, 3 = avant-centre, 4 = avant gauche.

(function () {
  // Pour chaque rotation : le poste de chacun (losange dessiné à côté des schémas de service),
  // et, en défense, qui est au filet à gauche, au filet à droite et au fond.
  const ROTATIONS = {
    P1: { postes: { P: 1, A: 2, B: 3, C: 4 }, filetG: "C", filetD: "A", fond: "B" },
    P4: { postes: { A: 1, B: 2, C: 3, P: 4 }, filetG: "C", filetD: "B", fond: "A" },
    P3: { postes: { B: 1, C: 2, P: 3, A: 4 }, filetG: "A", filetD: "C", fond: "B" },
    P2: { postes: { C: 1, P: 2, A: 3, B: 4 }, filetG: "B", filetD: "A", fond: "C" }
  };

  // Service : placement de l'équipe quand elle sert. Le serveur est le joueur du poste 1.
  const SERVICE = {
    P1: { C: [2, 1], A: [4.5, 1], B: [2, 4.8], P: [3.5, 7.7] },
    P4: { C: [2.2, 1], B: [4.2, 1], P: [5.5, 4], A: [3.5, 7.7] },
    P3: { A: [2, 1], C: [4.2, 1], P: [5.2, 4.5], B: [3, 7.7] },
    P2: { B: [2, 1], A: [5, 1], P: [5.8, 4.5], C: [3.2, 7.7] }
  };

  // Réception : placement quand l'adversaire sert.
  const RECEPTION = {
    P1: { C: [1.5, 4.9], B: [3.5, 4.9], A: [5.3, 4.9], P: [5.3, 6.2] },
    P4: { P: [0.8, 0.8], C: [1.6, 4.5], A: [3.5, 4.9], B: [5.5, 4.5] },
    P3: { P: [3.5, 0.8], A: [1.3, 4.3], B: [3.5, 5], C: [5.5, 4.3] },
    P2: { P: [5.8, 0.8], B: [1.3, 4.5], C: [3.5, 4.9], A: [5.2, 4.5] }
  };

  const serveur = r => Object.keys(r.postes).find(j => r.postes[j] === 1);
  const schemas = [];

  for (const [nom, r] of Object.entries(ROTATIONS)) {
    const n = nom[1];
    const s = serveur(r);
    const { filetG: g, filetD: d, fond: f } = r;
    // Base 1 : tant que le passeur adverse n'a pas touché le ballon, les joueurs des côtés
    // se regroupent vers le centre (deuxième main possible) ; le joueur du fond reste au fond.
    // Base 2 : les positions de défense selon le côté de l'attaque.
    const attente = { [g]: [2.7, 1.2], [d]: [4.3, 1.2], [f]: [3.4, 5.4], P: [5.5, 4.7] };
    const rolesBase1 = {
      [g]: "Base 1 : tu te rapproches du centre tant que le passeur adverse n'a pas touché le ballon. Il peut faire une deuxième main, une petite balle au centre.",
      [d]: "Base 1 : tu te rapproches du centre tant que le passeur adverse n'a pas touché le ballon. Il peut faire une deuxième main, une petite balle au centre.",
      [f]: "Base 1 : toi, tu restes au fond, au centre.",
      P: "Tu te places à droite."
    };

    schemas.push({
      id: "service-" + nom, situation: "service", titre: "Service " + nom, postes: r.postes,
      etapes: [{
        texte: `${s === "P" ? "Le passeur" : s} sert, derrière la ligne de fond. Les autres prennent leur place.`,
        question: "Ton équipe sert : place-toi.",
        positions: SERVICE[nom], ballon: [SERVICE[nom][s][0], 7.4]
      }, {
        texte: `Le ballon est servi : tout le monde se met en défense. ${g} et ${d} sont au filet en base 1, vers le centre, tant que le passeur adverse n'a pas touché le ballon. ${f} prend le fond au centre, le passeur est à droite.`,
        question: "Ton équipe vient de servir : place-toi en défense.",
        roles: rolesBase1, positions: attente, ballon: null
      }]
    });

    const etapesReception = [{
      texte: n === "1"
        ? "L'adversaire sert. C, B et A réceptionnent en ligne, vers le fond. Le passeur est caché derrière A."
        : "L'adversaire sert. Le passeur est tout devant, près du filet. Les trois autres reculent et réceptionnent en ligne, vers le fond.",
      question: "L'adversaire sert : place-toi.",
      positions: RECEPTION[nom], ballon: null
    }];
    if (n === "1") etapesReception.push({
      texte: "Dès que le service est parti, le passeur monte au filet, à droite. Il prend la deuxième balle et fait la passe à A, B ou C : c'est lui qui choisit.",
      question: "Le service adverse est parti : place-toi.",
      positions: Object.assign({}, RECEPTION.P1, { P: [5.6, 0.8] }), ballon: [3.5, 4.2]
    });
    schemas.push({
      id: "reception-" + nom, situation: "reception", titre: "Réception " + nom,
      postes: r.postes, etapes: etapesReception
    });

    schemas.push({
      id: "defense-" + nom, situation: "defense", titre: "Défense " + nom, postes: r.postes,
      etapes: [
        {
          texte: `Le ballon est chez l'adversaire, leur passeur ne l'a pas encore touché. ${g} et ${d} sont en base 1 : au filet, vers le centre, au cas où il ferait une deuxième main. ${f} est au fond au centre, le passeur à droite.`,
          question: "Le passeur adverse n'a pas encore touché le ballon : place-toi en base 1.",
          roles: rolesBase1, positions: attente, ballon: null
        },
        {
          texte: `Base 2 : l'attaque arrive en face de ${g}. ${g} contre. ${d} recule aux 3 m : petite diagonale et bidouille. ${f} recule et prend la ligne. Le passeur prend la grande diagonale.`,
          question: `L'attaque arrive en face de ${g} : place-toi en base 2.`,
          roles: {
            [g]: "L'attaque est en face de toi : tu contres.",
            [d]: "Tu recules au niveau des 3 m pour prendre la petite diagonale et la bidouille.",
            [f]: "Tu recules et tu prends l'attaque en ligne.",
            P: "Tu prends la grande diagonale."
          },
          positions: { [g]: [1.2, 0.7], [d]: [5.5, 2.9], [f]: [1.3, 6], P: [5, 5] }, ballon: null, attaque: "gauche"
        },
        {
          texte: `Base 2 : l'attaque arrive en face de ${d}. ${d} contre. ${g} recule aux 3 m : petite diagonale et bidouille. Le passeur recule et prend la ligne. ${f} prend la grande diagonale.`,
          question: `L'attaque arrive en face de ${d} : place-toi en base 2.`,
          roles: {
            [d]: "L'attaque est en face de toi : tu contres.",
            [g]: "Tu recules au niveau des 3 m pour prendre la petite diagonale et la bidouille.",
            P: "Tu recules et tu prends l'attaque en ligne.",
            [f]: "Tu prends la grande diagonale."
          },
          positions: { [d]: [5.4, 0.7], [g]: [1.2, 3.1], [f]: [2, 5], P: [5.8, 5.9] }, ballon: null, attaque: "droite"
        }
      ]
    });
  }

  // L'ordre du tableau est celui du parcours : P1, P4, P3, P2, et pour chacune service, réception, défense.

  schemas.push({
    id: "regles-m13", situation: "regles", titre: "Les règles du 4 contre 4", etapes: [],
    questions: [
      { type: "choix", consigne: "Quel est le poste du joueur arrière ?",
        options: ["Le 1", "Le 3", "Le 4"], bonne: 0,
        explication: "1 = arrière, 2 = avant droit, 3 = avant-centre, 4 = avant gauche." },
      { type: "choix", consigne: "Dans quel ordre passe-t-on au service ?",
        options: ["1, puis 2, puis 3, puis 4", "1, puis 4, puis 3, puis 2", "Celui qui veut"], bonne: 0,
        explication: "La rotation suit l'ordre des postes : 1, 2, 3, 4, puis de nouveau 1." },
      { type: "choix", consigne: "Qui sert ?",
        options: ["L'équipe qui a gagné l'échange", "L'équipe qui a perdu l'échange", "Chaque équipe à tour de rôle"], bonne: 0,
        explication: "Le service revient à l'équipe qui a gagné l'échange précédent. Le serveur devient l'arrière (1)." },
      { type: "choix", consigne: "L'adversaire sert. Où doit être ton arrière (1) ?",
        options: ["Derrière les trois avants", "Devant l'avant-centre", "Où il veut"], bonne: 0,
        explication: "En réception, l'arrière se place en arrière des trois avants." },
      { type: "choix", consigne: "Ton équipe sert. Où tes coéquipiers ont-ils le droit de se placer ?",
        options: ["Où ils veulent", "Obligatoirement dans l'ordre 4, 3, 2", "Tous derrière la ligne des 3 m"], bonne: 0,
        explication: "Pour l'équipe au service, le placement est libre avant le service." },
      { type: "choix", consigne: "Tu es l'arrière (1). As-tu le droit de contrer au filet ?",
        options: ["Non, jamais", "Oui, toujours", "Oui, une fois par set"], bonne: 0,
        explication: "L'arrière ne peut ni contrer ni attaquer au-dessus du filet dans la zone avant." },
      { type: "choix", consigne: "En défense, quand se met-on en base 1 ?",
        options: ["Tant que le passeur adverse n'a pas touché le ballon", "Quand l'adversaire attaque", "Seulement quand on sert"], bonne: 0,
        explication: "En base 1, les joueurs des côtés se regroupent vers le centre, au cas où le passeur adverse ferait une deuxième main. Celui du fond reste au fond." },
      { type: "choix", consigne: "Qu'est-ce que la base 2 ?",
        options: ["Les positions de défense quand l'adversaire attaque", "Le placement pour servir", "Le placement en réception"], bonne: 0,
        explication: "En base 2, celui qui est en face de l'attaque contre, et les autres prennent la ligne, la grande diagonale et la petite diagonale." },
      { type: "choix", consigne: "Combien de joueurs sur le terrain, et combien de remplaçants au maximum ?",
        options: ["4 joueurs, 4 remplaçants", "4 joueurs, 2 remplaçants", "6 joueurs, 6 remplaçants"], bonne: 0,
        explication: "4 sur le terrain, et 4 remplaçants au maximum." },
      { type: "choix", consigne: "Combien de temps morts par set pour chaque équipe ?",
        options: ["2 de 30 secondes", "1 d'une minute", "3 de 30 secondes"], bonne: 0,
        explication: "Chaque équipe a 2 temps morts de 30 secondes dans chaque set." }
    ]
  });

  window.SCHEMAS = schemas;
})();
