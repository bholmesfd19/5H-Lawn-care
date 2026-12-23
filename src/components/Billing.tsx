import {useCallback,useEffect,useMemo,useState} from 'react'
import {Check,Plus,RefreshCw,Wallet,X,Receipt,AlertCircle,Printer,Share2} from 'lucide-react'
import {jsPDF} from 'jspdf'

type Customer={id:string;first_name:string;last_name:string;email?:string|null;phone?:string|null}
type Property={id:string;customer_id:string;address:string;city:string|null;state:string|null}
type Job={id:string;property_id:string;scheduled_date:string;completed_date:string|null;status:string;price:number}
type Invoice={id:string;job_id:string;invoice_number:number;amount:number;status:'unpaid'|'partial'|'paid'|'void';invoice_date:string;due_date:string|null;notes:string|null}
type Payment={id:string;invoice_id:string;amount:number;payment_method:'cash'|'cash_app'|'check';payment_date:string;reference_number:string|null;notes:string|null}
type Props={db:any;userId:string;properties:Property[];customers:Customer[]}
type StatementRow={date:string;description:string;charge:number;payment:number}
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const money=(n:number)=>'$'+Number(n||0).toFixed(2)
const dateLabel=(s:string)=>new Date(s+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})
export default function Billing({db,userId,properties,customers}:Props){
 const [invoices,setInvoices]=useState<Invoice[]>([]),[payments,setPayments]=useState<Payment[]>([]),[jobs,setJobs]=useState<Job[]>([]),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[selected,setSelected]=useState<Invoice|null>(null),[form,setForm]=useState({amount:'',payment_method:'cash' as Payment['payment_method'],payment_date:today(),reference_number:'',notes:''}),[statementCustomerId,setStatementCustomerId]=useState(''),[statementStart,setStatementStart]=useState(()=>today().slice(0,7)+'-01'),[statementEnd,setStatementEnd]=useState(today())
 const load=useCallback(async()=>{setBusy(true);setError('');const [i,p,j]=await Promise.all([db.from('invoices').select('*').order('invoice_date',{ascending:false}),db.from('payments').select('*').order('payment_date',{ascending:false}),db.from('jobs').select('*').eq('status','completed').order('completed_date',{ascending:false})]);if(i.error)setError(i.error.message);else setInvoices((i.data||[]) as Invoice[]);if(p.error)setError(p.error.message);else setPayments((p.data||[]) as Payment[]);if(j.error)setError(j.error.message);else setJobs((j.data||[]) as Job[]);setBusy(false)},[db])
 useEffect(()=>{void load()},[load])
 const paid=(id:string)=>payments.filter(p=>p.invoice_id===id).reduce((s,p)=>s+Number(p.amount),0)
 const outstanding=(i:Invoice)=>Math.max(0,Number(i.amount)-paid(i.id))
 const overdueInvoices=invoices.filter(i=>(i.status==='unpaid'||i.status==='partial')&&(i.due_date||i.invoice_date)<today()&&outstanding(i)>0)
 const overdueCustomers=customers.map(c=>{const customerJobs=jobs.filter(j=>properties.some(p=>p.id===j.property_id&&p.customer_id===c.id));const ids=new Set(customerJobs.map(j=>j.id));const rows=overdueInvoices.filter(i=>ids.has(i.job_id));return {customer:c,invoices:rows,balance:rows.reduce((sum,i)=>sum+outstanding(i),0)}}).filter(x=>x.invoices.length)
 const missing=jobs.filter(j=>!invoices.some(i=>i.job_id===j.id))
 const customerName=(propertyId:string)=>{const p=properties.find(x=>x.id===propertyId);const c=customers.find(x=>x.id===p?.customer_id);return c?c.first_name+' '+c.last_name:'Customer'}
 const propertyName=(propertyId:string)=>properties.find(x=>x.id===propertyId)?.address||'Property'
 const totals=useMemo(()=>({outstanding:invoices.filter(i=>i.status!=='void').reduce((s,i)=>s+outstanding(i),0),paid:payments.reduce((s,p)=>s+Number(p.amount),0)}),[invoices,payments])
 const statementData=useMemo(()=>{
  if(!statementCustomerId||!statementStart||!statementEnd||statementStart>statementEnd)return null
  const customerInvoices=invoices.filter(i=>{const job=jobs.find(j=>j.id===i.job_id);const property=properties.find(p=>p.id===job?.property_id);return property?.customer_id===statementCustomerId&&i.status!=='void'&&i.invoice_date<=statementEnd})
  const ids=new Set(customerInvoices.map(i=>i.id))
  const periodInvoices=customerInvoices.filter(i=>i.invoice_date>=statementStart&&i.invoice_date<=statementEnd)
  const periodPayments=payments.filter(p=>ids.has(p.invoice_id)&&p.payment_date>=statementStart&&p.payment_date<=statementEnd)
  const opening=customerInvoices.filter(i=>i.invoice_date<statementStart).reduce((sum,i)=>sum+Math.max(0,Number(i.amount)-payments.filter(p=>p.invoice_id===i.id&&p.payment_date<statementStart).reduce((paidSum,p)=>paidSum+Number(p.amount),0)),0)
  const charges=periodInvoices.reduce((sum,i)=>sum+Number(i.amount),0)
  const paidInPeriod=periodPayments.reduce((sum,p)=>sum+Number(p.amount),0)
  const rows:StatementRow[]=[
   ...periodInvoices.map(i=>({date:i.invoice_date,description:'Invoice #'+i.invoice_number,charge:Number(i.amount),payment:0})),
   ...periodPayments.map(p=>({date:p.payment_date,description:'Payment — '+(p.payment_method||'').replace('_',' '),charge:0,payment:Number(p.amount)}))
  ].sort((a,b)=>a.date.localeCompare(b.date)||a.description.localeCompare(b.description))
  return {opening,charges,paidInPeriod,closing:Math.max(0,opening+charges-paidInPeriod),rows,invoiceCount:periodInvoices.length,paymentCount:periodPayments.length}
 },[statementCustomerId,statementStart,statementEnd,invoices,payments,jobs,properties])
 const statementCustomer=customers.find(c=>c.id===statementCustomerId)
 function downloadStatement(){
  if(!statementData||!statementCustomer)return
  const doc=new jsPDF({unit:'mm',format:'a4'});const left=18,right=192;let y=20
  doc.setFont('helvetica','bold');doc.setFontSize(21);doc.setTextColor(41,75,52);doc.text('5H LAWN CARE',left,y)
  doc.setFontSize(17);doc.text('CUSTOMER STATEMENT',right,y,{align:'right'})
  y+=9;doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(95,110,98);doc.text('QUALITY YOU CAN SEE',left,y)
  doc.text(dateLabel(statementStart)+' – '+dateLabel(statementEnd),right,y,{align:'right'})
  y+=10;doc.setDrawColor(41,75,52);doc.line(left,y,right,y);y+=10
  doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(38,55,43);doc.text(statementCustomer.first_name+' '+statementCustomer.last_name,left,y);y+=6
  doc.setFont('helvetica','normal');doc.setFontSize(9)
  if(statementCustomer.phone){doc.text(statementCustomer.phone,left,y);y+=5}
  if(statementCustomer.email){doc.text(statementCustomer.email,left,y);y+=5}
  y+=5;doc.setFillColor(242,246,240);doc.rect(left,y,right-left,9,'F')
  doc.setFont('helvetica','bold');doc.text('DATE',left+3,y+6);doc.text('DESCRIPTION',left+31,y+6);doc.text('CHARGES',right-37,y+6,{align:'right'});doc.text('PAYMENTS',right-3,y+6,{align:'right'});y+=15
  const summaryRows=[{date:'',description:'Opening balance',charge:statementData.opening,payment:0},...statementData.rows]
  summaryRows.forEach(row=>{if(y>270){doc.addPage();y=20}doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(55,70,58);doc.text(row.date?dateLabel(row.date):'—',left+3,y);doc.text(doc.splitTextToSize(row.description,78),left+31,y);if(row.charge)doc.text(money(row.charge),right-37,y,{align:'right'});if(row.payment)doc.text(money(row.payment),right-3,y,{align:'right'});y+=7})
  y+=5;doc.setDrawColor(41,75,52);doc.line(left,y,right,y);y+=9
  doc.setFont('helvetica','bold');doc.setFontSize(13);doc.setTextColor(41,75,52);doc.text('BALANCE AT '+dateLabel(statementEnd).toUpperCase(),left,y);doc.text(money(statementData.closing),right,y,{align:'right'})
  doc.save('5H-Lawn-Care-Statement-'+statementCustomer.last_name+'-'+statementEnd+'.pdf')
  setMessage('Customer statement PDF downloaded.')
 }
 function printStatement(){
  if(!statementData||!statementCustomer)return
  const esc=(v:unknown)=>String(v??'').replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]||ch))
  const rows=[{date:'',description:'Opening balance',charge:statementData.opening,payment:0},...statementData.rows].map(r=>'<tr><td>'+esc(r.date?dateLabel(r.date):'—')+'</td><td>'+esc(r.description)+'</td><td class="num">'+(r.charge?money(r.charge):'—')+'</td><td class="num">'+(r.payment?money(r.payment):'—')+'</td></tr>').join('')
  const w=window.open('','_blank');if(!w){setError('Your browser blocked the statement window. Allow pop-ups and try again.');return}
  w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>5H Lawn Care Statement</title><style>body{font:13px Arial;color:#243329;padding:35px}.head{display:flex;justify-content:space-between;border-bottom:3px solid #294b34;padding-bottom:18px}.brand{font-size:24px;font-weight:bold;color:#294b34}h1{font-size:18px}table{width:100%;border-collapse:collapse;margin-top:25px}th,td{padding:10px;border-bottom:1px solid #e5eae4;text-align:left}.num{text-align:right}.balance{margin:25px 0 0 auto;text-align:right;font-size:20px;font-weight:bold;color:#294b34}@media print{body{padding:0}@page{margin:16mm}}</style></head><body><header class="head"><div><div class="brand">5H LAWN CARE</div><p>QUALITY YOU CAN SEE</p></div><div><h1>CUSTOMER STATEMENT</h1>'+esc(dateLabel(statementStart))+' – '+esc(dateLabel(statementEnd))+'</div></header><h2>'+esc(statementCustomer.first_name+' '+statementCustomer.last_name)+'</h2><p>'+esc(statementCustomer.email||'')+' '+esc(statementCustomer.phone||'')+'</p><table><thead><tr><th>Date</th><th>Description</th><th class="num">Charges</th><th class="num">Payments</th></tr></thead><tbody>'+rows+'</tbody></table><div class="balance">Balance: '+money(statementData.closing)+'</div><script>window.onload=()=>setTimeout(()=>window.print(),250)<\\/script></body></html>')
  w.document.close()
 }
 async function createInvoice(job:Job){setSaving(true);setError('');setMessage('Creating invoice…');try{const found=await db.from('invoices').select('id').eq('job_id',job.id).maybeSingle();if(found.error)throw new Error('Could not check for an existing invoice: '+found.error.message);if(found.data){setMessage('An invoice already exists for this job.');await load();return}const r=await db.from('invoices').insert({owner_id:userId,job_id:job.id,amount:Number(job.price),status:'unpaid',invoice_date:job.completed_date||today(),due_date:job.completed_date||today()}).select('invoice_number').single();if(r.error)throw new Error('Invoice could not be created: '+r.error.message);setMessage('Invoice #'+r.data.invoice_number+' created successfully.');await load()}catch(err){setMessage('');setError(err instanceof Error?err.message:'An unexpected error occurred while creating the invoice.')}finally{setSaving(false)}}
 function printInvoice(i:Invoice,job:Job|undefined){
  const property=properties.find(p=>p.id===job?.property_id);
  const customer=customers.find(c=>c.id===property?.customer_id);
  const invoicePayments=payments.filter(p=>p.invoice_id===i.id);
  const escapeHtml=(value:unknown)=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]||ch));
  const paidAmount=paid(i.id),balance=outstanding(i);
  const address=[property?.address,property?.city,property?.state].filter(Boolean).join(', ');
  const rows=invoicePayments.map(p=>'<tr><td>'+escapeHtml(dateLabel(p.payment_date))+'</td><td>'+escapeHtml(p.payment_method.replace('_',' '))+'</td><td>'+escapeHtml(p.reference_number||'—')+'</td><td class="money">'+money(Number(p.amount))+'</td></tr>').join('');
  const w=window.open('','_blank');
  if(!w){setError('Your browser blocked the invoice window. Allow pop-ups for this site and try again.');return}
  w.document.open();
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice #${escapeHtml(i.invoice_number)} - 5H Lawn Care</title><style>
   *{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#243329;margin:0;padding:42px}.sheet{max-width:760px;margin:auto}.top{display:flex;justify-content:space-between;border-bottom:3px solid #294b34;padding-bottom:22px}.brand{font-size:27px;font-weight:800;letter-spacing:1px;color:#294b34}.tag{font-size:11px;letter-spacing:2px;color:#68786a;margin-top:5px}.label{font-size:10px;letter-spacing:1.5px;color:#778579;font-weight:bold}.number{text-align:right}.number h1{font-size:28px;margin:7px 0;color:#294b34}.details{display:grid;grid-template-columns:1fr 1fr;gap:25px;margin:30px 0}.details p{margin:5px 0;line-height:1.5}.muted{color:#778579}.items,table{width:100%;border-collapse:collapse;margin-top:18px}.items th,td{padding:12px 10px;border-bottom:1px solid #e5eae4;text-align:left}.items th{font-size:10px;letter-spacing:1px;color:#718071;background:#f4f7f2}.money{text-align:right!important;white-space:nowrap}.totals{width:280px;margin:22px 0 0 auto}.totals div{display:flex;justify-content:space-between;padding:7px 0}.grand{font-size:18px;font-weight:bold;border-top:2px solid #294b34;margin-top:7px;padding-top:12px!important}.payments{margin-top:35px}.payments h2{font-size:16px}.thanks{margin-top:45px;padding-top:18px;border-top:1px solid #e5eae4;color:#718071;font-size:12px;text-align:center}@media print{body{padding:0}.sheet{max-width:none}@page{margin:16mm}}</style></head><body><main class="sheet">
   <header class="top"><div><div class="brand">5H LAWN CARE</div><div class="tag">QUALITY YOU CAN SEE</div></div><div class="number"><div class="label">INVOICE</div><h1>#${escapeHtml(i.invoice_number)}</h1><div class="muted">Date: ${escapeHtml(dateLabel(i.invoice_date))}</div>${i.due_date?'<div class="muted">Due: '+escapeHtml(dateLabel(i.due_date))+'</div>':''}</div></header>
   <section class="details"><div><div class="label">BILL TO</div><p><strong>${escapeHtml(customer?customer.first_name+' '+customer.last_name:'Customer')}</strong><br>${escapeHtml(address)}${customer?.email?'<br>'+escapeHtml(customer.email):''}${customer?.phone?'<br>'+escapeHtml(customer.phone):''}</p></div><div><div class="label">SERVICE DETAILS</div><p>Completed lawn service<br><span class="muted">Service date: ${escapeHtml(job?.completed_date?dateLabel(job.completed_date):dateLabel(i.invoice_date))}</span></p><p class="muted">Status: ${escapeHtml(i.status)}</p></div></section>
   <table class="items"><thead><tr><th>DESCRIPTION</th><th class="money">AMOUNT</th></tr></thead><tbody><tr><td>Lawn care service — ${escapeHtml(property?.address||'Property')}</td><td class="money">${money(Number(i.amount))}</td></tr></tbody></table>
   <section class="totals"><div><span>Invoice total</span><strong>${money(Number(i.amount))}</strong></div><div><span>Payments received</span><strong>${money(paidAmount)}</strong></div><div class="grand"><span>Balance due</span><span>${money(balance)}</span></div></section>
   ${rows?'<section class="payments"><h2>Payment history</h2><table><thead><tr><th>DATE</th><th>METHOD</th><th>REFERENCE</th><th class="money">AMOUNT</th></tr></thead><tbody>'+rows+'</tbody></table></section>':''}
   ${i.notes?'<p><strong>Notes:</strong> '+escapeHtml(i.notes)+'</p>':''}<footer class="thanks">Thank you for choosing 5H Lawn Care!</footer></main><script>window.onload=()=>setTimeout(()=>window.print(),250)<\/script></body></html>`);
  w.document.close();
 }
 async function shareInvoicePdf(i:Invoice,job:Job|undefined){
  try{
   const property=properties.find(p=>p.id===job?.property_id);
   const customer=customers.find(c=>c.id===property?.customer_id);
   const invoicePayments=payments.filter(p=>p.invoice_id===i.id);
   const paidAmount=paid(i.id),balance=outstanding(i);
   const address=[property?.address,property?.city,property?.state].filter(Boolean).join(', ');
   const doc=new jsPDF({unit:'mm',format:'a4'});
   const left=18,right=192;let y=20;
   const line=(label:string,value:string,size=10)=>{doc.setFont('helvetica','normal');doc.setFontSize(size);doc.setTextColor(90,105,93);doc.text(label,left,y);doc.setTextColor(38,55,43);doc.text(value,right,y,{align:'right'});y+=7};
   doc.setFont('helvetica','bold');doc.setFontSize(22);doc.setTextColor(41,75,52);doc.text('5H LAWN CARE',left,y);
   doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(104,120,106);doc.text('QUALITY YOU CAN SEE',left,y+6);
   doc.setFont('helvetica','bold');doc.setFontSize(18);doc.setTextColor(41,75,52);doc.text('INVOICE #'+i.invoice_number,right,y,{align:'right'});
   y+=19;doc.setDrawColor(41,75,52);doc.setLineWidth(0.8);doc.line(left,y,right,y);y+=12;
   doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(115,132,118);doc.text('BILL TO',left,y);doc.text('SERVICE DETAILS',105,y);y+=7;
   doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(38,55,43);doc.text(customer?customer.first_name+' '+customer.last_name:'Customer',left,y);
   doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text(doc.splitTextToSize(address||'Property',75),left,y+6);
   if(customer?.email)doc.text(customer.email,left,y+15);
   if(customer?.phone)doc.text(customer.phone,left,y+21);
   doc.setFontSize(10);doc.text('Completed lawn service',105,y);doc.setFontSize(9);doc.setTextColor(100,115,102);
   doc.text('Service date: '+dateLabel(job?.completed_date||i.invoice_date),105,y+7);
   doc.text('Invoice date: '+dateLabel(i.invoice_date),105,y+14);
   y+=37;doc.setFillColor(242,246,240);doc.rect(left,y,right-left,10,'F');
   doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(75,91,77);doc.text('DESCRIPTION',left+3,y+7);doc.text('AMOUNT',right-3,y+7,{align:'right'});
   y+=17;doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(38,55,43);
   doc.text(doc.splitTextToSize('Lawn care service — '+(property?.address||'Property'),115),left+3,y);doc.text(money(Number(i.amount)),right-3,y,{align:'right'});y+=17;
   doc.setDrawColor(225,232,224);doc.line(left,y,right,y);y+=10;
   line('Invoice total',money(Number(i.amount)));line('Payments received',money(paidAmount));
   doc.setFont('helvetica','bold');doc.setFontSize(13);doc.setTextColor(41,75,52);doc.text('BALANCE DUE',left,y);doc.text(money(balance),right,y,{align:'right'});y+=13;
   if(invoicePayments.length){doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(41,75,52);doc.text('PAYMENT HISTORY',left,y);y+=7;
    invoicePayments.forEach(p=>{if(y>270){doc.addPage();y=20}doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(65,80,68);doc.text(dateLabel(p.payment_date)+' · '+p.payment_method.replace('_',' ')+(p.reference_number?' · '+p.reference_number:''),left,y);doc.text(money(Number(p.amount)),right,y,{align:'right'});y+=6});
   }
   if(i.notes){y+=5;doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(65,80,68);const noteLines=doc.splitTextToSize('Notes: '+i.notes,174);if(y+noteLines.length*5>275){doc.addPage();y=20}doc.text(noteLines,left,y);y+=noteLines.length*5}
   doc.setFontSize(9);doc.setTextColor(112,128,114);doc.text('Thank you for choosing 5H Lawn Care!',105,282,{align:'center'});
   const blob=doc.output('blob');
   const file=new File([blob],'5H-Lawn-Care-Invoice-'+i.invoice_number+'.pdf',{type:'application/pdf'});
   const shareNav=navigator as Navigator & {canShare?:(data:{files:File[]})=>boolean};
   if(navigator.share&&shareNav.canShare?.({files:[file]})){
    await navigator.share({files:[file],title:'5H Lawn Care Invoice #'+i.invoice_number,text:'Invoice from 5H Lawn Care.'});
    setMessage('Invoice ready to share.');
   }else{
    doc.save('5H-Lawn-Care-Invoice-'+i.invoice_number+'.pdf');
    setMessage('Invoice PDF downloaded. You can attach it to a text or email.');
   }
  }catch(err){
   if(err instanceof Error&&err.name==='AbortError')return;
   setError('Could not prepare the invoice PDF. Please try Print / Save PDF instead.');
  }
 }
 function startPayment(i:Invoice){setSelected(i);setForm({amount:outstanding(i).toFixed(2),payment_method:'cash',payment_date:today(),reference_number:'',notes:''});setError('')}
 async function savePayment(e:React.FormEvent){e.preventDefault();if(!selected)return;const amount=Number(form.amount),remaining=outstanding(selected);if(!Number.isFinite(amount)||amount<=0||amount>remaining+0.001){setError('Enter a payment greater than $0 and no more than the remaining balance.');return}setSaving(true);setError('');const r=await db.from('payments').insert({owner_id:userId,invoice_id:selected.id,amount,payment_method:form.payment_method,payment_date:form.payment_date,reference_number:form.reference_number||null,notes:form.notes||null});if(r.error){setError(r.error.message);setSaving(false);return}const newPaid=paid(selected.id)+amount;const status=newPaid>=Number(selected.amount)-0.001?'paid':'partial';const u=await db.from('invoices').update({status,updated_at:new Date().toISOString()}).eq('id',selected.id);if(u.error)setError('Payment saved, but invoice status could not be updated: '+u.error.message);else setMessage('Payment recorded.');setSelected(null);await load();setSaving(false)}
 async function setVoid(i:Invoice){if(!window.confirm('Void invoice #'+i.invoice_number+'? This does not delete its payment history.'))return;setSaving(true);const r=await db.from('invoices').update({status:'void',updated_at:new Date().toISOString()}).eq('id',i.id);if(r.error)setError(r.error.message);else setMessage('Invoice voided.');await load();setSaving(false)}
 return <section>
  <div className="section-heading"><div><p className="eyebrow">5H LAWN CARE</p><h1>Invoices & payments</h1><p className="subheading">Track what customers owe and record cash, Cash App, and check payments.</p></div><button className="secondary-button" onClick={()=>void load()}><RefreshCw size={14}/> Refresh</button></div>
  {error&&<div className="app-alert error-alert"><AlertCircle size={15}/>{error}<button onClick={()=>setError('')}><X size={15}/></button></div>}{message&&<div className="app-alert success-alert"><Check size={15}/>{message}<button onClick={()=>setMessage('')}><X size={15}/></button></div>}
  <div className="schedule-summary"><div className="schedule-stat"><span>Outstanding balance</span><strong>{money(totals.outstanding)}</strong></div><div className="schedule-stat"><span>Payments recorded</span><strong>{money(totals.paid)}</strong></div><div className="schedule-stat"><span>Open invoices</span><strong>{invoices.filter(i=>i.status==='unpaid'||i.status==='partial').length}</strong></div></div>
  {overdueCustomers.length>0&&<section className="panel overdue-panel"><div className="panel-heading"><div><p className="eyebrow">PAYMENT FOLLOW-UP</p><h2>Past-due customers</h2><p className="subheading">{overdueInvoices.length} overdue invoice(s) need attention. Invoices are due on the service date.</p></div><span className="overdue-count">{overdueCustomers.length} customer(s)</span></div><div className="overdue-list">{overdueCustomers.map(({customer,invoices:rows,balance})=><article className="overdue-row" key={customer.id}><div><strong>{customer.first_name} {customer.last_name}</strong><span>{rows.map(i=>'#'+i.invoice_number+' · '+money(outstanding(i))+' due '+dateLabel(i.due_date||i.invoice_date)).join(' | ')}</span></div><strong className="overdue-balance">{money(balance)}</strong><div className="overdue-contact">{customer.phone&&<a className="secondary-button" href={'tel:'+customer.phone}>Call</a>}{customer.email&&<a className="secondary-button" href={'mailto:'+customer.email+'?subject='+encodeURIComponent('Past-due 5H Lawn Care invoice')}>Email</a>}</div></article>)}</div><p className="statement-footnote">These are reminders only; no message is sent automatically.</p></section>}
  <section className="panel customer-statement-panel"><div className="panel-heading"><div><p className="eyebrow">CUSTOMER BILLING</p><h2>Customer statements</h2><p className="subheading">Create a dated summary of charges, payments, and balance.</p></div></div><div className="statement-controls"><label>Customer<select value={statementCustomerId} onChange={e=>setStatementCustomerId(e.target.value)}><option value="">Choose a customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.first_name} {c.last_name}</option>)}</select></label><label>From<input type="date" value={statementStart} max={statementEnd} onChange={e=>setStatementStart(e.target.value)}/></label><label>Through<input type="date" value={statementEnd} min={statementStart} max={today()} onChange={e=>setStatementEnd(e.target.value)}/></label></div>{statementCustomerId&&statementData&&<><div className="statement-preview"><div><span>Opening balance</span><strong>{money(statementData.opening)}</strong></div><div><span>Charges this period</span><strong>{money(statementData.charges)}</strong></div><div><span>Payments this period</span><strong>{money(statementData.paidInPeriod)}</strong></div><div className="statement-closing"><span>Balance at {dateLabel(statementEnd)}</span><strong>{money(statementData.closing)}</strong></div></div><div className="statement-actions"><button className="secondary-button" onClick={printStatement}><Printer size={14}/> Print statement</button><button className="primary-button" onClick={downloadStatement}><Share2 size={14}/> Download PDF</button></div><p className="statement-footnote">{statementData.invoiceCount} invoice(s) and {statementData.paymentCount} payment(s) in this period. Opening balance includes unpaid amounts from before the selected period.</p></>}</section>
  {missing.length>0&&<div className="panel billing-missing"><div><strong>{missing.length} completed {missing.length===1?'job has':'jobs have'} no invoice yet</strong><p>Use this recovery option if an invoice could not be created when the job was completed.</p></div><div className="billing-missing-list">{missing.map(j=><div key={j.id}><span>{propertyName(j.property_id)} · {customerName(j.property_id)} · {money(j.price)}</span><button className="secondary-button" disabled={saving} onClick={()=>void createInvoice(j)}><Plus size={13}/> {saving?'Creating…':'Create invoice'}</button></div>)}</div></div>}
  <div className="schedule-toolbar"><div><h2>Invoice history</h2><p>{invoices.length} invoices on file</p></div></div>
  {busy?<div className="panel schedule-empty">Loading invoices…</div>:invoices.length===0?<div className="panel schedule-empty"><Receipt size={27}/><strong>No invoices yet</strong><span>Mark a scheduled job complete to create its invoice automatically.</span></div>:<div className="billing-list">{invoices.map(i=>{const job=jobs.find(j=>j.id===i.job_id);const balance=outstanding(i);return <article className="billing-card" key={i.id}><div className="billing-main"><div className="billing-icon"><Wallet size={19}/></div><div className="billing-copy"><div className="schedule-job-title"><strong>Invoice #{i.invoice_number} · {propertyName(job?.property_id||'')}</strong><span className={'job-status status-'+i.status}>{i.status}</span></div><span>{customerName(job?.property_id||'')} · {dateLabel(i.invoice_date)}</span><small>Invoice total {money(i.amount)} · Paid {money(paid(i.id))} · Balance {money(balance)}</small>{i.status!=='void'&&balance>0&&<small className={(i.due_date||i.invoice_date)<today()?'invoice-overdue':'invoice-due'}>{(i.due_date||i.invoice_date)<today()?'Past due':'Due'}: {dateLabel(i.due_date||i.invoice_date)}</small>}</div></div><div className="billing-actions">{<button className="secondary-button" disabled={saving} onClick={()=>void shareInvoicePdf(i,job)}><Share2 size={13}/> Share / Download PDF</button>}<button className="secondary-button" disabled={saving} onClick={()=>printInvoice(i,job)}><Printer size={13}/> Print</button>{i.status!=='void'&&balance>0&&<button className="primary-button" disabled={saving} onClick={()=>startPayment(i)}><Plus size={13}/> Record payment</button>}{i.status!=='void'&&<button className="secondary-button" disabled={saving} onClick={()=>void setVoid(i)}>Void</button>}</div>{payments.filter(p=>p.invoice_id===i.id).length>0&&<div className="payment-history">{payments.filter(p=>p.invoice_id===i.id).map(p=><span key={p.id}>{dateLabel(p.payment_date)} · {p.payment_method.replace('_',' ')} · {money(p.amount)}{p.reference_number?' · '+p.reference_number:''}</span>)}</div>}</article>})}</div>}
  {selected&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><form className="edit-modal" onSubmit={savePayment}><div className="modal-heading"><div><p className="eyebrow">INVOICE #{selected.invoice_number}</p><h2>Record a payment</h2></div><button type="button" className="icon-button" onClick={()=>setSelected(null)}><X size={20}/></button></div><div className="form-grid"><label>Payment amount<input type="number" min="0.01" max={outstanding(selected)} step="0.01" required value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})}/></label><label>Payment method<select value={form.payment_method} onChange={e=>setForm({...form,payment_method:e.target.value as Payment['payment_method']})}><option value="cash">Cash</option><option value="cash_app">Cash App</option><option value="check">Check</option></select></label><label>Payment date<input type="date" required value={form.payment_date} onChange={e=>setForm({...form,payment_date:e.target.value})}/></label><label>Reference / check number<input value={form.reference_number} onChange={e=>setForm({...form,reference_number:e.target.value})}/></label><label className="full-field">Notes<textarea rows={3} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label></div><div className="modal-actions"><button type="button" className="secondary-button" onClick={()=>setSelected(null)}>Cancel</button><button className="primary-button" disabled={saving}>{saving?'Saving…':'Save payment'}</button></div></form></div>}
 </section>
}
