import Reponse from './Reponse';
import React, { useState, useEffect } from 'react';
import Vs from './Vs';

async function commentaireVs(prompt) {
  const response = await fetch('https://assistants-app-production.up.railway.app/api/claude', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'user', content: prompt }] })
  });
  const data = await response.json();
  const texte = (data.content && data.content[0] && data.content[0].text) || data.reply || data.text || data.message || data.response;
  if (!texte) throw new Error('Réponse vide');
  return texte;
}



const sportsPopulaires = [
  { id: 'soccer', label: '⚽ Football', query: 'football' },
  { id: 'tennis', label: '🎾 Tennis', query: 'Tennis' },
  { id: 'basketball', label: '🏀 Basketball', query: 'Basketball' },
  { id: 'rugby', label: '🏉 Rugby', query: 'Rugby' },
  { id: 'cycling', label: '🚴 Cyclisme', query: 'cyclisme' },
  { id: 'athletics', label: '🏃 Athlétisme', query: 'athlétisme' },
  { id: 'swimming', label: '🏊 Natation', query: 'natation' },
  { id: 'boxing', label: '🥊 Boxe', query: 'Boxe' },
  { id: 'mma', label: '🥋 MMA', query: 'MMA' },
  { id: 'formula1', label: '🏎️ F1', query: 'Formule 1' },
  { id: 'golf', label: '⛳ Golf', query: 'Golfeur PGA' },
  { id: 'volleyball', label: '🏐 Volleyball', query: 'Volley-ball' },
];

export default function Sport({ onBack }) {
  const [section, setSection] = useState('actu');
  const [sportSelec, setSportSelec] = useState('soccer');
  const [searchQuery, setSearchQuery] = useState('');
  const [equipeResult, setEquipeResult] = useState(null);
  const [sportifResult, setSportifResult] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchType, setSearchType] = useState('equipe');
  
  const [sportifAge, setSportifAge] = useState('');
  const [sportifNiveau, setSportifNiveau] = useState('debutant');
  const [sportifObjectif, setSportifObjectif] = useState('');
  const [sportifContraintes, setSportifContraintes] = useState([]);
  const [sportifResult2, setSportifResult2] = useState('');
  const [sportifLoading, setSportifLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [titreChoisi, setTitreChoisi] = useState('');
  const [actus, setActus] = useState([]);
const [actusLoading, setActusLoading] = useState(false);
const [actusErreur, setActusErreur] = useState('');
const [actuQuery, setActuQuery] = useState('');
const [actuOuvert, setActuOuvert] = useState(0);
const [actuSugg, setActuSugg] = useState([]);
const [actuTitre, setActuTitre] = useState('');
const [actuClub, setActuClub] = useState('');
  
  const [quizSport, setQuizSport] = useState('soccer');
const [quizQuestion, setQuizQuestion] = useState(null);
const [quizReponse, setQuizReponse] = useState('');
const [quizLoading, setQuizLoading] = useState(false);
const [questionsDejaVues, setQuestionsDejaVues] = useState(() => 
  JSON.parse(localStorage.getItem('quiz_questions_soccer') || '[]')
);
const [quizScore, setQuizScore] = useState(() => parseInt(localStorage.getItem('quiz_score_soccer') || '0'));
const [quizTotal, setQuizTotal] = useState(() => parseInt(localStorage.getItem('quiz_total_soccer') || '0'));
const [quizNiveau, setQuizNiveau] = useState(() => parseInt(localStorage.getItem('quiz_niveau_soccer') || '1'));
const [bonnesConsecutives, setBonnesConsecutives] = useState(() => parseInt(localStorage.getItem('quiz_consecutives_soccer') || '0'));



  const contraintes = [
    { id: 'budget', label: '💰 Budget limité' },
    { id: 'temps', label: '⏱ Peu de temps' },
    { id: 'interieur', label: '🏠 En intérieur' },
    { id: 'exterieur', label: '🌳 En extérieur' },
    { id: 'seul', label: '👤 Seul' },
    { id: 'equipe', label: '👥 En équipe' },
    { id: 'contact', label: '🤝 Contact' },
    { id: 'handicap', label: '♿ Adapté handicap' },
  ];

  const rechercherEquipe = async (titreDirect) => {
    const titre = typeof titreDirect === 'string' ? titreDirect : '';
    if (!titre && !searchQuery.trim()) return;
    setSuggestions([]);
    setSearchLoading(true);
    setEquipeResult(null);
    setSportifResult(null);
    const definir = (palmares) => setEquipeResult({ nom: titre || searchQuery, palmares });
    try {
      const url = 'https://assistants-app-production.up.railway.app/api/palmares?' +
        (titre ? 'titre=' + encodeURIComponent(titre) : 'q=' + encodeURIComponent(searchQuery.trim()));
      const response = await fetch(url);
      if (!response.ok) throw new Error('indisponible');
      const data = await response.json();
      if (data.found) {
        definir(
          '### ' + data.titre + '\n\n' + data.texte +
          '\n\n---\n\nSource : [' + data.source + '](' + data.url + '). Contenu adapté pour l\'affichage.'
        );
      } else {
        definir('Aucun palmarès trouvé pour « ' + (titre || searchQuery) + ' ». Choisissez une suggestion dans la liste ou vérifiez l\'orthographe.');
      }
    } catch (error) {
      console.error('Erreur:', error);
      definir('⚠️ Service temporairement indisponible. Réessayez dans un instant.');
    }
    setSearchLoading(false);
  };

  const choisirSuggestion = (s) => {
    setSearchQuery(s.titre);
    setTitreChoisi(s.titre);
    setSuggestions([]);
    rechercherEquipe(s.titre);
  };

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 3 || q === titreChoisi) { setSuggestions([]); return; }
    const t = setTimeout(async () => {
      try {
        const r = await fetch('https://assistants-app-production.up.railway.app/api/palmares-suggest?q=' + encodeURIComponent(q));
        setSuggestions(r.ok ? await r.json() : []);
      } catch (e) { setSuggestions([]); }
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery, titreChoisi]);
  const chargerActus = async (sujet, depuisChamp) => {
    const q = (sujet || '').trim();
    if (!q) return;
    setActusLoading(true);
    setActusErreur('');
    setActus([]);
    setActuClub(depuisChamp ? q : '');
    setActuSugg([]);
    setActuOuvert(0);
    try {
    const r = await fetch('https://assistants-app-production.up.railway.app/api/actus?q=' + encodeURIComponent(q) + (depuisChamp ? '' : '&puce=1'));
      if (!r.ok) throw new Error('indisponible');
      const data = await r.json();
      const liste = Array.isArray(data) ? data : [];
      setActus(liste);
      if (!liste.length) setActusErreur('Pas de news pour le moment sur ce sujet. « ' + q + ' ».');
    } catch (e) {
      setActusErreur('⚠️ Actualités indisponibles pour le moment. Réessayez dans un instant.');
    }
    setActusLoading(false);
  };

    useEffect(() => {
    const q = actuQuery.trim();
    if (q.length < 3 || q === actuTitre) { setActuSugg([]); return; }
    const t = setTimeout(async () => {
      try {
        const r = await fetch('https://assistants-app-production.up.railway.app/api/palmares-suggest?q=' + encodeURIComponent(q));
        const d = await r.json();
        setActuSugg(Array.isArray(d) ? d : []);
      } catch (e) { setActuSugg([]); }
    }, 300);
    return () => clearTimeout(t);
  }, [actuQuery, actuTitre]);

  useEffect(() => {
    if (section !== 'actu' || actus.length > 0 || actusLoading) return;
    const sport = sportsPopulaires.find(s => s.id === sportSelec);
    if (sport) chargerActus(sport.query);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section]);


  const conseilSport = async () => {
    setSportifLoading(true);
    setSportifResult2('');
    try {
      const response = await fetch('https://assistants-app-production.up.railway.app/api/claude', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{
            role: 'user',
            content: `Tu es exclusivement un coach sportif expert dans l'app MacAlfer.
IMPORTANT : Si la question n'est PAS liée au sport ou à l'activité physique, réponds : "Je suis l'assistant Sport 🏅 Essayez un autre assistant MacAlfer plus adapté !"

Tu es un coach sportif expert. Recommande le sport idéal pour cette personne.


Âge : ${sportifAge || 'Non spécifié'}
Niveau : ${sportifNiveau}
Objectif : ${sportifObjectif || 'Non spécifié'}
Contraintes : ${sportifContraintes.join(', ') || 'Aucune'}

Réponds avec :
🏆 SPORT RECOMMANDÉ (le meilleur choix avec explication)
🥈 2 ALTERNATIVES (avec pourquoi)
💪 POURQUOI CE SPORT EST FAIT POUR TOI
🚀 COMMENT COMMENCER (étapes pratiques)
⚠️ POINTS D'ATTENTION

Sois enthousiaste et motivant ! Maximum 300 mots.`
          }]
        })
      });
      const data = await response.json();
      setSportifResult2(data.content[0].text);
    } catch {
      setSportifResult2('⚠️ Service temporairement indisponible. Réessayez dans un instant.');
    }
    setSportifLoading(false);
  };

const genererQuizSport = async () => {
  setQuizLoading(true);
  setQuizReponse('');
  setQuizQuestion(null);
  try {
    const niveaux = [
  '',
  'DÉBUTANT (ex: Combien de joueurs dans une équipe de foot ? Qui a gagné Roland Garros 2020 ?)',
  'INTERMÉDIAIRE (ex: Quel pays a gagné le plus de Coupes du Monde ? Quel est le record du 100m ?)',
  'AVANCÉ (ex: Combien de Grand Chelem a gagné Federer ? Quel club a gagné la Ligue des Champions en 2012 ?)',
  'DIFFICILE (ex: Quel joueur a marqué le but de la main en 1986 ? Quel nageur a gagné 8 médailles d\'or en 2008 ?)',
  'TRÈS DIFFICILE (ex: Quel est le record de points en NBA en un match ? Quel pays a remporté la première Coupe du Monde de Rugby ?)',
  'EXPERT ABSOLU (ex: Quel joueur de tennis a le ratio victoires/défaites le plus élevé de l\'histoire ? Quel coureur a gagné 5 Tours de France consécutifs avant Armstrong ?)'
];
const niveauLabel = niveaux[quizNiveau] || niveaux[1];

    const sportLabel = sportsPopulaires.find(s => s.id === quizSport)?.label || quizSport;
    const response = await fetch('https://ywtngdmvlfgoptwdejje.supabase.co/functions/v1/quiz-ia', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: `Génère une question UNIQUE de niveau ${niveauLabel} sur : ${sportLabel} (histoire, champions, records, règles, compétitions).
IMPORTANT : Ne génère PAS ces questions déjà posées : ${questionsDejaVues.slice(-5).join(' | ')}
Seed: ${Date.now()}-${Math.random()}.
Réponds UNIQUEMENT en JSON :
{"question":"...","reponses":["A. ...","B. ...","C. ...","D. ..."],"bonne_reponse":"A","explication":"..."}`
      })
    });
    const data = await response.json();
    const clean = data.text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    const shuffled = [...parsed.reponses].sort(() => Math.random() - 0.5);
    const newBonne = shuffled.find(r => r[0] === parsed.bonne_reponse);
    setQuizQuestion({ ...parsed, reponses: shuffled, bonne_reponse: newBonne[0] });
    const newVues = [...questionsDejaVues.slice(-10), parsed.question];
    setQuestionsDejaVues(newVues);
    localStorage.setItem(`quiz_questions_${quizSport}`, JSON.stringify(newVues));
  } catch {
    setQuizQuestion(null);
  }
  setQuizLoading(false);
};

const verifierQuizSport = (reponse) => {
  setQuizReponse(reponse);
  const newTotal = quizTotal + 1;
  setQuizTotal(newTotal);
  localStorage.setItem(`quiz_total_${quizSport}`, newTotal);
  if (reponse[0] === quizQuestion.bonne_reponse) {
    const newScore = quizScore + 1;
    const newConsecutives = bonnesConsecutives + 1;
    setQuizScore(newScore);
    setBonnesConsecutives(newConsecutives);
    localStorage.setItem(`quiz_score_${quizSport}`, newScore);
    localStorage.setItem(`quiz_consecutives_${quizSport}`, newConsecutives);
    if (newConsecutives >= 20 && quizNiveau < 6) {
      const newNiveau = quizNiveau + 1;
      setQuizNiveau(newNiveau);
      setBonnesConsecutives(0);
      localStorage.setItem(`quiz_niveau_${quizSport}`, newNiveau);
    }
  } else {
    setBonnesConsecutives(0);
    localStorage.setItem(`quiz_consecutives_${quizSport}`, 0);
  }
};


  return (
    <div style={{ padding: '10px' }}>
      <button onClick={onBack} style={styles.backBtn}>← Retour</button>

      <div style={{ ...styles.header, background: 'linear-gradient(135deg, #f5365c, #f56036)' }}>
        <div style={{ fontSize: 48 }}>🏅</div>
        <h2 style={styles.headerTitle}>Assistant Sport</h2>
        <p style={styles.headerSub}>Résultats · Palmarès · Coaching · Actualité</p>
      </div>

      {/* NAVIGATION */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6, marginBottom: 16 }}>
        {[
          { id: 'actu', label: '📰 Actus & résultats' },
          { id: 'palmares', label: '🎖️ Palmarès' },
          { id: 'conseil', label: '🎯 Mon sport' },
          { id: 'coach', label: '👨‍🏫 Coach' },
          { id: 'vs', label: '⚔️ VS' },
          { id: 'quiz', label: '🎯 Quiz' }
        ].map(s => (
          <button key={s.id} onClick={() => setSection(s.id)}
            style={{ ...styles.navBtn, ...(section === s.id ? styles.navBtnActive : {}), fontSize: 11 }}>
            {s.label}
          </button>
        ))}
        
      </div>

            {/* ACTUS & RÉSULTATS */}
      {section === 'actu' && (
        <div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>📰 Actus & résultats</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {sportsPopulaires.map(s => (
                <button key={s.id}
                  onClick={() => { setActuQuery(''); setSportSelec(s.id); chargerActus(s.query); }}
                  style={{ ...styles.filtreBtn, ...(sportSelec === s.id && !actuQuery.trim() ? styles.filtreBtnActive : {}) }}>
                  {s.label}
                </button>
              ))}
            </div>
                        <input style={styles.input}
              placeholder="Un club ou un sportif (ex: PSG, Nadal, Lakers...)"
              value={actuQuery}
              onChange={e => { setActuQuery(e.target.value); setActuTitre(''); }}
              onKeyDown={e => e.key === 'Enter' && chargerActus(actuQuery, true)} />
            {actuSugg.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                {actuSugg.map((s, i) => (
                  <div key={i}
                    onClick={() => { setActuQuery(s.titre); setActuTitre(s.titre); setActuSugg([]); chargerActus(s.titre, true); }}
                    style={{ color: '#fff', padding: '10px 4px', borderTop: i ? '1px solid rgba(128,128,128,0.25)' : 'none', cursor: 'pointer' }}>
                    <div style={{ fontWeight: 700 }}>{s.titre}</div>
                    <div style={{ fontSize: 12, opacity: 0.7 }}>{s.description}</div>
                  </div>
                ))}
              </div>
            )}
            <button style={styles.searchBtn} onClick={() => chargerActus(actuQuery, true)} disabled={actusLoading || !actuQuery.trim()}>
              {actusLoading ? '⏳ Chargement...' : '🔍 Voir les actus'}
            </button>
            {actuClub ? (
              <a href={`https://www.google.com/search?q=${encodeURIComponent(actuClub + ' résultats matchs')}`}
                target="_blank" rel="noreferrer"
                style={{ ...styles.searchBtn, display: 'block', textAlign: 'center', textDecoration: 'none', marginTop: 8, background: 'linear-gradient(135deg, #4285f4, #1a4fd6)' }}>
                🔵 Résultats en direct (Google)
              </a>
            ) : null}
          </div>

          {(actus.length > 0 || actusErreur || actusLoading) && (
            <div style={styles.card}>
              <div style={styles.cardTitle}>🗞️ Dernières actualités</div>
              {actusLoading && <div style={{ textAlign: 'center', padding: 12, color: '#fff', opacity: 0.8 }}>⏳ Chargement...</div>}
              {actusErreur && <div style={{ padding: 12, color: '#fff' }}>{actusErreur}</div>}
              {actus.map((a, i) => {
                const ouvert = actuOuvert === i;
                return (
                  <div key={i} onClick={() => setActuOuvert(ouvert ? -1 : i)}
                    style={{ cursor: 'pointer', color: '#fff', padding: '12px 0', borderTop: i ? '1px solid rgba(128,128,128,0.25)' : 'none' }}>
                    {ouvert && a.image && a.image !== 'None' ? (
                      <img src={a.image} alt="" onError={e => { e.target.style.display = 'none'; }}
                        style={{ width: '100%', maxHeight: 200, objectFit: 'cover', borderRadius: 12, marginBottom: 10 }} />
                    ) : null}
                    <div style={{ fontWeight: 700, fontSize: ouvert ? 17 : 15, lineHeight: 1.35 }}>{a.titre}</div>
                    {ouvert && a.description ? <div style={{ fontSize: 13, opacity: 0.8, marginTop: 6, lineHeight: 1.45 }}>{a.description}</div> : null}
                                        {ouvert ? (
                      <a href={a.url} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                        style={{ display: 'inline-block', marginTop: 8, fontSize: 13, color: '#8ab4ff', textDecoration: 'none' }}>
                        Lire l'article original sur {a.source} ↗
                      </a>
                    ) : null}
                    <div style={{ fontSize: 12, opacity: 0.6, marginTop: 6 }}>
                      {a.source}{a.date ? ' · ' + a.date.split('-').reverse().join('/') : ''}
                      {' · '}{ouvert ? 'Réduire ▴' : 'Lire l\'essentiel ▾'}
                    </div>
                  </div>
                );
              })}
              {actus.length > 0 && (
                                <div style={{ fontSize: 11, opacity: 0.5, marginTop: 8, color: '#fff' }}>
                  Powered by <a href="https://currentsapi.services" target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>Currents News API</a>. Touchez un titre pour l'ouvrir.
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* PALMARÈS */}
      {section === 'palmares' && (
                <div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>🎖️ Palmarès équipe ou sportif</div>
            <input style={styles.input}
              placeholder="Club, équipe ou sportif (ex. PSG, Nadal, Michael Jordan)"
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setTitreChoisi(''); }}
              onKeyDown={e => e.key === 'Enter' && rechercherEquipe()} />
            {suggestions.length > 0 && (
              <div style={{ margin: '8px 0 12px', borderRadius: 12, overflow: 'hidden', border: '1px solid rgba(128,128,128,0.35)' }}>
                {suggestions.map((s, i) => (
                  <div key={i} onClick={() => choisirSuggestion(s)}
                    style={{ padding: '10px 14px', cursor: 'pointer', color: '#fff', background: 'rgba(255,255,255,0.05)', borderTop: i ? '1px solid rgba(128,128,128,0.25)' : 'none' }}>
                    <div style={{ fontWeight: 700 }}>{s.titre}</div>
                    {s.description ? <div style={{ fontSize: 12, opacity: 0.7 }}>{s.description}</div> : null}
                  </div>
                ))}
              </div>
            )}
            <button style={styles.searchBtn} onClick={rechercherEquipe} disabled={searchLoading}>
              {searchLoading ? '⏳ Recherche en cours...' : '🔍 Voir le palmarès'}
            </button>
          </div>

          {/* RÉSULTAT */}
          {equipeResult && (
            <div style={styles.card}>
              <div style={styles.cardTitle}>🏅 {equipeResult.nom}</div>
              <div style={{ ...styles.infoBox, fontSize: 14, lineHeight: 1.6, color: '#333' }}>
                <Reponse texte={equipeResult.palmares} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
                
              </div>
            </div>
          )}
        </div>
      )}

      {/* QUEL SPORT POUR TOI */}
      {section === 'conseil' && (
        <div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>🎯 Quel sport est fait pour toi ?</div>
            <input style={styles.input} placeholder="Ton âge" type="number" value={sportifAge} onChange={e => setSportifAge(e.target.value)} />
            <div style={styles.cardTitle}>📊 Ton niveau</div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              {[
                { id: 'debutant', label: '🌱 Débutant' },
                { id: 'intermediaire', label: '📈 Intermédiaire' },
                { id: 'avance', label: '🏆 Avancé' },
              ].map(n => (
                <button key={n.id} onClick={() => setSportifNiveau(n.id)}
                  style={{ ...styles.typeBtn, flex: 1, ...(sportifNiveau === n.id ? styles.typeBtnActive : {}) }}>
                  {n.label}
                </button>
              ))}
            </div>
            <input style={styles.input}
              placeholder="Ton objectif (ex: perdre du poids, me défouler, compétition...)"
              value={sportifObjectif}
              onChange={e => setSportifObjectif(e.target.value)} />
            <div style={styles.cardTitle}>⚙️ Tes contraintes</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {contraintes.map(c => (
                <button key={c.id}
                  onClick={() => setSportifContraintes(prev =>
                    prev.includes(c.label) ? prev.filter(x => x !== c.label) : [...prev, c.label]
                  )}
                  style={{ ...styles.filtreBtn, ...(sportifContraintes.includes(c.label) ? styles.filtreBtnActive : {}) }}>
                  {c.label}
                </button>
              ))}
            </div>
            <button style={styles.searchBtn} onClick={conseilSport} disabled={sportifLoading}>
              {sportifLoading ? '⏳ Analyse...' : '🎯 Trouver mon sport idéal'}
            </button>
          </div>
          {sportifResult2 && (
            <div style={styles.card}>
              <div style={styles.cardTitle}>🏆 Ton sport idéal</div>
              <div style={{ ...styles.infoBox, whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.8, color: '#333' }}>
                <Reponse texte={sportifResult2} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* COACH */}
      {section === 'coach' && (
        <div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>👨‍🏫 Trouver un coach sportif</div>
            <a href="https://eastcoach-westcoach.com/"
              target="_blank" rel="noreferrer"
              style={{ ...styles.searchBtn, textDecoration: 'none', textAlign: 'center', display: 'block' }}>
              👨‍🏫 Coming soon..
                 
            </a>
          </div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>🏟️ Trouver une salle / terrain</div>
            <a href="https://www.google.com/maps/search/salle+de+sport"
              target="_blank" rel="noreferrer"
              style={{ ...styles.searchBtn, textDecoration: 'none', textAlign: 'center', background: 'linear-gradient(135deg, #4285f4, #0f9d58)' }}>
              🗺️ Salle de sport proche
            </a>
          </div>
        </div>
      )}
      {/* QUIZ SPORT */}
{section === 'quiz' && ( 
  <div>
    <div style={styles.card}>
      <div style={styles.cardTitle}>🎯 Quiz Sport</div>
      
      <select style={styles.select} value={quizSport} onChange={e => {
        const newSport = e.target.value;
        setQuizSport(newSport);
        setQuizQuestion(null);
        setQuizReponse('');
        setQuestionsDejaVues(JSON.parse(localStorage.getItem(`quiz_questions_${newSport}`) || '[]'));
        setBonnesConsecutives(parseInt(localStorage.getItem(`quiz_consecutives_${newSport}`) || '0'));
        setQuizScore(parseInt(localStorage.getItem(`quiz_score_${newSport}`) || '0'));
        setQuizTotal(parseInt(localStorage.getItem(`quiz_total_${newSport}`) || '0'));
        setQuizNiveau(parseInt(localStorage.getItem(`quiz_niveau_${newSport}`) || '1'));
      }}>
        {sportsPopulaires.map(s => (
          <option key={s.id} value={s.id}>{s.label}</option>
        ))}
      </select>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <div>
          <span style={{ color: 'white', fontSize: 13 }}>Score : {quizScore}/{quizTotal}</span>
          <span style={{ marginLeft: 12, fontSize: 11, color: quizNiveau === 1 ? '#2ecc71' : quizNiveau === 2 ? '#f39c12' : '#e74c3c' }}>
            {['', '🤸 Amateur', '🏃 Licencié', '🥉 Podium régional', '🏅 Champion national', '🌍 Athlète international', '🐐 GOAT'][quizNiveau] || '🤸 Amateur'}

          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>{20 - bonnesConsecutives} pour niveau suivant</span>
          <button onClick={() => {
            setQuizScore(0); setQuizTotal(0); setQuizQuestion(null);
            setQuizReponse(''); setBonnesConsecutives(0); setQuizNiveau(1);
            localStorage.removeItem(`quiz_score_${quizSport}`);
            localStorage.removeItem(`quiz_total_${quizSport}`);
            localStorage.removeItem(`quiz_niveau_${quizSport}`);
            localStorage.removeItem(`quiz_questions_${quizSport}`);
            localStorage.removeItem(`quiz_consecutives_${quizSport}`);
          }} style={{ background: 'none', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 6, padding: '4px 10px', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontSize: 11 }}>
            Réinitialiser
          </button>
        </div>
      </div>

      <button style={styles.searchBtn} onClick={genererQuizSport} disabled={quizLoading}>
        {quizLoading ? '⏳ Génération...' : quizQuestion ? '➡️ Question suivante' : '🎯 Commencer le quiz'}
      </button>
    </div>

    {quizQuestion && (
      <div style={styles.card}>
        <div style={{ color: 'white', fontWeight: 700, fontSize: 15, marginBottom: 16 }}>{quizQuestion.question}</div>
        {quizQuestion.reponses.map((r, i) => {
          let bg = 'rgba(255,255,255,0.05)';
          if (quizReponse) {
            if (r[0] === quizQuestion.bonne_reponse) bg = 'rgba(46,204,113,0.3)';
            else if (r === quizReponse) bg = 'rgba(231,76,60,0.3)';
          }
          return (
            <button key={i} onClick={() => !quizReponse && verifierQuizSport(r)}
              style={{ width: '100%', background: bg, border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, padding: '10px 14px', color: 'white', cursor: quizReponse ? 'default' : 'pointer', fontSize: 13, marginBottom: 8, textAlign: 'left' }}>
              {r}
            </button>
          );
        })}
        {quizReponse && (
          <div style={{ marginTop: 12, padding: 12, background: 'rgba(255,255,255,0.05)', borderRadius: 8 }}>
            <div style={{ color: quizReponse[0] === quizQuestion.bonne_reponse ? '#2ecc71' : '#e74c3c', fontWeight: 700, marginBottom: 6 }}>
              {quizReponse[0] === quizQuestion.bonne_reponse ? '✅ Bonne réponse !' : '❌ Mauvaise réponse'}
            </div>
            <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>{quizQuestion.explication}</div>
          </div>
        )}
      </div>
    )}
  </div>
)}
{section === 'vs' && <Vs getComment={commentaireVs} />}


    </div>
  );
}

const styles = {
  backBtn: { background: 'rgba(255,255,255,0.1)', color: 'white', border: 'none', padding: '10px 20px', borderRadius: 10, cursor: 'pointer', fontSize: 14, marginBottom: 20 },
  header: { borderRadius: 20, padding: 30, textAlign: 'center', marginBottom: 20 },
  headerTitle: { color: 'white', fontSize: 24, fontWeight: 700, margin: '10px 0 6px' },
  headerSub: { color: 'rgba(255,255,255,0.7)', fontSize: 14 },
  card: { background: 'rgba(255,255,255,0.05)', borderRadius: 16, padding: 20, marginBottom: 16, backdropFilter: 'blur(10px)' },
  cardTitle: { color: 'white', fontSize: 16, fontWeight: 700, marginBottom: 12, borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: 8 },
  input: { width: '100%', padding: '12px 16px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.1)', color: 'white', fontSize: 15, marginBottom: 12, outline: 'none' },
  searchBtn: { width: '100%', padding: '14px', borderRadius: 12, border: 'none', background: 'linear-gradient(135deg, #f5365c, #f56036)', color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer' },
  navBtn: { padding: '10px 6px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontSize: 12, fontWeight: 600 },
  navBtnActive: { background: 'rgba(245,54,92,0.2)', color: '#f5365c', border: '1px solid #f5365c' },
  badge: { padding: '4px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600 },
  infoBox: { background: 'linear-gradient(135deg, #f8f9ff, #f3e8ff)', borderRadius: 12, padding: 16 },
  typeBtn: { flex: 1, padding: '10px', borderRadius: 10, border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontSize: 13 },
  typeBtnActive: { background: 'rgba(245,54,92,0.2)', color: '#f5365c', border: '1px solid #f5365c' },
  filtreBtn: { padding: '8px 12px', borderRadius: 20, border: '1px solid rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontSize: 12 },
  filtreBtnActive: { background: 'rgba(245,54,92,0.2)', color: '#f5365c', border: '1px solid #f5365c' },
};