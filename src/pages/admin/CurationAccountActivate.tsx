import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {Helmet} from 'react-helmet-async';
import {CheckCircle2,LockKeyhole,ShieldCheck} from 'lucide-react';

export default function CurationAccountActivate(){
 const [token]=useState(()=>window.location.hash.slice(1));
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState(''),[error,setError]=useState('');
 const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[unavailable,setUnavailable]=useState(false);
 const pending=useRef(false);
 const validToken=/^[a-f0-9]{64}$/.test(token);
 useEffect(()=>{window.history.replaceState(null,'',window.location.pathname+window.location.search);},[]);
 const signIn=<Link to="/admin/login" className="mt-6 block rounded-xl bg-ted-red px-5 py-3 text-center font-semibold text-white">Continue to sign in</Link>;
 return <main className="min-h-screen bg-zinc-950 p-5 text-white flex items-center justify-center">
  <Helmet><title>Activate curation access | TEDxAmman</title><meta name="robots" content="noindex,nofollow"/><meta name="referrer" content="no-referrer"/></Helmet>
  <section className="w-full max-w-lg rounded-2xl border border-white/10 bg-zinc-900 p-6 sm:p-9">
   <p className="text-2xl font-black"><span className="text-ted-red">TEDx</span>Amman</p>
   <p className="mt-8 text-xs font-semibold uppercase tracking-[.18em] text-red-300">The people behind the ideas</p>
   <h1 className="mt-3 text-3xl font-bold">Your curation workspace.</h1>
   {done?<>
    <CheckCircle2 className="mt-6 text-emerald-300" size={32}/><h2 className="mt-3 text-lg font-semibold">Your password is ready.</h2>
    <p className="mt-3 text-sm leading-7 text-zinc-300">Sign in with the username in your invitation and the password you just created. Then follow the two-factor authentication setup to secure your account.</p>
    <p className="mt-3 text-sm leading-7 text-zinc-400">Your personal setup link is now used. Open the sign-in page for future visits.</p>{signIn}
   </>:!validToken||unavailable?<>
    <div className="mt-6 rounded-xl border border-amber-300/20 bg-amber-300/5 p-5">
     <h2 className="font-semibold">Already set your password?</h2>
     <p role="alert" className="mt-3 text-sm leading-7 text-zinc-300">{unavailable?'This setup link is unavailable. It may have already been used or expired.':'Open the personal password setup link from your invitation email to activate your new account.'}</p>
     <p className="mt-3 text-sm leading-7 text-zinc-300">If you have completed setup, sign in with your username and password. Personal setup links work only once.</p>
    </div>{signIn}
    <p className="mt-5 text-sm leading-7 text-zinc-400">Need a fresh setup link or help signing in? Contact <a className="text-red-300 underline break-words" href="mailto:communication@tedxamman.org">communication@tedxamman.org</a>. Keep your password and authenticator codes private.</p>
   </>:<>
    <p className="mt-5 text-sm leading-7 text-zinc-300">Welcome to the team’s home for speaker ideas, curation tasks, meetings and follow-ups. Create your own password to get started.</p>
    <form className="mt-6 space-y-5" onSubmit={async e=>{
     e.preventDefault();if(pending.current)return;setError('');
     if(password!==confirm){setError('The two passwords do not match.');return;}
     if(password.length<15||new TextEncoder().encode(password).length>72){setError('Use at least 15 characters and no more than 72 bytes.');return;}
     pending.current=true;setBusy(true);
     try{
      const response=await fetch('/.netlify/functions/curation-account-activate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,password})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok&&data.code==='ACTIVATION_LINK_UNAVAILABLE'){setPassword('');setConfirm('');setUnavailable(true);return;}
      if(!response.ok)throw new Error(data.error||'Password setup could not be confirmed. Please try again.');
      setPassword('');setConfirm('');setDone(true);
     }catch(e){setError(e instanceof Error?e.message:'Password setup could not be confirmed. If you already submitted it, try signing in before trying again.');}
     finally{pending.current=false;setBusy(false);}
    }}>
     <fieldset disabled={busy} className="space-y-5">
      <label className="block text-sm font-medium">New password<input autoFocus required type="password" autoComplete="new-password" minLength={15} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 outline-none focus:border-red-400"/></label>
      <label className="block text-sm font-medium">Confirm password<input required type="password" autoComplete="new-password" minLength={15} maxLength={72} value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 outline-none focus:border-red-400"/></label>
      <p className="text-xs leading-6 text-zinc-400">Choose a unique password of at least 15 characters, up to 72 bytes. This personal link expires after seven days.</p>
     </fieldset>
     {error&&<p role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm leading-6 text-red-200">{error}</p>}
     <button disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ted-red px-5 py-3 font-semibold disabled:opacity-40"><LockKeyhole size={17}/>{busy?'Securing your account…':'Create my password'}</button>
    </form>
    <div className="mt-6 flex gap-3 border-t border-white/10 pt-5 text-xs leading-6 text-zinc-400"><ShieldCheck className="shrink-0 text-red-300" size={18}/><p>Your account is limited to curation and speaker management. Two-factor authentication is required after password setup.</p></div>
    <Link className="mt-5 inline-block text-sm text-red-300 underline" to="/admin/login">Already have a password? Sign in</Link>
   </>}
  </section>
 </main>;
}
