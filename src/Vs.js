// Écran « VS » : podium de 3 joueurs selon tes coefficients et tes chiffres.
// Données : src/vsData.json (généré par `npm run vs-data`). Calcul 100 % dans le code.
import React, { useMemo, useState, useEffect, useRef } from 'react';
import DATA from './vsData.json';

const POSTES = [
  { id: 'ailier_gauche', label: '↖️ Ailier gauche' },
  { id: 'offensif', label: '⚔️ Attaquant' },
  { id: 'ailier_droit', label: '↗️ Ailier droit' },
  { id: 'defensif', label: '🛡️ Défensif' },
  { id: 'milieu', label: '🎯 Milieu' },
  { id: 'gardien', label: '🧤 Gardien' },
];
const API = 'https://assistants-app-production.up.railway.app';
const drapeauDeCode = (code) => {
  const x = String(code || '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(x) ? [...x].map((ch) => String.fromCodePoint(0x1f1e6 + ch.charCodeAt(0) - 65)).join('') : null;
};
const MEDAILLES = ['🥇', '🥈', '🥉'];
const COULEURS = ['#4f8cff', '#e0702b', '#2fa36b', '#a45be0', '#d6a21c', '#d6486b'];

const initiales = (nom) => {
  const m = String(nom).replace(/\(.*?\)/g, '').trim().split(/\s+/);
  return ((m[0]?.[0] || '') + (m.length > 1 ? m[m.length - 1][0] : '')).toUpperCase();
};
const couleur = (nom) => COULEURS[[...String(nom)].reduce((a, c) => a + c.charCodeAt(0), 0) % COULEURS.length];
const enTexte = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
const enNombre = (s) => {
  if (s === undefined || s === null || String(s).trim() === '') return null;
  const n = parseFloat(String(s).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const fr1 = (n) => n.toFixed(1).replace('.', ',');

function Rond({ nom, drapeau, taille = 40 }) {
  return (
    <div style={{ position: 'relative', width: taille, height: taille, flex: '0 0 auto' }}>
      <div style={{ width: taille, height: taille, borderRadius: '50%', background: couleur(nom), color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: taille * 0.38 }}>
        {initiales(nom)}
      </div>
      <div style={{ position: 'absolute', right: -4, bottom: -4, fontSize: taille * 0.42, lineHeight: 1 }}>{drapeau}</div>
    </div>
  );
}

// Calcul : pour chaque critère, le meilleur des joueurs comparés = 100 %, les autres proportionnels, × coefficient.
export function calculerPodium(joueurs, criteres, coefs, valeurs) {
  const lignes = joueurs.map(() => ({ total: 0, detail: {} }));
  const ignores = [];
  let sommeCoefs = 0;
  criteres.forEach((c) => {
    const coef = coefs[c.key] ?? 0;
    if (coef <= 0) return;
    const v = joueurs.map((_, i) => valeurs[i][c.key]);
    if (v.some((x) => x === null || x === undefined)) { ignores.push(c.label); return; }
    const max = Math.max(...v), min = Math.min(...v);
    sommeCoefs += coef;
    v.forEach((x, i) => {
      let pct;
      if (c.bas) pct = x === min ? 1 : min === 0 ? 0 : min / x;
      else pct = max <= 0 ? 0 : x / max;
      const pts = coef * pct * 100;
      lignes[i].total += pts;
      lignes[i].detail[c.key] = { pct: pct * 100, pts };
    });
  });
  lignes.forEach((l) => { l.score = sommeCoefs > 0 ? l.total / sommeCoefs : 0; });
  lignes.forEach((l) => { l.rang = 1 + lignes.filter((o) => o.score > l.score + 1e-9).length; });
  return { lignes, ignores, sommeCoefs };
}

const S = {
  carte: { border: '1px solid rgba(255,255,255,0.18)', borderRadius: 12, padding: 12, marginBottom: 10, background: 'rgba(255,255,255,0.05)', color: '#fff' },
  bouton: (actif, off) => ({ padding: '8px 12px', borderRadius: 10, border: '1px solid rgba(128,128,128,0.45)', background: actif ? '#e8445a' : 'rgba(255,255,255,0.06)', color: '#fff', fontWeight: 600, fontSize: 14, opacity: off ? 0.45 : 1, cursor: off ? 'default' : 'pointer' }),
  champ: { width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.3)', background: 'rgba(255,255,255,0.06)', color: '#fff', fontSize: 16 },
  petit: { fontSize: 12, color: 'rgba(255,255,255,0.7)' },
};

const CRITERES_WEB = ['buts', 'passes', 'selections', 'matchs', 'clean_sheets', 'trophees_clubs', 'ligue_champions', 'coupe_monde'];
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const nomPropre = (t) => String(t || '').replace(/\s*\(.*\)\s*$/, '').trim();

// Mise à jour automatique des joueurs en activité : chiffres qui évoluent, trouvés par le serveur (table vs_cache, partagée).
const MAJ_CLES = ['buts', 'matchs', 'passes', 'clean_sheets'];
const MAJ_JOURS = 14; // au-delà, on redemande au serveur (qui garde la réponse 14 jours)
// Règle d'équité : un chiffre mis à jour n'est utilisé que si TOUS les joueurs comparés l'ont (même méthode pour tous),
// qu'il est plus récent que la base et qu'il n'est pas inférieur au chiffre de la base. Sinon, chiffres de la base pour tous.
// « Buts par match » est recalculé quand les buts ET les matchs sont mis à jour ensemble.
export function appliquerMajGroupe(joueurs, criteres, maj) {
  if (!joueurs.length || joueurs.some((j) => j.libre)) return joueurs;
  const aRatio = criteres.some((c) => c.key === 'buts_match');
  const existe = (k) => (k === 'matchs' && aRatio) || criteres.some((c) => c.key === k);
  const trouve = (j, k) => {
    const m = maj[`${norm(j.titre || j.nom)}|${k}`];
    if (!m || !(m.valeur >= 0) || String(m.date).slice(0, 10) <= DATA.genere) return null;
    const ref = k === 'matchs' && aRatio ? j.matchs : j.valeurs[k];
    return ref === null || ref === undefined || m.valeur >= ref ? m : null;
  };
  const ok = {};
  MAJ_CLES.forEach((k) => {
    if (!existe(k)) return;
    const t = joueurs.map((j) => trouve(j, k));
    if (t.every(Boolean)) ok[k] = t;
  });
  if (aRatio && !(ok.buts && ok.matchs && ok.matchs.every((m) => m.valeur > 0))) { delete ok.buts; delete ok.matchs; }
  if (!Object.keys(ok).length) return joueurs;
  return joueurs.map((j, i) => {
    const valeurs = { ...j.valeurs };
    const majDates = {};
    Object.keys(ok).forEach((k) => {
      if (k === 'matchs' && aRatio) return;
      valeurs[k] = ok[k][i].valeur;
      majDates[k] = ok[k][i].date;
    });
    if (aRatio && ok.buts && ok.matchs) {
      valeurs.buts_match = Math.round((ok.buts[i].valeur / ok.matchs[i].valeur) * 1000) / 1000;
      majDates.buts_match = ok.matchs[i].date;
    }
    return { ...j, valeurs, majDates };
  });
}

export default function Vs({ getComment }) {
  const [etape, setEtape] = useState(1);
  const [mode, setMode] = useState('alltime'); // 'alltime' (carrière terminée), 'activite' (en activité) ou 'saison'
  const [saisonId, setSaisonId] = useState(DATA.saisons[0]?.id || '');
  const [poste, setPoste] = useState('offensif');
  const [recherche, setRecherche] = useState('');
  const [choix, setChoix] = useState([]); // identifiants
  const [libres, setLibres] = useState([]); // joueurs libres
  const [partages, setPartages] = useState([]); // joueurs ajoutés par les utilisateurs (table vs_joueurs, partagée)
  const [ajoutServeur, setAjoutServeur] = useState(''); // nom du joueur en cours de recherche par le serveur
  const [formLibre, setFormLibre] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [chiffresWeb, setChiffresWeb] = useState({}); // { 'idJoueur|cle': { etat, source, note, cache } }
  const [coefs, setCoefs] = useState({});
  const [majWeb, setMajWeb] = useState({}); // { 'nom normalisé|critère': { valeur, date, source } } : chiffres à jour des joueurs en activité
  const [majEnCours, setMajEnCours] = useState(0);
  const tentativesMaj = useRef(new Set());
  const [saisies, setSaisies] = useState({}); // { idJoueur: { cle: "texte" } }
  const [commentaire, setCommentaire] = useState({ etat: 'rien', texte: '' });

  const source = mode === 'alltime' ? DATA.alltime : mode === 'activite' ? DATA.activite : DATA.saisons.find((s) => s.id === saisonId) || DATA.saisons[0];
  const criteres = source ? (source.criteres[poste] || []) : [];
  const contexte = `${mode === 'alltime' ? 'at' : mode === 'activite' ? 'ac' : saisonId}|${poste}`;

  const base = useMemo(() => (source ? (source.joueurs[poste] || []) : []).map((j) => ({ ...j, id: `${contexte}|${j.nom}` })), [source, poste, contexte]);
  const partagesCtx = useMemo(() => {
    if (mode === 'saison') return [];
    const dejaLa = new Set(base.map((j) => norm(j.nom)));
    return partages
      .filter((p) => p.mode === mode && p.poste === poste && !dejaLa.has(norm(p.nom)))
      .map((p) => ({
        nom: p.nom, titre: p.titre, drapeau: drapeauDeCode(p.drapeau) || '🏳️', source: p.source, doute: p.doute, partage: true, matchs: p.matchs,
        valeurs: Object.fromEntries(criteres.map((c) => [c.key, p.valeurs && p.valeurs[c.key] !== undefined ? p.valeurs[c.key] : null])),
        id: `${contexte}|${p.nom}`,
      }));
  }, [partages, mode, poste, criteres, contexte, base]);
  const tous = useMemo(() => [...base, ...partagesCtx, ...libres.filter((l) => l.contexte === contexte)], [base, partagesCtx, libres, contexte]);
  const joueursChoisisBase = useMemo(() => choix.map((id) => tous.find((j) => j.id === id)).filter(Boolean), [choix, tous]);
  const joueursChoisis = useMemo(
    () => (mode === 'activite' ? appliquerMajGroupe(joueursChoisisBase, criteres, majWeb) : joueursChoisisBase),
    [mode, joueursChoisisBase, criteres, majWeb]
  );
  const recherche_en_cours = joueursChoisis.some((j) => j.auto === 'charge') || !!ajoutServeur;
  const visibles = tous.filter((j) => j.nom.toLowerCase().includes(recherche.toLowerCase()));

  useEffect(() => {
    const q = (formLibre && !formLibre.titre ? formLibre.nom || '' : '').trim();
    if (q.length < 3) { setSuggestions([]); return undefined; }
    let annule = false;
    const t = setTimeout(() => {
      fetch(`${API}/api/vs-suggest?q=${encodeURIComponent(q)}`)
        .then((r) => r.json())
        .then((l) => { if (!annule) setSuggestions(Array.isArray(l) ? l : []); })
        .catch(() => { if (!annule) setSuggestions([]); });
    }, 350);
    return () => { annule = true; clearTimeout(t); };
  }, [formLibre]);

  // Joueurs déjà dans la base (tous modes confondus) qui ressemblent au nom tapé
  const dejaDansBase = (texte) => {
    const q = norm(texte);
    if (q.length < 3) return [];
    const trouves = [];
    const parcourir = (src, m, sid, libelle) => {
      if (!src) return;
      Object.keys(src.joueurs).forEach((p) => src.joueurs[p].forEach((j) => {
        const n = norm(j.nom);
        if (n.includes(q) || q.includes(n) || q.split(' ').every((mot) => n.includes(mot))) {
          const ctx = `${m === 'alltime' ? 'at' : m === 'activite' ? 'ac' : sid}|${p}`;
          trouves.push({ nom: j.nom, drapeau: j.drapeau, mode: m, saisonId: sid, poste: p, id: `${ctx}|${j.nom}`, libelle });
        }
      }));
    };
    parcourir(DATA.alltime, 'alltime', '', 'All Time');
    parcourir(DATA.activite, 'activite', '', 'En activité');
    DATA.saisons.forEach((sa) => parcourir(sa, 'saison', sa.id, sa.label));
    partages.forEach((p) => {
      const n = norm(p.nom);
      if (!(n.includes(q) || q.includes(n) || q.split(' ').every((mot) => n.includes(mot)))) return;
      const id = `${p.mode === 'alltime' ? 'at' : 'ac'}|${p.poste}|${p.nom}`;
      if (trouves.some((t) => t.id === id)) return;
      trouves.push({ nom: p.nom, drapeau: drapeauDeCode(p.drapeau) || '🏳️', mode: p.mode, saisonId: '', poste: p.poste, id, libelle: p.mode === 'alltime' ? 'All Time (ajouté)' : 'En activité (ajouté)' });
    });
    // seulement le mode en cours : un joueur d'un autre mode n'est pas le même jeu de chiffres
    return trouves.filter((t) => t.mode === mode && (mode !== 'saison' || t.saisonId === saisonId));
  };
  const allerVers = (t) => {
    changerContexte(() => { setMode(t.mode); if (t.saisonId) setSaisonId(t.saisonId); setPoste(t.poste); });
    setChoix([t.id]);
    setFormLibre(null);
    setSuggestions([]);
  };

  const changerContexte = (fn) => { fn(); setChoix([]); setEtape(1); setCommentaire({ etat: 'rien', texte: '' }); };
  const basculer = (id) => setChoix((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 3 ? c : [...c, id]));

  const valeurTexte = (j, cle) => {
    const s = saisies[j.id]?.[cle];
    return s !== undefined ? s : enTexte(j.valeurs[cle]);
  };
  const modifiee = (j, cle) => {
    if (saisies[j.id]?.[cle] === undefined) return false;
    const n = enNombre(saisies[j.id][cle]);
    const web = chiffresWeb[`${j.id}|${cle}`];
    if (web && web.etat === 'ok' && n === web.valeur) return false; // chiffre trouvé par l'IA, pas tapé à la main
    return n !== (j.valeurs[cle] ?? null);
  };
  const saisir = (j, cle, texte) => setSaisies((s) => ({ ...s, [j.id]: { ...(s[j.id] || {}), [cle]: texte } }));
  const valeursChoisies = joueursChoisis.map((j) => Object.fromEntries(criteres.map((c) => [c.key, enNombre(valeurTexte(j, c.key))])));
  const coefDe = (cle) => coefs[`${contexte}|${cle}`] ?? ((criteres.find((c) => c.key === cle) || {}).coefDefaut ?? 1);

  // Au démarrage : joueurs ajoutés par les utilisateurs
  useEffect(() => {
    let annule = false;
    fetch(`${API}/api/vs-joueurs`)
      .then((r) => r.json())
      .then((l) => { if (!annule && Array.isArray(l)) setPartages(l); })
      .catch(() => {});
    return () => { annule = true; };
  }, []);

  // Au démarrage : chiffres déjà trouvés par le serveur pour les joueurs en activité
  useEffect(() => {
    let annule = false;
    fetch(`${API}/api/vs-valeurs`)
      .then((r) => r.json())
      .then((l) => {
        if (annule || !Array.isArray(l)) return;
        const m = {};
        l.forEach((x) => { if (!x.secours) m[`${norm(x.joueur)}|${x.critere}`] = { valeur: x.valeur, date: x.date, source: x.source }; });
        setMajWeb(m);
      })
      .catch(() => {});
    return () => { annule = true; };
  }, []);

  // Écran 2, mode « En activité » : on redemande automatiquement les chiffres périmés (plus de 14 jours) des critères utilisés
  useEffect(() => {
    if (etape !== 2 || mode !== 'activite') return;
    const cles = new Set();
    criteres.forEach((c) => {
      const coef = coefs[`${contexte}|${c.key}`] ?? (c.coefDefaut ?? 1);
      if (coef <= 0) return;
      if (MAJ_CLES.includes(c.key)) cles.add(c.key);
      if (c.key === 'buts_match') { cles.add('buts'); cles.add('matchs'); }
    });
    joueursChoisisBase.forEach((j) => {
      if (j.libre) return;
      const nom = j.titre || j.nom;
      cles.forEach((k) => {
        const m = majWeb[`${norm(nom)}|${k}`];
        const derniere = m && String(m.date).slice(0, 10) > DATA.genere ? String(m.date).slice(0, 10) : DATA.genere;
        if ((Date.now() - new Date(derniere).getTime()) / 86400000 < MAJ_JOURS) return;
        const ref = `${j.id}|${k}`;
        if (tentativesMaj.current.has(ref)) return;
        tentativesMaj.current.add(ref);
        setMajEnCours((n) => n + 1);
        fetch(`${API}/api/vs-chiffre?joueur=${encodeURIComponent(nom)}&critere=${encodeURIComponent(k)}&mode=activite`)
          .then((r) => r.json())
          .then((d) => {
            if (typeof d.valeur === 'number' && Number.isFinite(d.valeur) && !d.secours && d.date) {
              setMajWeb((x) => ({ ...x, [`${norm(nom)}|${k}`]: { valeur: d.valeur, date: d.date, source: d.source } }));
            }
          })
          .catch(() => {})
          .finally(() => setMajEnCours((n) => n - 1));
      });
    });
  }, [etape, mode, choix, majWeb]); // eslint-disable-line react-hooks/exhaustive-deps

  // Préremplissage d'un joueur libre : texte Wikipédia (serveur) puis extraction par l'IA, jamais de calcul par l'IA.
  const lancerRecherche = async (id, nom, poste_, criteresCourants, sansDrapeau, titre) => {
    const maj = (patch) => setLibres((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    let etapeEnCours = 'Wikipédia';
    try {
      const r = await fetch(`${API}/api/vs-wiki?nom=${encodeURIComponent(nom)}${titre ? `&titre=${encodeURIComponent(titre)}` : ''}`);
      const w = await r.json();
      if (!r.ok || !w.texte) throw new Error(w.erreur || 'introuvable');
      etapeEnCours = 'IA';
      const liste = criteresCourants.map((c) => `- ${c.key} : ${c.label}`).join('\n');
      const prompt = `Tu extrais des statistiques de football depuis le texte Wikipédia ci-dessous (page « ${w.titre} »). Joueur demandé : ${nom} (poste : ${String(poste_).replace('_', ' ')}).
Réponds uniquement par un objet JSON de la forme {"valeurs":{...},"matchs_total":nombre ou null,"pays":"code ISO à 2 lettres" ou null,"remarques":"..."}.
Clés de "valeurs" (mets null si le chiffre n'est pas clairement écrit dans le texte ; n'estime jamais et n'utilise pas ta mémoire) :
${liste}
Règles de comptage :
- buts : total de carrière toutes compétitions, clubs + sélection, si la page le donne ; sinon additionne clubs et sélection sans rien inventer.
- passes : seulement si un total est écrit.
- selections : sélections en équipe nationale A.
- matchs et matchs_total : matchs de clubs (toutes compétitions) + sélections.
- trophees_clubs : trophées seniors de clubs listés dans les honneurs, SANS compter la Ligue des champions / Coupe d'Europe des clubs champions (pas de jeunes, pas d'amicaux, pas de titres retirés).
- ligue_champions : nombre de Ligues des champions de l'UEFA (ou Coupes d'Europe des clubs champions) gagnées, comme joueur de l'effectif.
- trophees_sel : trophées seniors en sélection SANS la Coupe du monde.
- coupe_monde : nombre de Coupes du monde gagnées (précise dans remarques s'il était remplaçant non utilisé).
- titres : récompenses individuelles décrites par le libellé du critère, comptées d'après la liste des honneurs.
- clean_sheets : seulement si un total de carrière est écrit.
"remarques" : une phrase courte sur les doutes (chiffres contradictoires, approximations).
TEXTE WIKIPÉDIA :
${w.texte}`;
      const rep = await getComment(prompt);
      etapeEnCours = 'lecture de la réponse';
      const m = String(rep).match(/\{[\s\S]*\}/);
      if (!m) throw new Error('réponse sans JSON : ' + String(rep).slice(0, 80));
      const o = JSON.parse(m[0]);
      const nb = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 5000 ? v : null);
      const valeurs = {};
      criteresCourants.forEach((c) => { valeurs[c.key] = nb(o.valeurs && o.valeurs[c.key]); });
      if ('buts_match' in valeurs) {
        const b = nb(o.valeurs && o.valeurs.buts);
        const mt = nb(o.matchs_total);
        valeurs.buts_match = b !== null && mt ? Math.round((b / mt) * 1000) / 1000 : null;
      }
      const patch = { valeurs, auto: 'ok', source: w.url, doute: `Préremplissage IA depuis la page « ${w.titre} », à vérifier. ${o.remarques || ''}` };
      const fl = drapeauDeCode(o.pays);
      if (sansDrapeau && fl) patch.drapeau = fl;
      maj(patch);
    } catch (e) {
      maj({ auto: 'erreur', erreurMsg: `${etapeEnCours} : ${String((e && e.message) || e).slice(0, 120)}` });
    }
  };

  // Case vide : recherche web par l'IA d'un seul chiffre (le serveur garde la réponse 7 jours)
  const chercherChiffre = async (j, c) => {
    const k = `${j.id}|${c.key}`;
    if (chiffresWeb[k] && chiffresWeb[k].etat === 'charge') return;
    setChiffresWeb((x) => ({ ...x, [k]: { etat: 'charge' } }));
    try {
      const r = await fetch(`${API}/api/vs-chiffre?joueur=${encodeURIComponent(j.titre || j.nom)}&critere=${encodeURIComponent(c.key)}&mode=${mode === 'alltime' ? 'alltime' : 'activite'}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.erreur || 'erreur');
      if (typeof d.valeur === 'number' && Number.isFinite(d.valeur) && d.valeur >= 0 && d.valeur < 5000) {
        saisir(j, c.key, String(d.valeur));
        setChiffresWeb((x) => ({ ...x, [k]: { etat: 'ok', valeur: d.valeur, source: d.source, note: d.note, cache: d.cache, date: d.date, secours: d.secours } }));
      } else {
        setChiffresWeb((x) => ({ ...x, [k]: { etat: 'vide', note: d.note } }));
      }
    } catch (e) {
      setChiffresWeb((x) => ({ ...x, [k]: { etat: 'erreur', note: String((e && e.message) || e).slice(0, 80) } }));
    }
  };

  const ajouterLibre = async () => {
    const titre = formLibre?.titre || '';
    const nom = nomPropre(titre || formLibre?.nom || '');
    if (!nom) return;
    // déjà dans la base ? on le sélectionne au lieu de le recréer
    const memeMode = (t) => t.mode === mode && (mode !== 'saison' || t.saisonId === saisonId);
    const exact = dejaDansBase(nom).find((t) => memeMode(t) && norm(t.nom) === norm(nom));
    if (exact) { allerVers(exact); return; }
    // All Time / En activité : c'est le serveur qui cherche (Wikipédia + IA), vérifie s'il joue encore et l'enregistre pour tous
    if (mode !== 'saison') {
      setAjoutServeur(nom);
      setFormLibre(null);
      setSuggestions([]);
      try {
        const r = await fetch(`${API}/api/vs-joueur?nom=${encodeURIComponent(nom)}&poste=${encodeURIComponent(poste)}${titre ? `&titre=${encodeURIComponent(titre)}` : ''}`);
        const d = await r.json();
        if (!r.ok || !d.cle) throw new Error(d.erreur || 'erreur');
        setPartages((p) => [...p.filter((x) => x.cle !== d.cle), d]);
        const idNouveau = `${d.mode === 'alltime' ? 'at' : 'ac'}|${d.poste}|${d.nom}`;
        if (d.mode !== mode) { changerContexte(() => setMode(d.mode)); setChoix([idNouveau]); }
        else setChoix((c) => (c.includes(idNouveau) ? c : c.length < 3 ? [...c, idNouveau] : c));
        setAjoutServeur('');
        return;
      } catch (e) {
        setAjoutServeur(''); // le serveur n'a pas réussi : on retombe sur la recherche depuis l'appareil, comme avant
      }
    }
    const id = `${contexte}|libre|${Date.now()}`;
    const drapeauSaisi = (formLibre.drapeau || '').trim();
    const auto = mode !== 'saison' && getComment ? 'charge' : undefined;
    setLibres((l) => [...l, { id, contexte, nom, drapeau: drapeauSaisi || '🏳️', source: null, doute: null, libre: true, titre, auto, valeurs: Object.fromEntries(criteres.map((c) => [c.key, null])) }]);
    setChoix((c) => (c.length < 3 ? [...c, id] : c));
    setFormLibre(null);
    setSuggestions([]);
    if (auto) lancerRecherche(id, nom, poste, criteres, !drapeauSaisi, titre);
  };

  const resultat = etape === 3 ? calculerPodium(joueursChoisis, criteres, Object.fromEntries(criteres.map((c) => [c.key, coefDe(c.key)])), valeursChoisies) : null;
  const classes = resultat ? joueursChoisis.map((j, i) => ({ j, i, ...resultat.lignes[i] })).sort((a, b) => b.score - a.score) : [];

  // sources différentes : pour chaque critère utilisé, d'où vient le chiffre de chaque joueur (base / trouvé sur un site)
  const origineChiffre = (j, i, key) => {
    const w = chiffresWeb[`${j.id}|${key}`] || {};
    const v = valeursChoisies[i] ? valeursChoisies[i][key] : null;
    if (w.etat === 'ok' && w.source && Number(v) === w.valeur) { let h = ''; try { h = new URL(w.source).hostname.replace(/^www\./, ''); } catch (e) { h = 'un site web'; } return h; }
    return 'notre base';
  };
  const avertissementsSources = resultat ? criteres.filter((c) => coefDe(c.key) > 0 && !resultat.ignores.includes(c.label)).map((c) => {
    const o = joueursChoisis.map((j, i) => ({ nom: j.nom, src: origineChiffre(j, i, c.key) }));
    return new Set(o.map((x) => x.src)).size > 1 && o.some((x) => x.src !== 'notre base') ? { label: c.label, o } : null;
  }).filter(Boolean) : [];

  const demanderCommentaire = async () => {
    if (!getComment) return;
    setCommentaire({ etat: 'charge', texte: '' });
    const lignes = classes.map((c) => `${c.rang}. ${c.j.nom} : ${fr1(c.score)}/100`).join('\n');
    const prompt = `Voici le classement d'un VS de football (${mode === 'alltime' ? 'All Time, carrière terminée' : mode === 'activite' ? 'joueurs en activité, carrière à ce jour' : 'saison ' + saisonId}, poste : ${String(poste).replace('_', ' ')}), calculé par l'application selon les coefficients et les chiffres de l'utilisateur :\n${lignes}\nÉcris un commentaire de 4 phrases maximum, en français, sur ce podium. Ne recalcule rien, ne change pas le classement, n'invente aucun chiffre.`;
    try { setCommentaire({ etat: 'ok', texte: await getComment(prompt) }); } catch (e) { setCommentaire({ etat: 'erreur', texte: "Le commentaire n'a pas pu être généré." }); }
  };

  // ---------------- Écran 1 : choix ----------------
  const ecran1 = (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 8 }}>
        <button style={{ ...S.bouton(mode === 'alltime'), padding: '10px 4px', fontSize: 14, textAlign: 'center' }} onClick={() => changerContexte(() => setMode('alltime'))}>All Time</button>
        <button style={{ ...S.bouton(mode === 'activite'), padding: '10px 4px', fontSize: 14, textAlign: 'center' }} onClick={() => changerContexte(() => setMode('activite'))}>En activité</button>
        <button style={{ ...S.bouton(mode === 'saison', !DATA.saisons.length), padding: '10px 4px', fontSize: 14, textAlign: 'center' }} onClick={() => DATA.saisons.length && changerContexte(() => setMode('saison'))}>Saison</button>
        {mode === 'saison' && (
          <select value={saisonId} onChange={(e) => changerContexte(() => setSaisonId(e.target.value))} style={{ ...S.champ, width: 'auto', gridColumn: '1 / -1', fontSize: 14, background: '#1b1f3a' }}>
            {DATA.saisons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 10 }}>
        {POSTES.map((p) => <button key={p.id} style={{ ...S.bouton(poste === p.id), padding: '10px 4px', fontSize: 14, textAlign: 'center' }} onClick={() => changerContexte(() => setPoste(p.id))}>{p.label}</button>)}
      </div>
      <div style={{ ...S.petit, marginBottom: 6 }}>
        {mode === 'alltime' ? 'All Time : joueurs à la carrière terminée, chiffres figés.' : mode === 'activite' ? `En activité : chiffres de carrière au ${source.date}, ils évoluent chaque saison.` : `${source.label} (août à juin).`}
      </div>
      <input style={{ ...S.champ, marginBottom: 8 }} placeholder="🔎 Rechercher un joueur" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
      <div style={{ ...S.carte, padding: 0, maxHeight: 280, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
        {visibles.length === 0 && <div style={{ padding: 12, ...S.petit }}>Aucun joueur trouvé. Utilise « Ajouter un joueur » ci-dessous.</div>}
        {visibles.map((j) => {
          const pris = choix.includes(j.id);
          return (
            <div key={j.id} onClick={() => basculer(j.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderBottom: '1px solid rgba(128,128,128,0.2)', background: pris ? 'rgba(232,68,90,0.22)' : 'transparent', cursor: 'pointer' }}>
              <Rond nom={j.nom} drapeau={j.drapeau} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{j.nom}</div>
                <div style={S.petit}>{j.libre ? (j.auto === 'charge' ? '⏳ Recherche des chiffres…' : j.auto === 'ok' ? '✨ Ajouté par toi, prérempli par l\'IA' : j.auto === 'erreur' ? 'Ajouté par toi, préremplissage impossible' : 'Ajouté par toi') : j.partage ? '🆕 Ajouté automatiquement, à vérifier' : j.club || ''}</div>
              </div>
              <div style={{ fontSize: 20 }}>{pris ? '✅' : '⬜'}</div>
            </div>
          );
        })}
      </div>
      {ajoutServeur && <div style={{ ...S.carte, fontSize: 13 }}>⏳ Recherche de {ajoutServeur} sur Wikipédia… (jusqu'à 30 secondes)</div>}
      {formLibre ? (
        <div style={S.carte}>
          <input style={{ ...S.champ, marginBottom: 8 }} placeholder="Nom du joueur (ex. Kylian Mbappé)" value={formLibre.nom || ''} onChange={(e) => setFormLibre({ ...formLibre, nom: e.target.value, titre: '' })} />
          {dejaDansBase(formLibre.nom).length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ ...S.petit, marginBottom: 4 }}>✅ Déjà dans la base, touche pour le choisir :</div>
              {dejaDansBase(formLibre.nom).sort((x, y) => (y.mode === mode && (mode !== 'saison' || y.saisonId === saisonId) ? 1 : 0) - (x.mode === mode && (mode !== 'saison' || x.saisonId === saisonId) ? 1 : 0)).slice(0, 5).map((t) => (
                <div key={t.id} onClick={() => allerVers(t)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 8, background: 'rgba(232,68,90,0.18)', marginBottom: 4, cursor: 'pointer' }}>
                  <span style={{ fontSize: 18 }}>{t.drapeau}</span>
                  <span style={{ flex: 1, fontWeight: 600 }}>{t.nom}</span>
                  <span style={S.petit}>{t.mode === mode && (mode !== 'saison' || t.saisonId === saisonId) ? t.libelle : `↪ ${t.libelle}`}</span>
                </div>
              ))}
            </div>
          )}
          {!formLibre.titre && suggestions.length > 0 && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ ...S.petit, marginBottom: 4 }}>⚽ Joueurs trouvés sur Wikipédia, touche le bon :</div>
              {suggestions.map((sg) => (
                <div key={sg.titre} onClick={() => setFormLibre({ ...formLibre, nom: nomPropre(sg.titre), titre: sg.titre })} style={{ padding: '8px 10px', borderRadius: 8, background: 'rgba(255,255,255,0.08)', marginBottom: 4, cursor: 'pointer' }}>
                  <div style={{ fontWeight: 600 }}>{nomPropre(sg.titre)}</div>
                  <div style={S.petit}>{sg.description}</div>
                </div>
              ))}
            </div>
          )}
          {formLibre.titre && <div style={{ ...S.petit, marginBottom: 8 }}>✅ Joueur choisi : {formLibre.titre}</div>}
          <input style={{ ...S.champ, marginBottom: 8 }} placeholder="Drapeau (emoji, facultatif) ex. 🇫🇷" value={formLibre.drapeau || ''} onChange={(e) => setFormLibre({ ...formLibre, drapeau: e.target.value })} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={S.bouton(true)} onClick={ajouterLibre}>Ajouter</button>
            <button style={S.bouton(false)} onClick={() => { setFormLibre(null); setSuggestions([]); }}>Annuler</button>
          </div>
          <div style={{ ...S.petit, marginTop: 6 }}>{mode !== 'saison' ? 'Le serveur cherche ses chiffres sur Wikipédia et l\'enregistre pour tous les utilisateurs (badge « à vérifier »).' : 'Tu saisiras ses chiffres à l\'étape suivante.'}</div>
        </div>
      ) : (
        <button style={{ ...S.bouton(false), marginBottom: 10 }} onClick={() => setFormLibre({})}>➕ Ajouter un joueur</button>
      )}
      <div style={{ marginBottom: 10, fontWeight: 600 }}>
        Choisis 2 ou 3 joueurs ({choix.length}/3) {joueursChoisis.map((j) => <span key={j.id} style={{ marginLeft: 6 }}>{j.drapeau}</span>)}
      </div>
      <button style={{ ...S.bouton(true, choix.length < 2 || recherche_en_cours), width: '100%' }} disabled={choix.length < 2 || recherche_en_cours} onClick={() => setEtape(2)}>Continuer</button>
    </div>
  );

  // ---------------- Écran 2 : chiffres et coefficients ----------------
  const posteLabel = (POSTES.find((p) => p.id === poste) || {}).label || '';
  const bandeauContexte = (
    <div style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 999, background: 'rgba(232,68,90,0.25)', fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
      {mode === 'alltime' ? '🏆 All Time' : mode === 'activite' ? '🔥 En activité' : `📅 ${source.label}`} · {posteLabel}
    </div>
  );

  const ecran2 = (
    <div>
      {bandeauContexte}
      <div style={{ ...S.petit, marginBottom: 8 }}>
        Chiffres indicatifs au {source.date}, modifiables : mets les tiens. Case vide = critère ignoré pour tous les joueurs. Coefficient 0 = critère désactivé.
      </div>
      {majEnCours > 0 && <div style={{ ...S.carte, fontSize: 13 }}>🔄 Mise à jour des chiffres en cours…</div>}
      {joueursChoisis.some((j) => j.majDates) && (
        <div style={{ ...S.carte, fontSize: 13 }}>
          🔄 Chiffres mis à jour automatiquement : {criteres.filter((c) => joueursChoisis.every((j) => j.majDates && j.majDates[c.key])).map((c) => c.label).join(', ')}. Même source pour tous les joueurs comparés.
        </div>
      )}
      {joueursChoisis.some((j) => j.auto === 'ok') && <div style={{ ...S.carte, fontSize: 13 }}>✨ Chiffres préremplis par l'IA d'après Wikipédia ({joueursChoisis.filter((j) => j.auto === 'ok').map((j) => j.nom).join(', ')}) : vérifie-les et corrige si besoin. Une case vide veut dire que le chiffre n'a pas été trouvé.</div>}
      {joueursChoisis.some((j) => j.auto === 'erreur') && <div style={{ ...S.carte, fontSize: 13 }}>⚠️ Préremplissage impossible pour {joueursChoisis.filter((j) => j.auto === 'erreur').map((j) => j.nom).join(', ')} : saisis les chiffres toi-même.{joueursChoisis.filter((j) => j.auto === 'erreur' && j.erreurMsg).map((j) => <div key={j.id} style={{ opacity: 0.7, marginTop: 4 }}>Détail : {j.erreurMsg}</div>)}</div>}
      <div style={{ display: 'flex', gap: 8, marginBottom: 10, justifyContent: 'space-around' }}>
        {joueursChoisis.map((j) => (
          <div key={j.id} style={{ textAlign: 'center', width: `${100 / joueursChoisis.length}%` }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}><Rond nom={j.nom} drapeau={j.drapeau} taille={44} /></div>
            <div style={{ fontSize: 12, fontWeight: 600, marginTop: 4 }}>{j.nom}</div>
          </div>
        ))}
      </div>
      {criteres.map((c) => (
        <div key={c.key} style={S.carte}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{c.label}</div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)' }}>Coef</div>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0, 1, 2, 3].map((n) => (
                  <button key={n} onClick={() => setCoefs((x) => ({ ...x, [`${contexte}|${c.key}`]: n }))} style={{ ...S.bouton(coefDe(c.key) === n), padding: '6px 10px' }}>{n}</button>
                ))}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {joueursChoisis.map((j) => (
              <div key={j.id} style={{ width: `${100 / joueursChoisis.length}%` }}>
                <input style={{ ...S.champ, textAlign: 'center', borderColor: modifiee(j, c.key) ? '#e0702b' : undefined, opacity: coefDe(c.key) === 0 ? 0.5 : 1 }} inputMode="decimal" placeholder="—" value={valeurTexte(j, c.key)} onChange={(e) => saisir(j, c.key, e.target.value)} />
                {modifiee(j, c.key) && <div style={{ fontSize: 11, color: '#e0702b', textAlign: 'center' }}>modifié</div>}
                {!(mode !== 'saison' && CRITERES_WEB.includes(c.key)) && valeurTexte(j, c.key) === '' && <div style={{ ...S.petit, textAlign: 'center', marginTop: 4 }}>Chiffre difficile à trouver automatiquement : tape-le si tu le connais.</div>}
                {mode !== 'saison' && CRITERES_WEB.includes(c.key) && (() => {
                  const w = chiffresWeb[`${j.id}|${c.key}`] || {};
                  const vide = valeurTexte(j, c.key) === '';
                  if (w.etat === 'charge') return <div style={{ ...S.petit, textAlign: 'center', marginTop: 4 }}>⏳ Recherche…</div>;
                  if (!vide) return null;
                  return (
                    <div>
                      {w.etat === 'vide' && <div style={{ ...S.petit, textAlign: 'center', marginTop: 4, color: '#ffb36b' }}>Introuvable sur les sites de référence. Cherche le chiffre toi-même et tape-le dans la case.</div>}
                      {w.etat === 'erreur' && <div style={{ ...S.petit, textAlign: 'center', marginTop: 4, color: '#ffb36b' }}>⚠️ Recherche impossible pour le moment. Réessaie, ou tape le chiffre toi-même.</div>}
                      <button style={{ ...S.bouton(false), width: '100%', marginTop: 4, padding: '6px 4px', fontSize: 13 }} onClick={() => chercherChiffre(j, c)}>{w.etat === 'vide' || w.etat === 'erreur' ? '🔄 Réessayer' : '🔄 Chercher'}</button>
                    </div>
                  );
                })()}
              </div>
            ))}
          </div>
        </div>
      ))}
      {joueursChoisis.filter((j) => j.doute || j.source || criteres.some((c) => (chiffresWeb[`${j.id}|${c.key}`] || {}).etat === 'ok')).map((j) => (
        <details key={j.id} style={{ ...S.petit, marginBottom: 6 }}>
          <summary>ℹ️ {j.nom} : source et points à vérifier</summary>
          {j.source && <div><a href={j.source} target="_blank" rel="noreferrer" style={{ color: '#8fb4ff' }}>Page Wikipédia</a></div>}
          {j.doute && <div style={{ marginTop: 4 }}>{j.doute}</div>}
          {criteres.filter((c) => (chiffresWeb[`${j.id}|${c.key}`] || {}).etat === 'ok').map((c) => {
            const w = chiffresWeb[`${j.id}|${c.key}`];
            return (
              <div key={c.key} style={{ marginTop: 4 }}>
                🔄 {c.label} : {w.valeur} trouvé par l'IA{w.secours ? ' (⚠️ source de secours)' : ''}{w.source ? <> · <a href={w.source} target="_blank" rel="noreferrer" style={{ color: '#8fb4ff' }}>source</a></> : null}{w.note ? <div style={{ opacity: 0.8 }}>{w.note}</div> : null}
              </div>
            );
          })}
        </details>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button style={S.bouton(false)} onClick={() => setEtape(1)}>← Retour</button>
        <button style={S.bouton(false)} onClick={() => setSaisies((s) => { const n = { ...s }; joueursChoisis.forEach((j) => delete n[j.id]); return n; })}>Réinitialiser</button>
        <button style={{ ...S.bouton(true), flex: 1 }} onClick={() => { setCommentaire({ etat: 'rien', texte: '' }); setEtape(3); }}>Voir le podium</button>
      </div>
    </div>
  );

  // ---------------- Écran 3 : podium ----------------
  const ecran3 = resultat && (
    <div>
      {bandeauContexte}
      <div style={{ ...S.petit, marginBottom: 8 }}>{joueursChoisis.length === 2 ? 'Duel' : 'Podium'} selon vos coefficients, résultat basé sur vos chiffres.</div>
      {resultat.sommeCoefs === 0 ? (
        <div style={S.carte}>Aucun critère exploitable : mets un coefficient supérieur à 0 et remplis les 3 cases du critère.</div>
      ) : (
        classes.map((c) => (
          <div key={c.j.id} style={{ ...S.carte, display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ fontSize: 30 }}>{MEDAILLES[c.rang - 1]}</div>
            <Rond nom={c.j.nom} drapeau={c.j.drapeau} taille={46} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700 }}>{c.j.nom}</div>
              <div style={S.petit}>{fr1(c.score)} / 100{classes.filter((o) => o.rang === c.rang).length > 1 ? ' · égalité' : ''}</div>
            </div>
          </div>
        ))
      )}
      {resultat.ignores.length > 0 && <div style={{ ...S.petit, marginBottom: 8 }}>⚠️ Critères ignorés (case vide) : {resultat.ignores.join(', ')}.</div>}
      {avertissementsSources.length > 0 && (
        <div style={{ ...S.petit, marginBottom: 8, color: '#ffb36b' }}>
          ⚠️ * Sources différentes : à comparer avec prudence, les sites ne comptent pas toujours de la même façon.
        </div>
      )}
      <details style={S.carte}>
        <summary style={{ fontWeight: 600 }}>Détail des points</summary>
        <div style={{ ...S.petit, margin: '6px 0' }}>Pour chaque critère : le meilleur des joueurs comparés = 100 %, les autres au prorata, multiplié par le coefficient. Score = total divisé par la somme des coefficients utilisés.</div>
        {criteres.filter((c) => coefDe(c.key) > 0).map((c) => (
          <div key={c.key} style={{ marginBottom: 8, fontSize: 13 }}>
            <div style={{ fontWeight: 600 }}>{c.label}{avertissementsSources.some((w) => w.label === c.label) ? ' *' : ''} (coef {coefDe(c.key)})</div>
            {classes.map((x) => {
              const d = x.detail[c.key];
              return <div key={x.j.id}>{x.j.drapeau} {x.j.nom} : {enTexte(valeursChoisies[x.i][c.key]) || '—'}{d ? ` → ${Math.round(d.pct)} % → ${fr1(d.pts)} pts` : ' → ignoré'}</div>;
            })}
          </div>
        ))}
      </details>
      {getComment && (
        <div style={S.carte}>
          {commentaire.etat === 'rien' && <button style={S.bouton(false)} onClick={demanderCommentaire}>💬 Commentaire de l'IA</button>}
          {commentaire.etat === 'charge' && <div>Écriture du commentaire…</div>}
          {(commentaire.etat === 'ok' || commentaire.etat === 'erreur') && <div style={{ whiteSpace: 'pre-wrap' }}>{commentaire.texte}</div>}
          <div style={{ ...S.petit, marginTop: 6 }}>L'IA commente seulement : le classement est calculé par l'application.</div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 8 }}>
        <button style={S.bouton(false)} onClick={() => setEtape(2)}>← Modifier</button>
        <button style={{ ...S.bouton(true), flex: 1 }} onClick={() => { setChoix([]); setEtape(1); }}>Nouveau VS</button>
      </div>
    </div>
  );

  if (!source) return <div style={{ padding: 12 }}>Données VS indisponibles.</div>;
  return <div style={{ padding: 4, color: '#fff' }}>{etape === 1 ? ecran1 : etape === 2 ? ecran2 : ecran3}</div>;
}
