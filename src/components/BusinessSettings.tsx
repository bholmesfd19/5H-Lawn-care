import {useRef,useState} from 'react'
import {ImagePlus,Trash2,Upload,CheckCircle2,AlertCircle} from 'lucide-react'

type Props={db:any;userId:string;logoUrl:string;onLogoChange:(url:string)=>void}
export default function BusinessSettings({db,userId,logoUrl,onLogoChange}:Props){
 const input=useRef<HTMLInputElement>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('')
 async function uploadLogo(file?:File){
  if(!file)return
  setError('');setMessage('')
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)){setError('Choose a PNG, JPG, or WebP image.');return}
  if(file.size>2*1024*1024){setError('The logo must be 2 MB or smaller.');return}
  setBusy(true)
  try{
   const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg'
   const folder=userId
   const {data:existing}=await db.storage.from('business-assets').list(folder)
   const old=(existing||[]).filter((x:any)=>x.name.startsWith('logo.')).map((x:any)=>folder+'/'+x.name)
   if(old.length){const removed=await db.storage.from('business-assets').remove(old);if(removed.error)throw removed.error}
   const path=folder+'/logo.'+ext
   const uploaded=await db.storage.from('business-assets').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'})
   if(uploaded.error)throw uploaded.error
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
  <div className="panel logo-settings-panel">
   <div><p className="eyebrow">BUSINESS LOGO</p><h2>5H Lawn Care logo</h2><p className="subheading">Upload a logo to replace the 5H initials in the app and add your branding to invoices and statements.</p></div>
   <div className="logo-preview-area">{logoUrl?<img src={logoUrl} alt="Current 5H Lawn Care logo"/>:<div className="logo-placeholder"><ImagePlus size={30}/><strong>No logo uploaded</strong><span>Your logo preview will appear here.</span></div>}</div>
   <div className="logo-upload-actions"><input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e=>void uploadLogo(e.target.files?.[0])}/><button className="primary-button" disabled={busy} onClick={()=>input.current?.click()}><Upload size={15}/>{busy?'Please wait…':logoUrl?'Replace logo':'Upload logo'}</button>{logoUrl&&<button className="secondary-button" disabled={busy} onClick={()=>void removeLogo()}><Trash2 size={14}/> Remove logo</button>}</div>
   <p className="logo-help">PNG, JPG, or WebP · Maximum 2 MB. A square or horizontal image with a transparent or plain background works best. Your logo is saved to your business account and is available on desktop and mobile.</p>
  </div>
 </section>
}
