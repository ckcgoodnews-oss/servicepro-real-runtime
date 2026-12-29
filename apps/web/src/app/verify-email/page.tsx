'use client';
import {FormEvent,useState,useEffect} from 'react';
import {apiUrl} from '@/auth/session';
import {BrandMark} from '@/components/BrandMark';
export default function VerifyEmailPage(){
 const [token,set]=useState(''),[done,finish]=useState(false),[message,show]=useState(''),[busy,wait]=useState(false);
 useEffect(()=>{const s=location.hash.slice(1);if(/^[a-f0-9]{64}$/.test(s)){set(s);history.replaceState(null,'',location.pathname)}},[]);
 async function send(e:FormEvent<HTMLFormElement>){
  e.preventDefault();wait(true);
  const body=token?{token}:{email:new FormData(e.currentTarget).get('email')};
  try{
   const res=await fetch(apiUrl('/api/v1/trial/'+(token?'verify-email':'resend-verification')),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const data=await res.json();
   if(!res.ok){if(res.status===400)set('');throw Error(data.error?.message||'Please try again.')}
   if(token){finish(true);show(data.data.installed?data.data.installed+' installed. Sign in to customize your workspace.':'Sign in to customize your workspace.')}
   else show('If a trial is pending, check your inbox. Wait one minute between requests.');
  }catch(err){show(err instanceof Error?err.message:'Please try again.')}finally{wait(false)}
 }
 return <main className="simple-auth"><section className="auth-card"><BrandMark/><h1>{done?'Workspace ready':token?'Confirm your email':'Check your email'}</h1>
 {!done&&<form onSubmit={send}>{!token&&<><p>Open your verification email within 24 hours. If you need another link, enter your work email.</p><label>Work email<input required type="email" name="email"/></label></>}
 <button className="button" disabled={busy}>{busy?'Please wait…':token?'Activate workspace':'Resend verification'}</button></form>}
 <p role="status">{message}</p><a href="/login/">Sign in →</a></section></main>
}