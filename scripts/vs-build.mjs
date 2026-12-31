// Génère src/vsData.json à partir du tableur exporté en .xlsx.
// Usage :  npm run vs-data -- chemin/vers/VS.xlsx
// (ou sans argument : cherche scripts/VS.xlsx)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dossier = path.dirname(fileURLToPath(import.meta.url));
const SORTIE = path.join(dossier, '..', 'src', 'vsData.json');
const DRAPEAUX = JSON.parse(fs.readFileSync(path.join(dossier, 'vs-drapeaux.json'), 'utf8'));

// ---------- critères (source de vérité : l'appli les lit dans le JSON) ----------
const C = (key, label, def, extra = {}) => ({ key, label, ...def, ...extra });
const col = (h) => ({ col: h });
const CRITERES_ALLTIME = {
  offensif: [
    C('buts', 'Buts en carrière', col('Buts carrière')),
    C('passes', 'Passes décisives', col('Passes décisives')),
    C('trophees_clubs', 'Autres trophées de clubs (hors Ligue des champions)', { diff: ['Trophées clubs', 'Ligue des champions (nb)'] }),
    C('ligue_champions', 'Ligues des champions gagnées', col('Ligue des champions (nb)')),
    C('trophees_sel', 'Autres trophées de sélection (hors Coupe du monde)', { diff: ['Trophées sélection', 'Coupe du monde (nb)'] }),
    C('coupe_monde', 'Coupes du monde gagnées', col('Coupe du monde (nb)')),
    C('titres', 'Titres individuels (continent, championnat, pays)', { somme: ['Meilleur joueur continental (nb)', 'Meilleur joueur championnat (nb)'] }),
    C('buts_match', 'Buts par match', { ratio: ['Buts carrière', 'Matchs carrière (approx.)'] }, { decimales: 2 }),
    C('prix_club', 'Prix de meilleur joueur du club', col('Meilleur joueur du club (nb)'), { coefDefaut: 0 }),
  ],
  defensif: [
    C('matchs', 'Matchs de carrière', col('Matchs carrière (approx.)')),
    C('buts', 'Buts en carrière', col('Buts carrière')),
    C('passes', 'Passes décisives', col('Passes décisives')),
    C('trophees_clubs', 'Autres trophées de clubs (hors Ligue des champions)', { diff: ['Trophées clubs', 'Ligue des champions (nb)'] }),
    C('ligue_champions', 'Ligues des champions gagnées', col('Ligue des champions (nb)')),
    C('trophees_sel', 'Autres trophées de sélection (hors Coupe du monde)', { diff: ['Trophées sélection', 'Coupe du monde (nb)'] }),
    C('coupe_monde', 'Coupes du monde gagnées', col('Coupe du monde (nb)')),
    C('titres', 'Titres individuels (continent, championnat, pays)', { somme: ['Meilleur joueur continental (nb)', 'Meilleur joueur championnat (nb)'] }),
    C('prix_club', 'Prix de meilleur joueur du club', col('Meilleur joueur du club (nb)'), { coefDefaut: 0 }),
  ],
  gardien: [
    C('matchs', 'Matchs de carrière', col('Matchs carrière (approx.)')),
    C('clean_sheets', 'Matchs sans encaisser (clean sheets)', col('Clean sheets (nb)')),
    C('yachine', 'Trophées Yachine / meilleur gardien', col('Trophée Yachine / meilleur gardien (nb)')),
    C('trophees_clubs', 'Autres trophées de clubs (hors Ligue des champions)', { diff: ['Trophées clubs', 'Ligue des champions (nb)'] }),
    C('ligue_champions', 'Ligues des champions gagnées', col('Ligue des champions (nb)')),
    C('trophees_sel', 'Autres trophées de sélection (hors Coupe du monde)', { diff: ['Trophées sélection', 'Coupe du monde (nb)'] }),
    C('coupe_monde', 'Coupes du monde gagnées', col('Coupe du monde (nb)')),
    C('titres', 'Titres individuels (continent, championnat, pays)', { somme: ['Meilleur joueur continental (nb)', 'Meilleur joueur championnat (nb)'] }),
    C('prix_club', 'Prix de meilleur joueur du club', col('Meilleur joueur du club (nb)'), { coefDefaut: 0 }),
  ],
};
CRITERES_ALLTIME.ailier_gauche = CRITERES_ALLTIME.offensif;
CRITERES_ALLTIME.ailier_droit = CRITERES_ALLTIME.offensif;
CRITERES_ALLTIME.milieu = CRITERES_ALLTIME.offensif;
const CRITERES_SAISON = {
  offensif: [
    C('buts', 'Buts', col('Buts')),
    C('passes', 'Passes décisives', col('Passes décisives')),
    C('buts_match', 'Buts par match', { ratio: ['Buts', 'Matchs'] }, { decimales: 2 }),
    C('trophees', 'Trophées de la saison', col('Trophées de la saison')),
    C('matchs', 'Matchs joués', col('Matchs')),
  ],
  defensif: [
    C('matchs', 'Matchs joués', col('Matchs')),
    C('buts', 'Buts', col('Buts')),
    C('passes', 'Passes décisives', col('Passes décisives')),
    C('trophees', 'Trophées de la saison', col('Trophées de la saison')),
  ],
  gardien: [
    C('matchs', 'Matchs joués', col('Matchs')),
    C('clean_sheets', 'Matchs sans encaisser (clean sheets)', col('Clean sheets')),
    C('encaisses', 'Buts encaissés (moins = mieux)', col('Buts encaissés'), { bas: true }),
    C('trophees', 'Trophées de la saison', col('Trophées de la saison')),
  ],
};

CRITERES_SAISON.ailier_gauche = CRITERES_SAISON.offensif;
CRITERES_SAISON.ailier_droit = CRITERES_SAISON.offensif;
CRITERES_SAISON.milieu = CRITERES_SAISON.offensif;
const POSTES = ['offensif', 'ailier_gauche', 'ailier_droit', 'milieu', 'defensif', 'gardien'];
const vide = () => Object.fromEntries(POSTES.map((p) => [p, []]));

// ---------- utilitaires ----------
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const nombre = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && /^-?\d+([.,]\d+)?$/.test(v.trim())) return parseFloat(v.replace(',', '.'));
  return null; // « à relever », « indisponible », case vide...
};
const drapeau = (code) => {
  if (!code) return '🏳️';
  if (code === 'GB-ENG') return String.fromCodePoint(0x1f3f4, 0xe0067, 0xe0062, 0xe0065, 0xe006e, 0xe0067, 0xe007f);
  if (code === 'GB-SCT') return String.fromCodePoint(0x1f3f4, 0xe0067, 0xe0062, 0xe0073, 0xe0063, 0xe0074, 0xe007f);
  if (code === 'GB-WLS') return String.fromCodePoint(0x1f3f4, 0xe0067, 0xe0062, 0xe0077, 0xe006c, 0xe0073, 0xe007f);
  return [...code.toUpperCase()].map((c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65)).join('');
};
const manquants = new Set();

function valeur(crit, ligne, idx) {
  const get = (h) => {
    const i = idx[norm(h)];
    if (i === undefined) throw new Error(`Colonne introuvable : « ${h} »`);
    return nombre(ligne[i]);
  };
  if (crit.col) return get(crit.col);
  if (crit.somme) {
    const v = crit.somme.map(get);
    return v.some((x) => x === null) ? null : v.reduce((a, b) => a + b, 0);
  }
  if (crit.diff) {
    const [a, b] = crit.diff.map(get);
    return a === null || b === null ? null : Math.max(0, a - b);
  }
  if (crit.ratio) {
    const [a, b] = crit.ratio.map(get);
    if (a === null || b === null || b === 0) return null;
    const k = 1000;
    return Math.round((a / b) * k) / k;
  }
  return null;
}

function joueursDe(lignes, criteres, mode) {
  const entetes = lignes[0];
  const idx = {};
  entetes.forEach((h, i) => { if (h) idx[norm(h)] = i; });
  const iNom = idx['joueur'], iSource = idx['source'], iPays = idx['pays'];
  const iDoute = idx['points a verifier'];
  const iActif = idx['actif'];
  const sortie = [];
  for (const l of lignes.slice(1)) {
    const nom = l[iNom];
    if (!nom) continue;
    const code = DRAPEAUX.joueurs[nom] || (iPays !== undefined ? DRAPEAUX.pays[l[iPays]] : null);
    if (!code) manquants.add(nom + (iPays !== undefined ? ` (${l[iPays]})` : ''));
    const source = typeof l[iSource] === 'string' && l[iSource].startsWith('http') ? l[iSource] : null;
    const j = { nom: String(nom), drapeau: drapeau(code), source, doute: iDoute !== undefined && l[iDoute] ? String(l[iDoute]) : null, valeurs: {} };
    for (const c of criteres) j.valeurs[c.key] = valeur(c, l, idx);
    if (mode !== 'saison' && idx[norm('Matchs carrière (approx.)')] !== undefined) j.matchs = nombre(l[idx[norm('Matchs carrière (approx.)')]]);
    if (mode === 'saison') j.club = l[idx['club']] || null;
    sortie.push({ poste: iPoste(l, idx), j, actif: iActif !== undefined && norm(l[iActif]) === 'oui' });
  }
  return sortie;
}
function iPoste(l, idx) {
  const i = idx['categorie vs'];
  if (i === undefined) return null;
  const p = norm(l[i]).replace(/\s+/g, '_');
  return POSTES.includes(p) ? p : null;
}
const clesCriteres = (obj) => Object.fromEntries(Object.entries(obj).map(([p, cs]) => [p, cs.map(({ key, label, bas, decimales, coefDefaut }) => ({ key, label, bas: !!bas, decimales: decimales ?? 0, ...(coefDefaut !== undefined ? { coefDefaut } : {}) }))]));

// ---------- construction ----------
export function construire(feuilles) {
  const noms = Object.keys(feuilles);
  const trouve = (re) => noms.find((n) => re.test(norm(n)));
  const aujourdhui = new Date();
  const dateFr = aujourdhui.toLocaleDateString('fr-FR');
  const sortie = {
    genere: aujourdhui.toISOString().slice(0, 10),
    alltime: { date: dateFr, criteres: clesCriteres(CRITERES_ALLTIME), joueurs: vide() },
    activite: { date: dateFr, criteres: clesCriteres(CRITERES_ALLTIME), joueurs: vide() },
    saisons: [],
  };
  const feuillesAT = { offensif: trouve(/^attaquants/), ailier_gauche: trouve(/^ailiers? gauches?/), ailier_droit: trouve(/^ailiers? droits?/), milieu: trouve(/^milieux?/), defensif: trouve(/^defenseurs/), gardien: trouve(/^gardiens/) };
  for (const [poste, nom] of Object.entries(feuillesAT)) {
    if (!nom) { console.warn(`ℹ️  Pas d'onglet All Time pour « ${poste} » (poste vide pour l'instant)`); continue; }
    const lignes = joueursDe(feuilles[nom], CRITERES_ALLTIME[poste], 'alltime');
    if (!feuilles[nom][0].some((h) => norm(h) === 'actif')) console.warn(`⚠️  Colonne « Actif » absente dans l'onglet « ${nom} » : tous les joueurs vont dans All Time.`);
    sortie.alltime.joueurs[poste] = lignes.filter((x) => !x.actif).map((x) => x.j);
    sortie.activite.joueurs[poste] = lignes.filter((x) => x.actif).map((x) => x.j);
  }
  for (const nom of noms.filter((n) => /^saison \d{4}-\d{4}$/.test(norm(n)))) {
    const id = nom.match(/\d{4}-\d{4}/)[0];
    const joueurs = vide();
    // les critères sont les mêmes pour chaque poste ; le poste vient de « Catégorie VS »
    for (const poste of Object.keys(joueurs)) {
      joueursDe(feuilles[nom], CRITERES_SAISON[poste], 'saison').filter((x) => x.poste === poste).forEach((x) => joueurs[poste].push(x.j));
    }
    sortie.saisons.push({ id, label: `Saison ${id}`, date: dateFr, criteres: clesCriteres(CRITERES_SAISON), joueurs });
  }
  sortie.saisons.sort((a, b) => b.id.localeCompare(a.id));
  return sortie;
}

// ---------- exécution ----------
async function main() {
  const arg = process.argv[2] || path.join(dossier, 'VS.xlsx');
  let feuilles;
  if (arg.endsWith('.json')) {
    feuilles = JSON.parse(fs.readFileSync(arg, 'utf8'));
  } else {
    if (!fs.existsSync(arg)) { console.error(`❌ Fichier introuvable : ${arg}\nTélécharge le tableur en .xlsx et relance : npm run vs-data -- ~/Downloads/VS.xlsx`); process.exit(1); }
    const XLSX = (await import('xlsx')).default;
    const wb = XLSX.readFile(arg);
    feuilles = Object.fromEntries(wb.SheetNames.map((n) => [n, XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: null, raw: true })]));
  }
  const data = construire(feuilles);
  fs.writeFileSync(SORTIE, JSON.stringify(data, null, 1));
  const n = (o) => Object.values(o).reduce((a, l) => a + l.length, 0);
  console.log(`✅ ${path.relative(process.cwd(), SORTIE)} écrit : ${n(data.alltime.joueurs)} joueurs All Time, ${n(data.activite.joueurs)} en activité, ${data.saisons.length} saison(s) (${data.saisons.map((s) => `${s.id} : ${n(s.joueurs)} joueurs`).join(', ')}).`);
  if (manquants.size) console.warn(`⚠️  Drapeau manquant pour : ${[...manquants].join(', ')}\n    → ajoute-les dans scripts/vs-drapeaux.json (code pays à 2 lettres, ex. "FR").`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
