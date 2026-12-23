import {useEffect,useRef,useState} from 'react'
import {ImagePlus,Trash2,Upload,CheckCircle2,AlertCircle} from 'lucide-react'

type Props={db:any;userId:string;logoUrl:string;onLogoChange:(url:string)=>void;businessProfile:{address:string;phone:string};onProfileChange:(profile:{address:string;phone:string})=>void}
export default function BusinessSettings({db,userId,logoUrl,onLogoChange,businessProfile,onProfileChange}:Props){
 const input=useRef<HTMLInputElement>(null),[busy,setBusy]=useState(false),[savingProfile,setSavingProfile]=useState(false),[address,setAddress]=useState(businessProfile.address),[phone,setPhone]=useState(businessProfile.phone),[error,setError]=useState(''),[message,setMessage]=useState('')
 useEffect(()=>{setAddress(businessProfile.address);setPhone(businessProfile.phone)},[businessProfile.address,businessProfile.phone])
 async function saveBusinessProfile(e:React.FormEvent){
  e.preventDefault();setSavingProfile(true);setError('');setMessage('')
  try{
   const profile={address:address.trim(),phone:phone.trim()}
   const path=userId+'/business-profile.json'
   const result=await db.storage.from('business-assets').upload(path,new Blob([JSON.stringify(profile)],{type:'application/json'}),{upsert:true,contentType:'application/json',cacheControl:'3600'})
   if(result.error)throw result.error
   onProfileChange(profile);setMessage('Business address and phone number saved.')
  }catch(e){setError(e instanceof Error?e.message:'Business details could not be saved.')}
  finally{setSavingProfile(false)}
 }
 async function uploadLogo(file?:File){
  if(!file)return
  setError('');setMessage('')
  if(!['image/png','image/jpeg'].includes(file.type)){setError('Choose a PNG or JPG image.');return}
  if(file.size>2*1024*1024){setError('The logo must be 2 MB or smaller.');return}
  setBusy(true)
  try{
   const ext=file.type==='image/png'?'png':'jpg'
   const folder=userId
   const {data:existing}=await db.storage.from('business-assets').list(folder)
   const old=(existing||[]).filter((x:any)=>x.name.startsWith('logo.')&&x.name!=='logo.'+ext).map((x:any)=>folder+'/'+x.name)
   const path=folder+'/logo.'+ext
   const uploaded=await db.storage.from('business-assets').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'})
   if(uploaded.error)throw uploaded.error
   if(old.length){const removed=await db.storage.from('business-assets').remove(old);if(removed.error)throw removed.error}
   const {data}=db.storage.from('business-assets').getPublicUrl(path)
   onLogoChange(data.publicUrl+'?v='+Date.now())
   setMessage('Your business logo has been saved.')
  }catch(e){setError(e instanceof Error?e.message:'The logo could not be uploaded.')}
  finally{setBusy(false);if(input.current)input.current.value=''}
 }
 async function removeLogo(){
  if(!window.confirm('Remove your 5H Lawn Care logo?'))return
  setBusy(true);setError('');setMessage('')
  try{
   const {data}=await db.storage.from('business-assets').list(userId)
   const paths=(data||[]).filter((x:any)=>x.name.startsWith('logo.')).map((x:any)=>userId+'/'+x.name)
   if(paths.length){const result=await db.storage.from('business-assets').remove(paths);if(result.error)throw result.error}
   onLogoChange('');setMessage('Your business logo has been removed.')
  }catch(e){setError(e instanceof Error?e.message:'The logo could not be removed.')}
  finally{setBusy(false)}
 }
 return <section>
  <div className="section-heading"><div><p className="eyebrow">BUSINESS PROFILE</p><h1>Business settings</h1><p className="subheading">Manage the branding shown in your 5H Lawn Care workspace and customer paperwork.</p></div></div>
  {error&&<div className="app-alert error-alert"><AlertCircle size={15}/>{error}</div>}
  {message&&<div className="app-alert success-alert"><CheckCircle2 size={15}/>{message}</div>}
  <form className="panel" onSubmit={saveBusinessProfile}>
   <div><p className="eyebrow">BUSINESS CONTACT</p><h2>Business address and phone</h2><p className="subheading">These details will appear on your invoices and customer statements.</p></div>
   <div className="form-grid" style={{marginTop:16}}>
    <label className="full-field">Business address<input value={address} onChange={e=>setAddress(e.target.value)} placeholder="Street address, city, state, ZIP"/></label>
    <label>Business phone number<input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="(555) 555-5555"/></label>
   </div>
   <div className="logo-upload-actions"><button className="primary-button" disabled={savingProfile}>{savingProfile?'Saving…':'Save business details'}</button></div>
  </form>
  <div className="panel logo-settings-panel">
   <div><p className="eyebrow">BUSINESS LOGO</p><h2>5H Lawn Care logo</h2><p className="subheading">Upload a logo to replace the 5H initials in the app and add your branding to invoices and statements.</p></div>
   <div className="logo-preview-area">{logoUrl?<img src={logoUrl} alt="Current 5H Lawn Care logo"/>:<div className="logo-placeholder"><ImagePlus size={30}/><strong>No logo uploaded</strong><span>Your logo preview will appear here.</span></div>}</div>
   <div className="logo-upload-actions"><input ref={input} type="file" accept="image/png,image/jpeg" hidden onChange={e=>void uploadLogo(e.target.files?.[0])}/><button className="primary-button" disabled={busy} onClick={()=>input.current?.click()}><Upload size={15}/>{busy?'Please wait…':logoUrl?'Replace logo':'Upload logo'}</button>{logoUrl&&<button className="secondary-button" disabled={busy} onClick={()=>void removeLogo()}><Trash2 size={14}/> Remove logo</button>}</div>
   <p className="logo-help">PNG or JPG · Maximum 2 MB. A square or horizontal image with a transparent or plain background works best. Your logo is saved to your business account and is available on desktop and mobile.</p>
  </div>
 </section>
}
