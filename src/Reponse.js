import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function Reponse({ texte }) {
  return (
    <div className="reponse-md">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{texte || ''}</ReactMarkdown>
    </div>
  );
}
