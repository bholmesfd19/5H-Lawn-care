import {useCallback,useEffect,useMemo,useState} from 'react'
import {ArrowRight,CalendarDays,Check,Clock3,ExternalLink,MapPin,Navigation,RefreshCw,Route,ClipboardList,AlertCircle} from 'lucide-react'

type Customer={id:string;first_name:string;last_name:string}
type Property={id:string;customer_id:string;address:string;city:string|null;state:string|null;zip_code?:string|null;latitude?:number|null;longitude?:number|null;notes?:string|null}
type Job={id:string;property_id:string;service_plan_id:string|null;scheduled_date:string;completed_date:string|null;status:'scheduled'|'completed'|'skipped'|'cancelled';price:number;service_notes:string|null}
type Plan={id:string;property_id:string;frequency:string;interval_days:number|null;active:boolean;next_service_date:string|null}
type Props={db:any;userId:string;properties:Property[];customers:Customer[];onNavigate:(page:'Schedule'|'Routes'|'Job Records'|'Invoices')=>void}
const localDate=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const today=()=>localDate(new Date())
const addDays=(date:string,n:number)=>{const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+n);return localDate(d)}
const nextDate=(date:string,frequency:string,custom:number|null)=>{if(frequency==='monthly'){const d=new Date(date+'T12:00:00'),day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+1);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return localDate(d)}return addDays(date,frequency==='weekly'?7:frequency==='biweekly'?14:frequency==='every_3_weeks'?21:(custom||7))}
const pretty=(s:string)=>new Date(s+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})
const money=(n:number)=>'$'+Number(n||0).toFixed(2)

export default function DailyOperations({db,userId,properties,customers,onNavigate}:Props){
 const [jobs,setJobs]=useState<Job[]>([]),[plans,setPlans]=useState<Plan[]>([]),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('')
 const date=today()
 const load=useCallback(async()=>{setBusy(true);setError('');const [j,p]=await Promise.all([db.from('jobs').select('*').order('scheduled_date',{ascending:true}),db.from('service_plans').select('*')]);if(j.error)setError(j.error.message);else setJobs((j.data||[]) as Job[]);if(p.error)setError(p.error.message);else setPlans((p.data||[]) as Plan[]);setBusy(false)},[db])
 useEffect(()=>{void load()},[load])
 const customerName=(propertyId:string)=>{const p=properties.find(x=>x.id===propertyId),c=customers.find(x=>x.id===p?.customer_id);return c?c.first_name+' '+c.last_name:'Customer'}
 const propertyFor=(id:string)=>properties.find(p=>p.id===id)
 const fullAddress=(id:string)=>{const p=propertyFor(id);return p?[p.address,p.city,p.state,p.zip_code].filter(Boolean).join(', '):'Property'}
 const todayJobs=useMemo(()=>jobs.filter(j=>j.status==='scheduled'&&j.scheduled_date===date),[jobs,date])
 const overdueJobs=useMemo(()=>jobs.filter(j=>j.status==='scheduled'&&j.scheduled_date<date).sort((a,b)=>a.scheduled_date.localeCompare(b.scheduled_date)),[jobs,date])
 const completedToday=useMemo(()=>jobs.filter(j=>j.status==='completed'&&j.completed_date===date),[jobs,date])
 const upcoming=useMemo(()=>jobs.filter(j=>j.status==='scheduled'&&j.scheduled_date>date).sort((a,b)=>a.scheduled_date.localeCompare(b.scheduled_date)).slice(0,3),[jobs,date])
 const plannedValue=todayJobs.reduce((s,j)=>s+Number(j.price||0),0)
 async function complete(job:Job){
  if(job.status!=='scheduled'||saving)return
  setSaving(true);setError('');setMessage('')
  const stamp=new Date().toISOString()
  const update=await db.from('jobs').update({status:'completed',completed_date:date,updated_at:stamp}).eq('id',job.id).eq('status','scheduled')
  if(update.error){setError(update.error.message);setSaving(false);return}
  const existing=await db.from('invoices').select('id').eq('job_id',job.id).maybeSingle()
  if(existing.error){setError('Job completed, but invoice status could not be checked: '+existing.error.message);setSaving(false);await load();return}
  if(!existing.data){
   const latest=await db.from('invoices').select('invoice_number').order('invoice_number',{ascending:false}).limit(1).maybeSingle()
   if(latest.error){setError('Job completed, but invoice number could not be prepared: '+latest.error.message);setSaving(false);await load();return}
   const invoiceNumber=Number(latest.data?.invoice_number||0)+1
   const invoice=await db.from('invoices').insert({owner_id:userId,job_id:job.id,invoice_number:invoiceNumber,amount:Number(job.price),status:'unpaid',invoice_date:date,due_date:date})
   if(invoice.error){setError('Job completed, but the invoice could not be created: '+invoice.error.message+' You can retry from Invoices.');setSaving(false);await load();return}
  }
  if(job.service_plan_id){
   const plan=plans.find(p=>p.id===job.service_plan_id)
   if(plan?.active){
    const following=nextDate(date,plan.frequency,plan.interval_days)
    const existingNext=await db.from('jobs').select('id').eq('service_plan_id',plan.id).eq('scheduled_date',following).maybeSingle()
    if(existingNext.error){setError('Job completed and invoiced, but the next visit could not be checked: '+existingNext.error.message);setSaving(false);await load();return}
    if(!existingNext.data){const nextJob=await db.from('jobs').insert({owner_id:userId,property_id:job.property_id,service_plan_id:plan.id,scheduled_date:following,completed_date:null,status:'scheduled',price:job.price,service_notes:job.service_notes,extra_services:[],created_at:stamp,updated_at:stamp});if(nextJob.error){setError('Job completed and invoiced, but the next recurring visit could not be created: '+nextJob.error.message);setSaving(false);await load();return}}
    const planUpdate=await db.from('service_plans').update({next_service_date:following,updated_at:stamp}).eq('id',plan.id)
    if(planUpdate.error)setError('Job completed and invoiced, but the service plan date could not be updated: '+planUpdate.error.message)
   }
  }
  if(!error)setMessage('Job completed and invoice is ready.');setSaving(false);await load()
 }
 function JobCard({job,late=false}:{job:Job;late?:boolean}){const address=fullAddress(job.property_id),p=propertyFor(job.property_id);return <article className="today-job-card"><div className="today-job-marker"><MapPin size={17}/></div><div className="today-job-main"><div className="today-job-title"><strong>{p?.address||'Property'}</strong>{late&&<span className="today-late-pill">Overdue</span>}</div><span>{customerName(job.property_id)} · {late?pretty(job.scheduled_date):'Today'}</span><small>{money(job.price)}{job.service_notes?' · '+job.service_notes:''}</small><div className="today-job-links"><a href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(address)} target="_blank" rel="noreferrer"><Navigation size={12}/> Directions</a><button onClick={()=>onNavigate('Job Records')}><ClipboardList size={12}/> Job notes & photos</button></div></div><button className="primary-button today-complete" disabled={saving} onClick={()=>void complete(job)}><Check size={14}/>{saving?'Saving…':'Complete'}</button></article>}
 return <section className="daily-operations">
  <div className="section-heading"><div><p className="eyebrow">YOUR WORKDAY</p><h1>Today</h1><p className="subheading">{new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'})} · Your daily operations at a glance.</p></div><button className="secondary-button" onClick={()=>void load()} disabled={busy}><RefreshCw size={14}/> Refresh</button></div>
  {error&&<div className="app-alert error-alert"><AlertCircle size={15}/>{error}<button onClick={()=>setError('')}>×</button></div>}
  {message&&<div className="app-alert success-alert"><Check size={15}/>{message}<button onClick={()=>setMessage('')}>×</button></div>}
  <div className="today-summary-grid">
   <div className="today-summary-card"><span>Today's jobs</span><strong>{busy?'…':todayJobs.length}</strong><small>{money(plannedValue)} scheduled value</small></div>
   <div className="today-summary-card"><span>Completed today</span><strong>{busy?'…':completedToday.length}</strong><small>{money(completedToday.reduce((s,j)=>s+Number(j.price||0),0))} completed work</small></div>
   <div className={'today-summary-card '+(overdueJobs.length?'today-summary-warning':'')}><span>Past-due jobs</span><strong>{busy?'…':overdueJobs.length}</strong><small>{overdueJobs.length?'Need to be completed or rescheduled':'You're all caught up'}</small></div>
  </div>
  <div className="today-action-row">
   <button className="action-card" onClick={()=>onNavigate('Routes')}><span className="action-icon green-bg"><Route size={17}/></span><span><strong>Open today's route</strong><small>Review stop order and map</small></span><ArrowRight size={15}/></button>
   <button className="action-card" onClick={()=>onNavigate('Schedule')}><span className="action-icon blue-bg"><CalendarDays size={17}/></span><span><strong>Manage schedule</strong><small>Add or reschedule visits</small></span><ArrowRight size={15}/></button>
   <button className="action-card" onClick={()=>onNavigate('Invoices')}><span className="action-icon amber-bg"><Check size={17}/></span><span><strong>Review invoices</strong><small>Check completed job billing</small></span><ArrowRight size={15}/></button>
  </div>
  <div className="today-columns">
   <section className="panel today-work-panel"><div className="panel-heading"><div><p className="eyebrow">WORK QUEUE</p><h2>Today's work</h2></div><span className="today-count">{todayJobs.length} jobs</span></div>
    {busy?<p className="today-empty">Loading today's jobs…</p>:todayJobs.length?<div className="today-job-list">{todayJobs.map(j=><JobCard key={j.id} job={j}/>)}</div>:<div className="today-empty"><CalendarDays size={25}/><strong>No jobs scheduled for today</strong><span>You're clear for now. Check upcoming work or add a new service.</span><button className="text-button" onClick={()=>onNavigate('Schedule')}>Open schedule <ArrowRight size={13}/></button></div>}
   </section>
   <div className="today-side-stack">
    {overdueJobs.length>0&&<section className="panel today-overdue-panel"><div className="panel-heading"><div><p className="eyebrow">NEEDS ATTENTION</p><h2>Past-due jobs</h2></div><span className="today-count warning-count">{overdueJobs.length}</span></div><div className="today-job-list">{overdueJobs.map(j=><JobCard key={j.id} job={j} late/>)}</div></section>}
    <section className="panel"><div className="panel-heading"><div><p className="eyebrow">UP NEXT</p><h2>Upcoming jobs</h2></div><button className="text-button" onClick={()=>onNavigate('Schedule')}>Schedule <ArrowRight size={13}/></button></div>{busy?<p className="today-empty">Loading…</p>:upcoming.length?upcoming.map(j=><div className="today-upcoming-row" key={j.id}><div className="today-upcoming-date"><strong>{new Date(j.scheduled_date+'T12:00:00').getDate()}</strong><small>{new Date(j.scheduled_date+'T12:00:00').toLocaleDateString(undefined,{month:'short'})}</small></div><div><strong>{propertyFor(j.property_id)?.address||'Property'}</strong><span>{customerName(j.property_id)} · {pretty(j.scheduled_date)}</span></div><b>{money(j.price)}</b></div>):<p className="today-empty">No upcoming jobs scheduled.</p>}</section>
    <section className="panel today-completed-panel"><div className="panel-heading"><div><p className="eyebrow">DONE FOR TODAY</p><h2>Completed jobs</h2></div><span className="today-count">{completedToday.length}</span></div>{completedToday.length?completedToday.map(j=><div className="today-completed-row" key={j.id}><Check size={15}/><div><strong>{propertyFor(j.property_id)?.address||'Property'}</strong><span>{customerName(j.property_id)}</span></div><b>{money(j.price)}</b></div>):<p className="today-empty">Completed jobs will show here.</p>}<button className="text-button" onClick={()=>onNavigate('Job Records')}>View job records <ArrowRight size={13}/></button></section>
   </div>
  </div>
 </section>
}
