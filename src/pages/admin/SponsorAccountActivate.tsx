import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Helmet} from 'react-helmet-async';

export default function SponsorAccountActivate(){
 const [token]=useState(()=>location.hash.slice(1));
 const validToken=/^[a-f0-9]{64}$/.test(token);
 const [password,setPassword]=useState(''),[confirm,setConfirm]=useState('');
 const [error,setError]=useState(''),[busy,setBusy]=useState(false),[done,setDone]=useState(false),[unavailable,setUnavailable]=useState(false);
 useEffect(()=>{history.replaceState(null,'',location.pathname);},[]);
 const signIn=<Link to="/admin/login" className="block mt-6 rounded-lg bg-ted-red px-4 py-3 text-center font-bold">Continue to sign in</Link>;
 return <main className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-5">
  <Helmet><title>Activate partnerships access | TEDxAmman</title><meta name="robots" content="noindex,nofollow"/></Helmet>
  <section className="max-w-md w-full rounded-2xl border border-zinc-800 bg-zinc-900 p-7">
   <p className="text-xl font-black mb-8"><span className="text-ted-red">TEDx</span>Amman</p>
   <h1 className="text-2xl font-bold">Your partnerships workspace</h1>
   {done?<>
    <p className="mt-4 text-zinc-300">Your password is set. Sign in with the username from your invitation and the password you just created. Follow the two-factor setup to finish securing your account.</p>
    <p className="mt-3 text-sm text-zinc-400">Password setup is complete. Use the sign-in page for future visits.</p>
    {signIn}
   </>:!validToken||unavailable?<>
    <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 space-y-3">
     <h2 className="font-semibold">Ready to sign in?</h2>
     <p role="alert" className="text-sm text-zinc-300">{unavailable?'This password setup link is unavailable. It may have already been used or expired.':'Open your personal password setup link from your invitation email to activate a new account.'}</p>
     <p className="text-sm text-zinc-300">If you already created your password, continue to sign in with your username and that password. A setup link can only be used once.</p>
    </div>
    {signIn}
    <p className="mt-5 text-sm text-zinc-400 leading-relaxed">If you have not completed setup, or cannot remember your password, ask the management team for a new personal setup link at <a className="text-red-300 underline break-words" href="mailto:communication@tedxamman.org">communication@tedxamman.org</a>. Keep passwords and authentication codes private.</p>
   </>:<>
    <form className="mt-4 space-y-4" onSubmit={async e=>{
     e.preventDefault();setError('');
     if(password!==confirm){setError('Passwords do not match.');return;}
     setBusy(true);
     try{
      const response=await fetch('/.netlify/functions/sponsor-account-activate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,password})});
      const data=await response.json();
      // Retain the fallback while older API versions may still serve requests.
      if(!response.ok&&(data.code==='ACTIVATION_LINK_UNAVAILABLE'||/activation link is invalid.*(?:used|expired)/i.test(data.error||''))){setPassword('');setConfirm('');setUnavailable(true);return;}
      if(!response.ok)throw Error(data.error||'Unable to activate account.');
      setPassword('');setConfirm('');setDone(true);
     }catch(e){setError(e instanceof Error?e.message:'Activation failed. Please try again.');}
     finally{setBusy(false);}
    }}>
     <p className="text-sm text-zinc-400">First visit? Create your own password here. Your account gives access only to the partnerships workspace.</p>
     <label className="block text-sm">New password<input required type="password" autoComplete="new-password" minLength={15} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 w-full rounded-lg bg-zinc-950 border border-zinc-700 p-3"/></label>
     <label className="block text-sm">Confirm password<input required type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-2 w-full rounded-lg bg-zinc-950 border border-zinc-700 p-3"/></label>
     <p className="text-xs text-zinc-400">Use at least 15 characters. This invitation can be used once and expires after seven days.</p>
     {error&&<p role="alert" className="text-red-300 text-sm">{error}</p>}
     <button disabled={busy} className="w-full rounded-lg bg-ted-red py-3 font-bold disabled:opacity-40">{busy?'Securing your account…':'Set password'}</button>
    </form>
    <div className="mt-6 border-t border-zinc-700 pt-5 text-center">
     <p className="text-sm text-zinc-400">Already created your password?</p>
     <Link to="/admin/login" className="mt-2 inline-block font-semibold text-red-300 underline">Sign in to your account</Link>
    </div>
   </>}
  </section>
 </main>;
}
