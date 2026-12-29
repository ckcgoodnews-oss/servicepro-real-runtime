'use client';
import {useState} from 'react';
import {catalog,Demo,Header,Footer,Art,title,keyOf,trial,contact} from './Aardvark';
import {faq} from './AardvarkFAQ';
const picks=['hvac','construction','plumbing','electrical','landscape'].map(k=>catalog.find(i=>keyOf(i)===k)!);
const steps=[
 ['Choose your industry','Pick a starting point with workflows for the jobs your team handles.','/marketplace/','Browse templates'],
 ['Make it yours','Set your services, choose modules and fields, and add your brand before publishing.','/storefront-builder/','Open builder'],
 ['Launch your workspace','Verify your account, invite staff and publish your customer site when it’s ready.','/start-free/','Create workspace']
];
export function Landing(){
 const [industry,set]=useState(0),[step,select]=useState(0),[annual,toggle]=useState(false);
 const item=picks[industry];
 return <div className="ae"><Header/><main id="main-content" tabIndex={-1}>
 <section className="aeHero"><div className="aeWrap aeHeroGrid">
  <div><div className="aeKicker"><i/> ServicePro CRM builder</div>
  <h1>Build a CRM for <em>your trade.</em></h1>
  <p>Start with an industry template. Connect leads, schedules, invoices and customer updates in one workspace your team can use in minutes.</p>
  <div className="aeActions"><a className="aeBtn" href={trial(item)}>Start building <span>→</span></a><a className="aeBtn pale" href="/marketplace/">Browse marketplace</a></div>
  <small>14-day free trial &nbsp;·&nbsp; No credit card required</small></div>
  <div className="aeStage"><div className="aePicker"><span>Interactive preview</span><select value={industry} aria-label="Preview industry" onChange={e=>set(+e.target.value)}>{picks.map((p,i)=><option value={i} key={p.code}>{title(p)}</option>)}</select></div><Demo key={item.code} item={item}/></div>
 </div></section>
 <section className="aeWrap aeSection" id="builder"><div className="aeKicker">How it works</div><h2>From template to first job</h2>
 <div className="aeSteps">{steps.map(([name,desc],i)=><button key={name} aria-pressed={step===i} onClick={()=>select(i)}><b>0{i+1}</b><strong>{name}</strong><span>{desc}</span></button>)}</div>
 <div className="aeStepPanel"><span>{['Explore construction, HVAC, plumbing and more.','Already signed in? Open your company’s storefront editor.','New to ServicePro? Start a free workspace.'][step]}</span><a href={steps[step][2]}>{steps[step][3]} →</a></div></section>
 <section className="aeTint"><div className="aeWrap aeSection"><div className="aeKicker">Marketplace</div><div className="aeRow"><h2>Start with familiar work</h2><a href="/marketplace/">Explore all templates →</a></div>
 <div className="aeCards">{picks.slice(0,3).map(p=><a className="aeCard" href={'/marketplace/?preview='+p.code} key={p.code}><Art item={p}/><div><h3>{title(p)} ↗</h3><p>{p.description}</p></div></a>)}</div></div></section>
 <section id="platform" className="aeDark"><div className="aeWrap aeSection"><div className="aeKicker">Inside ServicePro</div><h2>Field operations, finally in sync</h2>
 <div className="aeCaps">{[
 ['CRM & operations','Track leads, assign jobs and turn completed work into invoices.'],
 ['Customer websites','Publish services and collect requests with your own branding.'],
 ['Multi-tenant core','Separate company records with tenant-scoped access and database row-level policies.'],
 ['AI & automation','Use AI-assisted answers and reusable follow-up messages where enabled.'],
 ['Roles & permissions','Control which staff can access operations, billing and customer information.'],
 ['Platform administration','Manage company workspaces and installations from one admin account.']
 ].map(([n,d],i)=><div key={n}><small>0{i+1} /</small><h3>{n}</h3><p>{d}</p></div>)}</div></div></section>
 <section className="aeWrap aeSection" id="pricing"><div className="aeKicker">Plans in USD</div>
 <div className="aeRow"><h2>Choose a plan for your team</h2><div className="aeSwitch">{['Monthly','Annual (save 15%)'].map((v,i)=><button key={v} aria-pressed={annual===!!i} onClick={()=>toggle(!!i)}>{v}</button>)}</div></div>
 <div className="aePlans">{[['Starter','3 users · 100 active jobs','Customers, scheduling and invoicing'],['Professional','12 users · 500 active jobs','Starter plus dispatch, estimates, customer portal and reporting'],['Enterprise','Unlimited users and jobs','Professional plus AI assistant, marketplace management, custom integrations and dedicated support']].map(([n,cap,features],i)=><article key={n}><h3>{n}</h3>{i===2&&<small>From </small>}<strong>{annual?['$499.80','$1,519.80','$3,049.80'][i]:['$49','$149','$299'][i]}</strong><small> / {annual?'year':'month'}</small><b>{cap}</b><p>{features}</p><a className={'aeBtn '+(i===1?'':'pale')} href={i===2?contact+'?subject=Enterprise%20CRM%20'+(annual?'annual':'monthly'):'/start-free/?source='+n+'&plan='+n.toLowerCase()+'&billing='+(annual?'annual':'monthly')}>{i===2?'Contact sales':'Start free trial'} →</a></article>)}</div>
 <p>Additional users on Starter and Professional cost {annual?'$153 per year':'$15 per month'} each. Annual billing saves 15% on plans and extra users.</p>
 <p>New customer rates. Existing workspaces keep their current pricing. Trials include Professional features. Paid access is arranged with ServicePro.</p></section>
 <section id="faq" className="aeWrap aeSection"><h2>Common questions</h2>{faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
 <section className="aeEnd"><div className="aeWrap aeRow"><h2>Ready to build your CRM?</h2><a className="aeBtn pale" href="/start-free/">Launch free workspace →</a></div></section>
 </main><Footer/></div>
}