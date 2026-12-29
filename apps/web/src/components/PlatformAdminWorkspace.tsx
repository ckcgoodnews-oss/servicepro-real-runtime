'use client';

import {FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {authFetch} from '@/auth/session';
import {ModuleChecklist} from '@/components/ModuleChecklist';
import {PasswordInput} from '@/components/PasswordInput';
import {SupportQueue} from './PlanWidgets';
import {SiteAdminManagement} from '@/components/SiteAdminManagement';

const availableModules = ['operations', 'crm', 'assets', 'inventory', 'billing', 'analytics', 'knowledge', 'communications', 'marketplace', 'administration'];

type Owner = {
  rateCard?:string; plan?:string; extra?:number;
  id: string;
  tenantId: string;
  email: string;
  name: string;
  entitlementId?: string;
  status?: string;
  expiresAt?: string;
  siteTypeItemId?: string;
};
type SiteType = {id:string;name:string;itemType:string;description:string};
type DashboardTenant = {
  tenantId:string;
  tenantName:string;
  tenantStatus:string;
  totalUsers:number;
  activeUsers:number;
  ownerCount:number;
  subscriptionStatus:string;
  subscriptionPlan:string;
  storageBytes:number;
  storageMetered:boolean;
};
type DashboardData = {
  summary:{
    totalTenants:number;
    activeUsers:number;
    owners:number;
    healthySubscriptions:number;
    storageBytes:number;
    meteredTenants:number;
  };
  tenants:DashboardTenant[];
  generatedAt:string;
};
type CreatedWorkspace = {tenantId:string;name:string};

function formatBytes(value:number){
  if(!value)return '0 B';
  const units=['B','KB','MB','GB','TB'];
  const index=Math.min(Math.floor(Math.log(value)/Math.log(1024)),units.length-1);
  return `${(value/Math.pow(1024,index)).toFixed(index===0?0:1)} ${units[index]}`;
}
function title(value:string){
  return value.replaceAll('_',' ').replace(/\b\w/g,letter=>letter.toUpperCase());
}

export function PlatformAdminWorkspace() {
  const [owners, setOwners] = useState<Owner[]>([]);
  const [dashboard, setDashboard] = useState<DashboardData|null>(null);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [creating, setCreating] = useState(false);
  const [siteTypes, setSiteTypes] = useState<SiteType[]>([]);
  const [search,setSearch]=useState('');
  const [createdWorkspace,setCreatedWorkspace]=useState<CreatedWorkspace|null>(null);

  const load = useCallback(async () => {
    try {
      const [ownersResponse,dashboardResponse]=await Promise.all([
        authFetch('/api/v1/platform/owners'),
        authFetch('/api/v1/platform/tenant-dashboard')
      ]);
      const ownersBody=await ownersResponse.json();
      const dashboardBody=await dashboardResponse.json();
      if(!ownersResponse.ok)throw new Error(ownersBody.error?.message||'Owner request failed');
      if(!dashboardResponse.ok)throw new Error(dashboardBody.error?.message||'Dashboard request failed');
      setOwners(ownersBody.data||[]);
      setDashboard(dashboardBody.data);
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Request failed');
    }
  }, []);

  useEffect(() => {
    void load();
    authFetch('/api/v1/app-marketplace').then(response=>response.json()).then(body=>setSiteTypes((body.data||[]).filter((item:SiteType)=>item.itemType==='service_pack'))).catch(()=>setSiteTypes([]));
  }, [load]);

  const filteredTenants=useMemo(()=>{
    const query=search.trim().toLowerCase();
    if(!query)return dashboard?.tenants||[];
    return (dashboard?.tenants||[]).filter(row=>
      row.tenantName.toLowerCase().includes(query)||
      row.tenantId.toLowerCase().includes(query)||
      row.subscriptionStatus.toLowerCase().includes(query)||
      row.subscriptionPlan.toLowerCase().includes(query)
    );
  },[dashboard,search]);

  async function issue(event: FormEvent<HTMLFormElement>, owner: Owner) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if(owner.rateCard==='v2'&&owner.entitlementId&&!window.confirm('Replace the current workspace key? Paid access will pause until the owner redeems the new key.'))return;
    setToken('');
    const response = await authFetch(`/api/v1/platform/owners/${owner.id}/token`, {
      method: 'POST',
      body: JSON.stringify({tenantId: owner.tenantId, days: Number(form.get('days')),plan:form.get('plan'),extra:Number(form.get('extra'))})
    });
    const body = await response.json();
    if (!response.ok) { setError(body.error?.message || 'Issue failed'); return; }
    setToken(body.data.token);
    await load();
  }

  async function change(owner: Owner, status?: string, days?: number) {
    if (!owner.entitlementId) return;
    const body: Record<string, string> = {};
    if (status) body.status = status;
    if (days) body.expiresAt = new Date(Date.now() + days * 86_400_000).toISOString();
    const response = await authFetch(`/api/v1/platform/entitlements/${owner.entitlementId}`, {
      method: 'PATCH', body: JSON.stringify(body)
    });
    if (!response.ok) { setError('Update failed'); return; }
    await load();
  }

  async function resetOwnerPassword(owner: Owner) {
    const newPassword = prompt(`Enter new password for ${owner.email} (min 12 chars, uppercase, lowercase, number, symbol):`);
    if (!newPassword) return;
    setError('');
    const response = await authFetch(`/api/v1/platform/owners/${owner.id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ tenantId: owner.tenantId, password: newPassword })
    });
    const body = await response.json();
    if (!response.ok) { setError(body.error?.message || 'Password reset failed'); return; }
    setError('');
    alert(`Password reset successful for ${owner.email}`);
  }

  async function createOwner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true); setError(''); setCreatedWorkspace(null);
    const form = new FormData(event.currentTarget);
    const response = await authFetch('/api/v1/platform/owners', {
      method: 'POST',
      body: JSON.stringify({workspaceName: form.get('workspaceName'), tenantId: form.get('tenantId'), name: form.get('ownerName'), email: form.get('email'), password: form.get('password'), modules: form.getAll('modules'), siteTypeItemId: form.get('siteTypeItemId')})
    });
    const body = await response.json();
    setCreating(false);
    if (!response.ok) { setError(body.error?.message || 'Unable to create owner'); return; }
    setCreatedWorkspace({tenantId:body.data.tenantId,name:body.data.workspace?.name||String(form.get('workspaceName')||'')});
    event.currentTarget.reset();
    await load();
  }

  async function saveSiteType(owner:Owner,itemId:string){
    const response=await authFetch(`/api/v1/platform/tenants/${owner.tenantId}/site-type`,{method:'PUT',body:JSON.stringify({itemId})});
    if(!response.ok){const body=await response.json();setError(body.error?.message||'Unable to update site type');return;}
    await load();
  }

  const summary=dashboard?.summary;

  return (
    <div className="platform-admin-grid">
      <SiteAdminManagement />
      <section className="tenant-command-center">
        <div className="panel-heading">
          <div><h2>Tenant Management Center</h2><p>Platform-wide tenant, user, ownership, subscription, and storage posture.</p></div>
          <button className="button button-small" onClick={()=>void load()}>Refresh</button>
        </div>
        {error&&<p className="form-error">{error}</p>}
        <div className="tenant-summary-cards">
          <article><small>Total tenants</small><strong>{summary?.totalTenants??'—'}</strong><span>Registered workspaces</span></article>
          <article><small>Active users</small><strong>{summary?.activeUsers??'—'}</strong><span>Enabled tenant accounts</span></article>
          <article><small>Owners</small><strong>{summary?.owners??'—'}</strong><span>Tenant owner assignments</span></article>
          <article><small>Subscription status</small><strong>{summary?`${summary.healthySubscriptions}/${summary.totalTenants}`:'—'}</strong><span>Active or trial subscriptions</span></article>
          <article><small>Storage usage</small><strong>{summary?formatBytes(summary.storageBytes):'—'}</strong><span>{summary?.meteredTenants??0} tenant(s) metered</span></article>
        </div>
        <div className="tenant-dashboard-toolbar">
          <label>Search tenants<input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Name, tenant ID, plan, or status" /></label>
          <small>{dashboard?.generatedAt?`Updated ${new Date(dashboard.generatedAt).toLocaleString()}`:''}</small>
        </div>
        <div className="tenant-dashboard-table-wrap">
          <table className="tenant-dashboard-table">
            <thead><tr><th>Tenant</th><th>Tenant ID</th><th>Users</th><th>Owners</th><th>Subscription</th><th>Storage</th><th>Tenant status</th></tr></thead>
            <tbody>
              {filteredTenants.map(row=><tr key={row.tenantId}>
                <td><strong>{row.tenantName}</strong></td>
                <td><code>{row.tenantId}</code></td>
                <td><strong>{row.activeUsers}</strong><small>{row.totalUsers} total</small></td>
                <td>{row.ownerCount}</td>
                <td><span className={`status-pill status-${row.subscriptionStatus}`}>{title(row.subscriptionStatus)}</span><small>{row.subscriptionPlan}</small></td>
                <td>{row.storageMetered?formatBytes(row.storageBytes):<span className="not-metered">Not metered</span>}</td>
                <td><span className={`status-pill status-${row.tenantStatus}`}>{title(row.tenantStatus)}</span></td>
              </tr>)}
              {!filteredTenants.length&&<tr><td colSpan={7} className="tenant-empty">No tenants match this search.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel platform-owner-create">
        <div className="panel-heading"><div><h2>Create business owner</h2><p>Create the tenant login, then assign modules and timed access.</p></div></div>
        {createdWorkspace&&<div className="token-reveal"><strong>Workspace created</strong><code>{createdWorkspace.tenantId}</code><button type="button" onClick={()=>navigator.clipboard.writeText(createdWorkspace.tenantId)}>Copy tenant ID</button><small>{createdWorkspace.name} is registered and available in the workspace selector.</small></div>}
        <form onSubmit={createOwner}>
          <div className="form-columns"><label>Business name<input name="workspaceName" required /></label><label>Tenant ID (optional)<input name="tenantId" placeholder="Generated from business name" pattern="[A-Za-z0-9_-]+" /><small>Enter a unique ID or leave blank to generate one.</small></label></div>
          <label>Owner name<input name="ownerName" required /></label>
          <label>Owner email<input name="email" type="email" required /></label>
          <label>Temporary password<PasswordInput name="password" minLength={12} required /><small>Use uppercase, lowercase, number, and symbol.</small></label>
          <label>Service-company site type<select name="siteTypeItemId" required defaultValue=""><option value="" disabled>Select a marketplace service pack</option>{siteTypes.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
          <fieldset className="platform-module-picker"><legend>Enabled business modules</legend><p>Only platform administrators can change this tenant-wide entitlement.</p><div>{availableModules.map(moduleName=><label key={moduleName}><input type="checkbox" name="modules" value={moduleName} defaultChecked={['operations','crm','assets','billing','knowledge','communications','administration'].includes(moduleName)} />{moduleName}</label>)}</div></fieldset>
          <button className="button button-small" disabled={creating}>{creating ? 'Creating owner…' : 'Create owner'}</button>
        </form>
      </section>

      <section className="panel">
        <SupportQueue/>
        <div className="panel-heading"><div><h2>Owner access</h2><p>Issue one-time activation tokens and control application access.</p></div></div>
        {token&&<div className="token-reveal"><code>{token}</code><button onClick={()=>navigator.clipboard.writeText(token)}>Copy token</button><small>Shown once. Send it securely.</small></div>}
        <div className="organization-list">
          {owners.map(owner=><article key={owner.id}>
            <span><strong>{owner.name||owner.email}</strong><small>{owner.email} · {owner.tenantId} · {owner.status||'Unmanaged'}{owner.expiresAt?` · expires ${new Date(owner.expiresAt).toLocaleDateString()}`:''}</small></span>
            <form onSubmit={event=>issue(event,owner)}>
              {owner.rateCard==='v2'&&<>
                <label>Approved plan<select required name="plan" defaultValue={owner.plan||''}><option value="">Choose plan</option><option value="starter">Starter</option><option value="professional">Professional</option><option value="enterprise">Enterprise</option></select></label>
                <label>Approved extra users (0 for Enterprise)<input name="extra" type="number" min="0" max="10000" defaultValue={owner.extra||0}/></label>
                <small>Issuing a key replaces the current workspace key. Access starts after the owner redeems it.</small></>}
              <input aria-label="Days of access" name="days" type="number" min="1" max="3650" defaultValue="30" /><button className="button button-small">Issue token</button></form>
            {owner.entitlementId&&<span><button onClick={()=>change(owner,'suspended')}>Suspend</button><button onClick={()=>change(owner,'revoked')}>Revoke</button><button onClick={()=>change(owner,'active',30)}>Extend 30 days</button></span>}
            <button className="button button-small" onClick={()=>resetOwnerPassword(owner)}>Reset password</button>
            <details><summary>Edit owner info</summary><form onSubmit={async (event)=>{event.preventDefault();const form=new FormData(event.currentTarget);const response=await authFetch(`/api/v1/platform/owners/${owner.id}/profile`,{method:'PATCH',body:JSON.stringify({name:form.get('ownerName'),email:form.get('ownerEmail'),tenantId:owner.tenantId})});if(response.ok){setError('');await load();}else{const body=await response.json().catch(()=>({}));setError(body.error?.message||'Update failed');}}}><div className="form-columns"><label>Name<input name="ownerName" defaultValue={owner.name||''} required /></label><label>Email<input name="ownerEmail" type="email" defaultValue={owner.email||''} required /></label></div><button className="button button-small" type="submit">Save changes</button></form></details>
            <details><summary>Enabled modules</summary><ModuleChecklist tenantId={owner.tenantId} /></details>
            <label className="owner-site-type">Service-company site type<select value={owner.siteTypeItemId||''} onChange={event=>void saveSiteType(owner,event.target.value)}><option value="" disabled>Select site type</option>{siteTypes.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
          </article>)}
        </div>
      </section>
    </div>
  );
}
