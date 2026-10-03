import { useEffect,useState } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { fetchNetlifyFunction } from '../../utils/api';

export default function EmailPreview({subject,message,audience='ALL',deliveryMode='group',recipientEmail=''}:{subject:string;message:string;audience?:string;deliveryMode?:'group'|'individual';recipientEmail?:string}) {
  const {token} = useAdminAuth();
  const [html,setHtml] = useState('');
  const [error,setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setHtml(''); setError('');
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetchNetlifyFunction('admin-broadcast',{method:'POST',signal:controller.signal,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({subject:subject || 'TEDxAmman update',message:message || 'Your message will appear here.',audience,deliveryMode,recipientEmail,preview:true})});
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load preview');
        if (!controller.signal.aborted) setHtml(data.html);
      } catch (error) { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Unable to load preview'); }
    },250);
    return () => { clearTimeout(timer);controller.abort(); };
  },[subject,message,audience,deliveryMode,recipientEmail,token]);
  if (error) return <p role="alert" className="p-4 text-red-400">{error}</p>;
  if (!html) return <p className="p-4 text-gray-400">Preparing email preview…</p>;
  const policy = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: https://tedxamman.org;">';
  return <iframe title="TEDxAmman email preview" sandbox="" srcDoc={html.replace('<head>','<head>'+policy)} className="w-full min-h-[600px] rounded-lg border-0 bg-white" />;
}
