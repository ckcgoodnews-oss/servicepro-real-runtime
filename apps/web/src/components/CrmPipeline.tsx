'use client';

import { useState, useEffect } from 'react';
import EstimateDetails from './EstimateDetails';
import { authFetch } from '@/auth/session';

type LeadStage = 'new' | 'contacted' | 'qualified' | 'proposal' | 'won' | 'lost';
type LeadSource = 'website' | 'referral' | 'phone' | 'storefront' | 'marketing' | 'walk_in';

type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string;
  source: LeadSource;
  stage: LeadStage;
  value: number;
  service: string;
  estimate?: boolean;
  notes: string;
  createdAt: string;
  lastContact: string;
};

const stages: { key: LeadStage; label: string; color: string }[] = [
  { key: 'new', label: 'New Leads', color: '#9e9e9e' },
  { key: 'contacted', label: 'Contacted', color: '#4285f4' },
  { key: 'qualified', label: 'Qualified', color: '#f9ab00' },
  { key: 'proposal', label: 'Proposal Sent', color: '#e67c00' },
  { key: 'won', label: 'Won', color: '#34a853' },
  { key: 'lost', label: 'Lost', color: '#ea4335' },
];

const sourceIcons: Record<LeadSource, string> = {
  website: '🌐', referral: '🤝', phone: '📞', storefront: '🏪', marketing: '📧', walk_in: '🚶'
};

export function CrmPipeline() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [error,setError]=useState('');
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'pipeline' | 'list'>('pipeline');
  const [draggedLead, setDraggedLead] = useState<string | null>(null);

  useEffect(() => {
    authFetch('/api/v1/crm/leads').then(r => r.ok ? r.json() : null)
      .then(body => {
        if (body?.data?.length) setLeads(body.data.map((l: any) => ({
          id: l.id,
          name: l.name || `${l.firstName || ''} ${l.lastName || ''}`.trim() || 'Unknown',
          company: l.company || l.companyName || '',
          email: l.email || '',
          phone: l.phone || '',
          stage: l.stage || 'new',
          source: l.source || 'website',
          value: l.value || l.estimatedValue || 0,
          service: l.service || '',
          estimate: l.tags?.includes('construction-estimate'),
          notes: l.notes || '',
          createdAt: l.createdAt || new Date().toISOString(),
          lastContact: l.lastContact || l.updatedAt || ''
        })));
        if (!body?.data) setError('Unable to load CRM leads.');
      }).catch(() => setError('Unable to load CRM leads.')).finally(() => setLoading(false));
  }, []);

  const activeStages = stages.filter(s => s.key !== 'won' && s.key !== 'lost');
  const totalValue = leads.filter(l => l.stage !== 'lost').reduce((s, l) => s + l.value, 0);
  const wonValue = leads.filter(l => l.stage === 'won').reduce((s, l) => s + l.value, 0);

  async function moveLead(leadId: string, newStage: LeadStage) {
    setError('');
    try {
      const response=await authFetch('/api/v1/crm/leads/'+leadId,{method:'PATCH',body:JSON.stringify({stage:newStage})});
      if(!response.ok)throw Error();
    }catch{setDraggedLead(null);setError('Could not update this lead.');return;}
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, stage: newStage } : l));
    setDraggedLead(null);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {error&&<p role="alert">{error}</p>}
      {!loading&&!error&&!leads.length&&<p>No leads yet.</p>}
      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.75rem' }}>
        <KpiCard label="Total Pipeline" value={`$${totalValue.toLocaleString()}`} />
        <KpiCard label="Won (This Month)" value={`$${wonValue.toLocaleString()}`} color="#34a853" />
        <KpiCard label="Active Leads" value={String(leads.filter(l => !['won', 'lost'].includes(l.stage)).length)} />
        <KpiCard label="Conversion Rate" value={leads.length ? `${Math.round((leads.filter(l => l.stage === 'won').length / leads.length) * 100)}%` : '0%'} color="#1a73e8" />
      </div>

      {/* View Toggle + Add Lead */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => setView('pipeline')} style={{ padding: '0.4rem 1rem', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: view === 'pipeline' ? 600 : 400, background: view === 'pipeline' ? '#e8f0fe' : 'transparent', color: view === 'pipeline' ? '#1a73e8' : '#5f6368' }}>◻ Pipeline</button>
          <button onClick={() => setView('list')} style={{ padding: '0.4rem 1rem', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: view === 'list' ? 600 : 400, background: view === 'list' ? '#e8f0fe' : 'transparent', color: view === 'list' ? '#1a73e8' : '#5f6368' }}>☰ List</button>
        </div>
        <button style={{ padding: '0.5rem 1rem', background: '#1a73e8', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem' }}>+ Add Lead</button>
      </div>

      {view === 'pipeline' && (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${activeStages.length}, 1fr)`, gap: '0.75rem', minHeight: '400px' }}>
          {activeStages.map(stage => {
            const stageLeads = leads.filter(l => l.stage === stage.key);
            const stageValue = stageLeads.reduce((s, l) => s + l.value, 0);
            return (
              <div key={stage.key} style={{ background: '#f8f9fa', borderRadius: '8px', padding: '0.75rem', borderTop: `3px solid ${stage.color}` }}
                onDragOver={e => e.preventDefault()} onDrop={() => draggedLead && moveLead(draggedLead, stage.key)}>
                <div style={{ marginBottom: '0.5rem' }}>
                  <h4 style={{ fontSize: '0.8rem', color: '#5f6368', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{stage.label} ({stageLeads.length})</h4>
                  <p style={{ fontSize: '0.75rem', color: stage.color, fontWeight: 600 }}>${stageValue.toLocaleString()}</p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {stageLeads.map(lead => <LeadCard key={lead.id} lead={lead} onDragStart={() => setDraggedLead(lead.id)} />)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === 'list' && <LeadListView leads={leads} />}
    </div>
  );
}

function KpiCard({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #e0e0e0', borderRadius: '8px', padding: '0.75rem', textAlign: 'center' }}>
      <p style={{ fontSize: '1.25rem', fontWeight: 700, color: color || '#202124' }}>{value}</p>
      <p style={{ fontSize: '0.75rem', color: '#5f6368' }}>{label}</p>
    </div>
  );
}

function LeadCard({ lead, onDragStart }: { lead: Lead; onDragStart: () => void }) {
  return (
    <div draggable onDragStart={onDragStart} style={{ background: '#fff', border: '1px solid #e0e0e0', borderRadius: '6px', padding: '0.6rem', cursor: 'grab' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <p style={{ fontSize: '0.8rem', fontWeight: 600 }}>{lead.name}</p>
        <span style={{ fontSize: '0.7rem' }}>{sourceIcons[lead.source]}</span>
      </div>
      <p style={{ fontSize: '0.75rem', color: '#5f6368', marginTop: '0.2rem' }}>{lead.service}</p>
      {lead.estimate&&<><p>{lead.phone} {lead.email}</p><EstimateDetails type="crm/leads" id={lead.id}/></>}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.4rem', fontSize: '0.7rem' }}>
        <span style={{ color: '#34a853', fontWeight: 600 }}>${lead.value.toLocaleString()}</span>
        <span style={{ color: '#9e9e9e' }}>{lead.createdAt}</span>
      </div>
    </div>
  );
}

function LeadListView({ leads }: { leads: Lead[] }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #e0e0e0', borderRadius: '8px', overflow: 'auto' }}>
      <table style={{ width: '100%', fontSize: '0.85rem', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#f8f9fa', borderBottom: '1px solid #e0e0e0' }}>
            <th style={{ padding: '0.6rem', textAlign: 'left' }}>Name</th>
            <th style={{ padding: '0.6rem', textAlign: 'left' }}>Service</th>
            <th style={{ padding: '0.6rem', textAlign: 'left' }}>Source</th>
            <th style={{ padding: '0.6rem', textAlign: 'left' }}>Value</th>
            <th style={{ padding: '0.6rem', textAlign: 'left' }}>Stage</th>
            <th style={{ padding: '0.6rem', textAlign: 'left' }}>Last Contact</th>
          </tr>
        </thead>
        <tbody>
          {leads.map(lead => (
            <tr key={lead.id} style={{ borderBottom: '1px solid #f0f0f0' }}>
              <td style={{ padding: '0.5rem 0.6rem' }}>
                <div><strong>{lead.name}</strong></div>
                <div style={{ fontSize: '0.75rem', color: '#5f6368' }}>{lead.email}</div>
              </td>
              <td style={{ padding: '0.5rem 0.6rem' }}>{lead.service}{lead.estimate&&<EstimateDetails type="crm/leads" id={lead.id}/>}</td>
              <td style={{ padding: '0.5rem 0.6rem' }}>{sourceIcons[lead.source]} {lead.source}</td>
              <td style={{ padding: '0.5rem 0.6rem', color: '#34a853', fontWeight: 500 }}>${lead.value.toLocaleString()}</td>
              <td style={{ padding: '0.5rem 0.6rem' }}>
                <span style={{ background: (stages.find(s => s.key === lead.stage)?.color || '#9e9e9e') + '22', color: stages.find(s => s.key === lead.stage)?.color, padding: '2px 8px', borderRadius: '4px', fontSize: '0.75rem' }}>
                  {stages.find(s => s.key === lead.stage)?.label}
                </span>
              </td>
              <td style={{ padding: '0.5rem 0.6rem', color: '#5f6368' }}>{lead.lastContact || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
