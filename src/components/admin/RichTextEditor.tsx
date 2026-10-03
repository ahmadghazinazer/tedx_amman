import { useEffect, useRef } from 'react';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';

interface Props { value: string; onChange: (value: string) => void; }

export default function RichTextEditor({ value, onChange }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Quill | null>(null);
  const change = useRef(onChange);
  const lastHtml = useRef(value);
  change.current = onChange;

  useEffect(() => {
    if (!host.current) return;
    const container = document.createElement('div');
    host.current.append(container);
    const quill = new Quill(container, {
      theme: 'snow', placeholder: 'Type your message here...',
      modules: { toolbar: [[{ header: [1, 2, 3, false] }], ['bold', 'italic', 'underline', 'strike'], [{ list: 'ordered' }, { list: 'bullet' }], ['link', 'clean']] },
    });
    quill.root.setAttribute('role', 'textbox');
    quill.root.setAttribute('aria-label', 'Message body');
    quill.root.setAttribute('aria-multiline', 'true');
    quill.setContents(quill.clipboard.convert({ html: lastHtml.current }), 'silent');
    const handleChange = () => {
      const html = quill.getSemanticHTML();
      lastHtml.current = html;
      change.current(html);
    };
    quill.on('text-change', handleChange);
    editor.current = quill;
    const element = host.current;
    return () => { quill.off('text-change', handleChange); editor.current = null; element.replaceChildren(); };
  }, []);

  useEffect(() => {
    if (!editor.current || value === lastHtml.current) return;
    lastHtml.current = value;
    editor.current.setContents(editor.current.clipboard.convert({ html: value }), 'silent');
  }, [value]);

  return <div ref={host} className="bg-zinc-950 rounded-lg text-white mb-2" />;
}
