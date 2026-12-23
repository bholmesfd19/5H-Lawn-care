import {useMemo,useState} from 'react'
import {ArrowLeft,ArrowRight,ChartNoAxesColumnIncreasing,DollarSign,FileText,Scissors,Users,Wallet,TrendingDown,TrendingUp} from 'lucide-react'

type Customer={id:string;first_name:string;last_name:string}
type Property={id:string;customer_id:string;address:string}
type Job={id:string;property_id:string;completed_date:string|null;status:string;price:number}
type Invoice={id:string;job_id:string;amount:number;status:string}
type Payment={id:string;invoice_id:string;amount:number;payment_date:string}
type Expense={id:string;expense_date:string;category:string;description:string;amount:number}
type Props={customers:Customer[];properties:Property[];jobs:Job[];invoices:Invoice[];payments:Payment[];expenses:Expense[]}

const money=(n:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(n)
const monthValue=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
const monthLabel=(value:string)=>{const [y,m]=value.split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString(undefined,{month:'long',year:'numeric'})}

export default function Reports({customers,properties,jobs,invoices,payments,expenses}:Props){
 const [month,setMonth]=useState(monthValue(new Date()))
 const data=useMemo(()=>{
  const monthPayments=payments.filter(p=>(p.payment_date||'').startsWith(month))
  const revenue=monthPayments.reduce((s,p)=>s+Number(p.amount||0),0)
  const monthExpenses=expenses.filter(e=>(e.expense_date||'').startsWith(month))
  const expenseTotal=monthExpenses.reduce((s,e)=>s+Number(e.amount||0),0)
  const net=revenue-expenseTotal
  const completed=jobs.filter(j=>j.status==='completed'&&(j.completed_date||'').startsWith(month))
  const invoiced=invoices.filter(i=>{const job=jobs.find(j=>j.id===i.job_id);return job?.status==='completed'&&(job.completed_date||'').startsWith(month)}).reduce((s,i)=>s+Number(i.amount||0),0)
  const paid=(invoiceId:string)=>payments.filter(p=>p.invoice_id===invoiceId).reduce((s,p)=>s+Number(p.amount||0),0)
  const outstanding=invoices.filter(i=>i.status!=='void').reduce((s,i)=>s+Math.max(0,Number(i.amount||0)-paid(i.id)),0)
  const customerTotals=new Map<string,{name:string;revenue:number;cuts:number}>()
  for(const p of monthPayments){
   const invoice=invoices.find(i=>i.id===p.invoice_id)
   const job=jobs.find(j=>j.id===invoice?.job_id)
   const property=properties.find(x=>x.id===job?.property_id)
   if(!property)continue
   const customer=customers.find(x=>x.id===property.customer_id)
   if(!customer)continue
   const existing=customerTotals.get(customer.id)||{name:`${customer.first_name} ${customer.last_name}`,revenue:0,cuts:0}
   existing.revenue+=Number(p.amount||0)
   customerTotals.set(customer.id,existing)
  }
  for(const j of completed){
   const property=properties.find(x=>x.id===j.property_id)
   if(!property)continue
   const customer=customers.find(x=>x.id===property.customer_id)
   if(!customer)continue
   const existing=customerTotals.get(customer.id)||{name:`${customer.first_name} ${customer.last_name}`,revenue:0,cuts:0}
   existing.cuts+=1
   customerTotals.set(customer.id,existing)
  }
  return {revenue,expenseTotal,net,expenseCount:monthExpenses.length,completed:completed.length,invoiced,outstanding,average:completed.length?invoiced/completed.length:0,customers:[...customerTotals.values()].sort((a,b)=>b.revenue-a.revenue)}
 },[customers,properties,jobs,invoices,payments,expenses,month])
 const moveMonth=(amount:number)=>{const [y,m]=month.split('-').map(Number);setMonth(monthValue(new Date(y,m-1+amount,1)))}
 return <section className="reports-workspace">
  <div className="section-heading"><div><p className="eyebrow">5H LAWN CARE</p><h1>Reports</h1><p className="subheading">Track collected revenue, business expenses, and estimated operating profit.</p></div><div className="report-month-control"><button className="secondary-button" aria-label="Previous month" onClick={()=>moveMonth(-1)}><ArrowLeft size={14}/></button><strong>{monthLabel(month)}</strong><button className="secondary-button" aria-label="Next month" onClick={()=>moveMonth(1)}><ArrowRight size={14}/></button><button className="text-button" onClick={()=>setMonth(monthValue(new Date()))}>This month</button></div></div>
  <div className="report-metric-grid">
   <ReportMetric title="Revenue collected" value={money(data.revenue)} note="Payments received this month" icon={<DollarSign size={17}/>}/>
   <ReportMetric title="Completed cuts" value={String(data.completed)} note="Jobs completed this month" icon={<Scissors size={17}/>}/>
   <ReportMetric title="Invoiced for completed work" value={money(data.invoiced)} note="Invoices tied to jobs completed this month" icon={<FileText size={17}/>}/>
   <ReportMetric title="Expenses" value={money(data.expenseTotal)} note={data.expenseCount+" expense(s) this month"} icon={<TrendingDown size={17}/>}/>
   <ReportMetric title="Estimated net" value={money(data.net)} note="Revenue collected minus recorded expenses" icon={<TrendingUp size={17}/>}/>
   <ReportMetric title="Outstanding balance" value={money(data.outstanding)} note="All unpaid and partial invoices" icon={<Wallet size={17}/>}/>
  </div>
  <div className="report-panels">
   <section className="panel report-customer-panel"><div className="panel-heading"><div><p className="eyebrow">CUSTOMER BREAKDOWN</p><h2>Revenue by customer</h2></div><Users size={18}/></div>
    {data.customers.length?<div className="report-customer-list">{data.customers.map((c,i)=><div className="report-customer-row" key={c.name}><span className="report-rank">{i+1}</span><div className="report-customer-name"><strong>{c.name}</strong><small>{c.cuts} {c.cuts===1?'completed cut':'completed cuts'}</small></div><strong className="report-customer-revenue">{money(c.revenue)}</strong></div>)}</div>:<div className="report-empty"><ChartNoAxesColumnIncreasing size={24}/><strong>No customer revenue yet</strong><span>Payments recorded during this month will appear here.</span></div>}
   </section>
   <section className="panel report-summary-panel"><div className="panel-heading"><div><p className="eyebrow">BUSINESS SNAPSHOT</p><h2>At a glance</h2></div></div>
    <div className="report-summary-row"><span>Average invoice per completed cut</span><strong>{money(data.average)}</strong></div>
    <div className="report-summary-row"><span>Payments recorded</span><strong>{payments.filter(p=>(p.payment_date||'').startsWith(month)).length}</strong></div>
    <div className="report-summary-row"><span>Expenses recorded</span><strong>{data.expenseCount}</strong></div>
    <div className="report-summary-row"><span>Estimated net</span><strong>{money(data.net)}</strong></div>
    <div className="report-summary-row"><span>Total customers</span><strong>{customers.length}</strong></div>
    <div className="report-summary-row"><span>Properties on file</span><strong>{properties.length}</strong></div>
    <p className="report-footnote">Revenue reflects payments received during the selected month. Expenses reflect entries dated in that month. Estimated net excludes unrecorded costs and other adjustments. Outstanding balance reflects all open invoices as of today.</p>
   </section>
  </div>
 </section>
}
function ReportMetric({title,value,note,icon}:{title:string;value:string;note:string;icon:React.ReactNode}){return <article className="metric-card report-metric-card"><div className="metric-top"><span>{title}</span><span className="metric-icon green">{icon}</span></div><div className="metric-value">{value}</div><p>{note}</p></article>}
