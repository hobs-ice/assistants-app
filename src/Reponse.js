cat > src/Reponse.js <<'EOF'
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

function nettoyer(t) {
  return (t || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/li>\s*<li>/gi, ' ; ')
    .replace(/<\/?[a-z][^>]*>/gi, '');
}

export default function Reponse({ texte }) {
  return (
    <div className="reponse-md">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{nettoyer(texte)}</ReactMarkdown>
    </div>
  );
}
EOF
