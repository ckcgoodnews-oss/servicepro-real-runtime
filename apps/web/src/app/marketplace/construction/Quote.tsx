'use client';
import { useState, type FormEvent } from 'react';
import { apiUrl } from '@/auth/session';
import { type Offering } from './catalog';

export default function Quote({options,endpoint,initial,embedded=false}:{options:Offering[];endpoint:string;initial:string;embedded?:boolean}) {
  const live=Boolean(endpoint);
  const [selected,setSelected]=useState(initial);
  const [review,setReview] = useState<Record<string,string>>();
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const [receipt,setReceipt] = useState('');
  function check(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>;
    if(!fields.name.trim() || !fields.message.trim() || !/^[+() .0-9-]+$/.test(fields.phone) || !/^1?\d{10}$/.test(fields.phone.replace(/\D/g,''))){
      setError('Include your name, a US phone number and a project summary.');
      return;
    }
    setError('');
    setReview(fields);
  }
  async function send(){
    if(!live || !review || busy) return;
    setBusy(true);
    setError('');
    try{
      const response = await fetch(apiUrl(endpoint),{method:'POST',credentials:'omit',headers:{'content-type':'application/json'},body:JSON.stringify(review)});
      const payload = await response.json();
      if(!response.ok || !payload.data?.requestId) throw Error();
      setReceipt(payload.data.requestId);
      setReview(undefined);
    }catch{setError('We could not confirm delivery. Check your details before retrying.');}
    finally{setBusy(false);}
  }
  if(receipt) return <section role="status"><h2>Request received</h2><p>Reference {receipt}</p></section>;
  return <section>
    {embedded ? <h2>{review?'Review your request':'Project details'}</h2> : <><small>PROJECT INQUIRY</small><h1>{review?'Review your request':'Get a quote'}</h1></>}
    {!live && <p>Preview only. Use sample details. Nothing will be saved or sent.</p>}
    {error && <p role="alert">{error}</p>}
    <form hidden={!!review} onSubmit={check} autoComplete="off">
      <label>Service<select name="serviceId" required value={selected} onChange={e=>setSelected(e.target.value)}>
        <option value="">Choose a service</option>{options.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
      </select></label>
      <label>Full name<input name="name" required maxLength={90}/></label>
      <label>Phone<input name="phone" type="tel" required maxLength={25}/></label>
      <label>Email (optional)<input name="email" type="email" maxLength={200} pattern=".+@.+[.].+"/></label>
      <label>Project ZIP code<input name="zip" inputMode="numeric" pattern="[0-9]{5}" maxLength={5} required/></label>
      <label>Project summary (110 characters)<textarea name="message" required maxLength={110}/></label>
      <button disabled={!selected}>Review request →</button>
    </form>
    {review && <article><h2>{options.find(s=>s.id===selected)?.name}</h2>
      <p>{review.name} · {review.phone} {review.email}</p><p>ZIP {review.zip} · {review.message}</p>
      <button disabled={busy} onClick={()=>setReview(undefined)}>Edit details</button>{' '}
      {live && <button disabled={busy} onClick={send}>{busy?'Sending…':'Send request'}</button>}
    </article>}
  </section>;
}
