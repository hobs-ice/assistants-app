import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Reponse from './Reponse';


const SERVER = 'https://assistants-app-production.up.railway.app';

const styles = {
  container: { padding: 16, maxWidth: 600, margin: '0 auto' },
  card: { background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: 20, marginBottom: 16 },
  cardTitle: { color: 'white', fontWeight: 700, fontSize: 16, marginBottom: 16 },
  input: { width: '100%', background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 10, padding: '12px 14px', color: 'white', fontSize: 14, outline: 'none', marginBottom: 10, boxSizing: 'border-box' },
  searchBtn: { width: '100%', background: 'linear-gradient(135deg, #2196f3, #1565c0)', border: 'none', borderRadius: 10, padding: '13px', color: 'white', fontWeight: 700, fontSize: 15, cursor: 'pointer', marginBottom: 10 },
  navBtn: { padding: '8px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.15)', background: 'transparent', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontSize: 11, fontWeight: 600 },
  navBtnActive: { background: '#2196f3', color: 'white', border: '1px solid #2196f3' },
  result: { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 16, color: 'rgba(255,255,255,0.85)', fontSize: 14, lineHeight: 1.7 },
  backBtn: { background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontSize: 14, marginBottom: 16, padding: 0 },
  select: { width: '100%', background: '#1a1a2e', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 10, padding: '12px 14px', color: 'white', fontSize: 14, outline: 'none', marginBottom: 10, boxSizing: 'border-box' },
};

export default function Permis({ onBack }) {
  const [section, setSection] = useState('conseils');
  const [typePermis, setTypePermis] = useState('B');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState('');
const [loading, setLoading] = useState(false);
const [manoeuvreResult, setManoeuvreResult] = useState('');
const [manoeuvreLoading, setManoeuvreLoading] = useState(false);

  const [ville, setVille] = useState('');
  const [manoeuvre, setManoeuvre] = useState('creneau');
  const [panneauImage, setPanneauImage] = useState(null);
const [panneauResult, setPanneauResult] = useState('');
const [panneauLoading, setPanneauLoading] = useState(false);
const [quizQuestion, setQuizQuestion] = useState(null);
const [quizReponse, setQuizReponse] = useState('');
const [quizLoading, setQuizLoading] = useState(false);
const [quizScore, setQuizScore] = useState(() => parseInt(localStorage.getItem('quiz_score_permis_France') || '0'));
const [quizTotal, setQuizTotal] = useState(() => parseInt(localStorage.getItem('quiz_total_permis_France') || '0'));
const [quizNiveau, setQuizNiveau] = useState(() => parseInt(localStorage.getItem('quiz_niveau_permis_France') || '1'));
const [bonnesConsecutives, setBonnesConsecutives] = useState(() => parseInt(localStorage.getItem('quiz_consecutives_permis_France') || '0'));
const [questionsDejaVues, setQuestionsDejaVues] = useState(() => 
  JSON.parse(localStorage.getItem('quiz_questions_permis_France') || '[]')
);
const [pays, setPays] = useState('France');
const [typeResult, setTypeResult] = useState('');
const [typeLoading, setTypeLoading] = useState(false);






  const askIA = async (prompt) => {
    setLoading(true);
    setResult('');
    
    try {
      const response = await fetch(`${SERVER}/api/claude`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{
            role: 'user',
            content: `Tu es exclusivement un expert du permis de conduire dans l'app Macaifer.
IMPORTANT : Si la question n'est PAS liée au permis de conduire ou au code de la route, réponds UNIQUEMENT : "Je suis l'assistant Permis 🪪 Essayez un autre assistant MacAlfer !"

Pays : ${pays}
Permis ${typePermis} — Question : ${question}

Donne des conseils pratiques adaptés aux règles de ${pays}.`


          }]
        })
      });
      const data = await response.json();
      setResult(data.content[0].text);
    } catch {
      setResult('⚠️ Service temporairement indisponible. Réessayez dans un instant.');
    }
    setLoading(false);
  };

const scannerPanneau = async () => {
  if (!panneauImage) return;
  setPanneauLoading(true);
  setPanneauResult('');
  try {
    const res = await fetch('https://ywtngdmvlfgoptwdejje.supabase.co/functions/v1/analyze-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageData: panneauImage.data,
        mediaType: panneauImage.type,
        prompt: `Tu es un expert du code de la route français.
IMPORTANT : Si l'image ne montre PAS un panneau de signalisation routière, réponds UNIQUEMENT : "❌ Cette image ne contient pas de panneau de signalisation. Veuillez photographier un panneau routier."

Si c'est bien un panneau, analyse et donne :
1. 🚦 Nom officiel du panneau
2. 📝 Signification exacte
3. ⚖️ Obligation légale (que doit faire le conducteur ?)
4. ⚠️ Sanctions en cas de non-respect
5. 💡 Astuce pour le mémoriser`
      })
    });
    const data = await res.json();
    setPanneauResult(data.text || 'Impossible d\'analyser');
  } catch {
    setPanneauResult('Erreur — réessayez');
  }
  setPanneauLoading(false);
};

const genererQuestion = async () => {
  setQuizLoading(true);
  setQuizReponse('');
  setQuizQuestion(null);
  try {
    const niveaux = [
  '',
  'DÉBUTANT (ex: Quelle est la vitesse maximale en ville ? Faut-il mettre sa ceinture à l\'arrière ?)',
  'INTERMÉDIAIRE (ex: Quelle distance de sécurité sur autoroute à 130km/h ? Taux d\'alcool maximum ?)',
  'AVANCÉ (ex: Dans quel cas peut-on dépasser par la droite ? Quelle priorité à un carrefour sans signalisation ?)',
  'DIFFICILE (ex: Quelle est la distance d\'arrêt à 90km/h par temps de pluie ? Règle de priorité pour les véhicules d\'urgence ?)',
  'TRÈS DIFFICILE (ex: Dans quel cas un feu orange fixe oblige-t-il à s\'arrêter ? Quelle signalisation pour une route à double sens sans marquage ?)',
  'EXPERT ABSOLU (ex: Quelle est la règle exacte pour dépasser un tramway ? Dans quel cas précis peut-on utiliser les voies réservées aux bus ?)'
];
const niveauLabel = niveaux[quizNiveau] || niveaux[1];

    const response = await fetch('https://ywtngdmvlfgoptwdejje.supabase.co/functions/v1/quiz-ia', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    prompt: `Génère une question UNIQUE de niveau ${niveauLabel} sur le code de la route de ${pays}.
IMPORTANT : Ne génète PAS ces questions déjà posées : ${questionsDejaVues.slice(-5).join(' | ')}
Seed: ${Date.now()}-${Math.random()}.
Réponds UNIQUEMENT en JSON :
{"question":"...","reponses":["A. ...","B. ...","C. ...","D. ..."],"bonne_reponse":"A","explication":"..."}`
  })
});
const data = await response.json();
const clean = data.text.replace(/```json|```/g, '').trim();

    
    const parsed = JSON.parse(clean);
setQuizQuestion(parsed);
const shuffled = [...parsed.reponses].sort(() => Math.random() - 0.5);
const newBonne = shuffled.find(r => r[0] === parsed.bonne_reponse);
setQuizQuestion({ ...parsed, reponses: shuffled, bonne_reponse: newBonne[0] });

const newVues = [...questionsDejaVues.slice(-10), parsed.question];
setQuestionsDejaVues(newVues);
localStorage.setItem(`quiz_questions_permis_${pays}`, JSON.stringify(newVues));


  } catch {
    setQuizQuestion(null);
  }
  setQuizLoading(false);
};


const verifierReponse = (reponse) => {
  setQuizReponse(reponse);
  const newTotal = quizTotal + 1;
  setQuizTotal(newTotal);
  localStorage.setItem(`quiz_total_permis_${pays}`, newTotal);
  
  if (reponse[0] === quizQuestion.bonne_reponse) {
    const newScore = quizScore + 1;
    const newConsecutives = bonnesConsecutives + 1;
    setQuizScore(newScore);
    setBonnesConsecutives(newConsecutives);
    localStorage.setItem(`quiz_consecutives_permis_${pays}`, newConsecutives);

    localStorage.setItem(`quiz_score_permis_${pays}`, newScore);
    
    // Passage au niveau supérieur après 20 bonnes réponses consécutives
    if (newConsecutives >= 20 && quizNiveau < 3) {
      const newNiveau = quizNiveau + 1;
      setQuizNiveau(newNiveau);
      setBonnesConsecutives(0);
      localStorage.setItem(`quiz_niveau_permis_${pays}`, newNiveau);
    }
  } else {
    setBonnesConsecutives(0);
  }
};



  return (
    <div style={styles.container}>
      <button onClick={onBack} style={styles.backBtn}>← Retour</button>

      <div style={{ background: 'linear-gradient(135deg, #2196f3, #1565c0)', borderRadius: 16, padding: 20, marginBottom: 16, textAlign: 'center' }}>
        <div style={{ fontSize: 40, marginBottom: 8 }}>🚗</div>
        <div style={{ color: 'white', fontWeight: 800, fontSize: 20 }}>Assistant Permis</div>
        <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13 }}>Code, manœuvres, auto-écoles et conseils</div>
      </div>

      {/* NAVIGATION */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 16 }}>
        {[
          { id: 'conseils', label: '💡 Conseils IA' },
          { id: 'manoeuvres', label: '🔄 Manœuvres' },
          { id: 'autoecole', label: '🏫 Auto-école' },
          { id: 'types', label: '📋 Types de permis' },
          { id: 'panneau', label: '📸 Scanner panneau' },
          { id: 'quiz', label: '🎯 Quiz code' },

        ].map(s => (
          <button key={s.id} onClick={() => { setSection(s.id); setResult(''); }}
            style={{ ...styles.navBtn, ...(section === s.id ? styles.navBtnActive : {}), fontSize: 11 }}>
            {s.label}
          </button>
        ))}
      </div>

      {/* CONSEILS IA */}
      {section === 'conseils' && (
        <div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>💡 Conseils et révision</div>
            <select style={styles.select} value={typePermis} onChange={e => setTypePermis(e.target.value)}>
              <option value="B">🚗 Permis B (voiture)</option>
              <option value="A">🏍️ Permis A (moto)</option>
              <option value="A1">🛵 Permis A1 (125cc)</option>
              <option value="A2">🏍️ Permis A2</option>
              <option value="C">🚛 Permis C (poids lourd)</option>
              <option value="BE">🚐 Permis BE (remorque)</option>
              <option value="bateau">⛵ Permis bateau (permis côtier)</option>
            </select>
            <select style={styles.select} value={pays} onChange={e => setPays(e.target.value)}>
  <option value="France">🇫🇷 France</option>
  <option value="Belgique">🇧🇪 Belgique</option>
  <option value="Suisse">🇨🇭 Suisse</option>
  <option value="Canada">🇨🇦 Canada</option>
  <option value="Maroc">🇲🇦 Maroc</option>
  <option value="Sénégal">🇸🇳 Sénégal</option>
  <option value="Côte d'Ivoire">🇨🇮 Côte d'Ivoire</option>
  <option value="Algérie">🇩🇿 Algérie</option>
  <option value="Tunisie">🇹🇳 Tunisie</option>
</select>

            <input style={styles.input} placeholder="Votre question (ex: comment réussir le créneau ?)"
              value={question} onChange={e => setQuestion(e.target.value)} />
            <button style={styles.searchBtn} disabled={loading || !question}
              onClick={() => askIA(`Permis ${typePermis} — Question : ${question}\n\nDonne des conseils pratiques, clairs et adaptés au permis ${typePermis}.`)}>
              {loading ? '⏳ Réponse en cours...' : '💡 Obtenir des conseils'}
            </button>
          </div>
          {result && <div style={styles.card}><div style={styles.result}><Reponse texte={result} /></div></div>}

          {typeResult && <div style={styles.card}><div style={styles.result}><Reponse texte={typeResult} /></div></div>}

        </div>
      )}

      {/* MANŒUVRES */}
      {section === 'manoeuvres' && (
        <div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>🔄 Guide des manœuvres</div>
            <select style={styles.select} value={manoeuvre} onChange={e => { setManoeuvre(e.target.value); setResult(''); }}>

              <option value="creneau">🅿️ Créneau</option>
              <option value="bataille">🔄 Bataille</option>
              <option value="demi-tour">↩️ Demi-tour</option>
              <option value="marche arriere">⬅️ Marche arrière</option>
              <option value="depassement">🚗 Dépassement</option>
              <option value="priorite">⚠️ Priorités</option>
              <option value="rond-point">🔵 Rond-point</option>
            </select>
            <button style={styles.searchBtn} disabled={loading}
              onClick={async () => {
  setManoeuvreLoading(true);
  setManoeuvreResult('');
  try {
    const response = await fetch(`${SERVER}/api/claude`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{
          role: 'user',
          content: `Tu es exclusivement un expert du permis de conduire français dans l'app Macaifer.
Explique-moi étape par étape comment réussir la manœuvre : ${manoeuvre}
Donne des astuces pratiques, les erreurs à éviter et les points clés pour l'examinateur.`
        }]
      })
    });
    const data = await response.json();
    setManoeuvreResult(data.content[0].text);
  } catch {
    setManoeuvreResult('Erreur');
  }
  setManoeuvreLoading(false);
}}>
  {manoeuvreLoading ? '⏳ Chargement...' : '🔄 Voir le guide'}
</button>
</div>
{manoeuvreResult && <div style={styles.card}><div style={styles.result}><Reponse texte={manoeuvreResult} /></div></div>}
</div>

      )}

      {/* AUTO-ÉCOLE */}
      {section === 'autoecole' && (
        <div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>🏫 Choisir son auto-école</div>
            <input style={styles.input} placeholder="Votre ville (ex: Paris, Lyon...)"
              value={ville} onChange={e => setVille(e.target.value)} />
            <select style={styles.select} value={typePermis} onChange={e => setTypePermis(e.target.value)}>
              <option value="B">🚗 Permis B</option>
              <option value="A">🏍️ Permis moto</option>
              <option value="C">🚛 Permis poids lourd</option>
              <option value="bateau">⛵ Permis bateau</option>
            </select>
            <button style={styles.searchBtn} disabled={loading || !ville}
                            onClick={() => askIA(`Je veux choisir une auto-école pour le permis ${typePermis} à ${ville}.\n\nDonne-moi, sans citer d'auto-école précise :\n1. Les critères pour choisir une bonne auto-école\n2. Les questions à poser avant de s'inscrire\n3. Les pièges à éviter (forfaits trompeurs, frais cachés, heures non incluses)\n4. Le prix moyen du permis ${typePermis} en France\n5. Les aides au financement (CPF, permis à 1 € par jour, aides régionales, aides de France Travail, aides pour les jeunes)\n6. Les alternatives (auto-école en ligne, permis accéléré, conduite supervisée)\n\nTermine en conseillant de comparer plusieurs établissements de ${ville} (avis, taux de réussite à l'examen, tarifs détaillés).`)}>
              {loading ? '⏳ Recherche...' : '🏫 Guide pour bien choisir'}
            </button>
            
          </div>
          {result && <div style={styles.card}><div style={styles.result}><Reponse texte={result} /></div></div>}
        </div>
      )}

      {/* TYPES DE PERMIS */}
      {section === 'types' && (
        <div>
          <div style={styles.card}>
            <div style={styles.cardTitle}>📋 Types de permis</div>
            <select style={styles.select} value={typePermis} onChange={e => setTypePermis(e.target.value)}>
              <option value="B">🚗 Permis B (voiture)</option>
              <option value="A">🏍️ Permis A (moto)</option>
              <option value="A1">🛵 Permis A1 (125cc)</option>
              <option value="A2">🏍️ Permis A2</option>
              <option value="C">🚛 Permis C (poids lourd)</option>
              <option value="CE">🚛 Permis CE (semi-remorque)</option>
              <option value="BE">🚐 Permis BE (remorque)</option>
              <option value="bateau">⛵ Permis bateau côtier</option>
              <option value="fluvial">🚤 Permis fluvial</option>
            </select>
            <button style={styles.searchBtn} disabled={loading}
              onClick={async () => {
  setTypeLoading(true);
  setTypeResult('');
  try {
    const response = await fetch(`${SERVER}/api/claude`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{
          role: 'user',
          content: `Tu es exclusivement un expert du permis de conduire dans l'app Macaifer.
Explique-moi tout sur le permis ${typePermis} en France :
1. Les conditions d'accès (âge, prérequis)
2. Les étapes pour l'obtenir
3. Le coût moyen
4. La durée de formation
5. Ce qu'il permet de conduire
6. Les spécificités et astuces`
        }]
      })
    });
    const data = await response.json();
    setTypeResult(data.content[0].text);
  } catch {
    setTypeResult('Erreur');
  }
  setTypeLoading(false);
}}>
  {typeLoading ? '⏳ Chargement...' : '📋 En savoir plus'}
</button>
</div>
{typeResult && <div style={styles.card}><div style={styles.result}><Reponse texte={typeResult} /></div></div>}
</div>
)}


      {/* SCANNER PANNEAU */}
{section === 'panneau' && (
  <div>
    <div style={styles.card}>
      <div style={styles.cardTitle}>📸 Scanner un panneau</div>
      <div style={{ ...styles.result, marginBottom: 12, fontSize: 12 }}>
        📷 Prenez en photo un panneau de signalisation — l'IA l'identifie et explique sa signification !
      </div>
      <input type="file" accept="image/*" onChange={async e => {
        const file = e.target.files[0];
        if (!file) return;
        const canvas = document.createElement('canvas');
        const img = new Image();
        img.onload = () => {
          const MAX = 400;
          let w = img.width, h = img.height;
          if (w > MAX) { h = h * MAX / w; w = MAX; }
          if (h > MAX) { w = w * MAX / h; h = MAX; }
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          const base64 = canvas.toDataURL('image/jpeg', 0.3).split(',')[1];
          setPanneauImage({ data: base64, type: 'image/jpeg' });
        };
        img.src = URL.createObjectURL(file);
      }} style={{ color: 'white', marginBottom: 12, fontSize: 13 }} />
      {panneauImage && (
        <button style={styles.searchBtn} onClick={scannerPanneau} disabled={panneauLoading}>
          {panneauLoading ? '⏳ Analyse en cours...' : '🚦 Identifier le panneau'}
        </button>
      )}
    </div>
    {panneauResult && (
      <div style={styles.card}>
        <div style={styles.cardTitle}>🚦 Panneau identifié</div>
        <div style={{ color: 'white', fontSize: 13, lineHeight: 1.7 }}>
  <div className="panneau-result" style={{ color: 'white', fontSize: 13, lineHeight: 1.7 }}>
  <ReactMarkdown remarkPlugins={[remarkGfm]}>{panneauResult}</ReactMarkdown>
</div>

</div>



      </div>
    )}
  </div>
)}

{/* QUIZ */}
{section === 'quiz' && (
  <div>
    <div style={styles.card}>
      <div style={styles.cardTitle}>🎯 Quiz Code de la Route</div>
      <select style={styles.select} value={pays} onChange={e => { 
  const newPays = e.target.value;
  setPays(newPays);
  setQuizQuestion(null);
  setQuizReponse('');
  setQuestionsDejaVues(JSON.parse(localStorage.getItem(`quiz_questions_permis_${newPays}`) || '[]'));
  setBonnesConsecutives(parseInt(localStorage.getItem(`quiz_consecutives_permis_${newPays}`) || '0'));
  setQuizScore(parseInt(localStorage.getItem(`quiz_score_permis_${newPays}`) || '0'));
  setQuizTotal(parseInt(localStorage.getItem(`quiz_total_permis_${newPays}`) || '0'));
  setQuizNiveau(parseInt(localStorage.getItem(`quiz_niveau_permis_${newPays}`) || '1'));
}}
>
  <option value="France">🇫🇷 France</option>
  <option value="Belgique">🇧🇪 Belgique</option>
  <option value="Suisse">🇨🇭 Suisse</option>
  <option value="Canada">🇨🇦 Canada</option>
  <option value="Luxembourg">🇱🇺 Luxembourg</option>
</select>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
  <div>
    <span style={{ color: 'white', fontSize: 13 }}>Score : {quizScore}/{quizTotal}</span>
    <span style={{ marginLeft: 12, fontSize: 11, color: quizNiveau === 1 ? '#2ecc71' : quizNiveau === 2 ? '#f39c12' : '#e74c3c' }}>
      {quizNiveau === 1 ? '🟢 Débutant' : quizNiveau === 2 ? '🟡 Intermédiaire' : '🔴 Expert'}
    </span>
  </div>
  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}>
      {20 - bonnesConsecutives} bonne(s) pour niveau suivant
    </span>
    <button onClick={() => { setQuizScore(0); setQuizTotal(0); setQuizQuestion(null); setQuizReponse(''); setBonnesConsecutives(0); setQuizNiveau(1); localStorage.removeItem('quiz_score'); localStorage.removeItem('quiz_total'); localStorage.removeItem('quiz_niveau'); }}
      style={{ background: 'none', border: '1px solid rgba(255,255,255,0.3)', borderRadius: 6, padding: '4px 10px', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', fontSize: 11 }}>
      Réinitialiser
    </button>
  </div>
</div>

      <button style={styles.searchBtn} onClick={genererQuestion} disabled={quizLoading}>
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
            <button key={i} onClick={() => !quizReponse && verifierReponse(r)}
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

    <style>{`
  .panneau-result table { width: 100%; border-collapse: collapse; margin: 8px 0; }
  .panneau-result td, .panneau-result th { border: 1px solid rgba(255,255,255,0.2); padding: 6px 8px; font-size: 12px; }
  .panneau-result th { background: rgba(33,150,243,0.3); }
  .panneau-result h2 { font-size: 15px; color: #2196f3; margin: 12px 0 6px; }
  .panneau-result p { margin: 6px 0; }
  .panneau-result ul { padding-left: 16px; }
`}</style>

  </div>
)}

    </div>
  );
}
