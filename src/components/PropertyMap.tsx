import {useMemo,useState} from 'react'
import {MapContainer,TileLayer,CircleMarker,Popup} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import {MapPin,Navigation,LocateFixed,RefreshCw} from 'lucide-react'

type Customer={id:string;first_name:string;last_name:string}
type Property={id:string;customer_id:string;address:string;city:string|null;state:string|null;zip_code:string|null;latitude:number|null;longitude:number|null;price_per_cut:number;status:string;notes:string|null}
type Props={db:any;properties:Property[];customers:Customer[]}
const fallbackCenter:[number,number]=[30.8415,-89.5342]
const fullAddress=(p:Property)=>[p.address,p.city,p.state,p.zip_code].filter(Boolean).join(', ')

export default function PropertyMap({db,properties,customers}:Props){
 const [locating,setLocating]=useState<string|null>(null),[error,setError]=useState(''),[coordinates,setCoordinates]=useState<Record<string,[number,number]>>({})
 const active=properties.filter(p=>p.status==='active')
 const coordsFor=(p:Property):[number,number]|null=>coordinates[p.id]||(typeof p.latitude==='number'&&typeof p.longitude==='number'?[p.latitude,p.longitude]:null)
 const mapped=active.filter(p=>coordsFor(p)!==null)
 const center=useMemo<[number,number]>(()=>mapped.length?[coordsFor(mapped[0])![0],coordsFor(mapped[0])![1]]:fallbackCenter,[mapped])
 const customerName=(id:string)=>{const c=customers.find(x=>x.id===id);return c?c.first_name+' '+c.last_name:'Customer'}
 async function locate(p:Property){
  setLocating(p.id);setError('')
  try{
   const response=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&q='+encodeURIComponent(fullAddress(p)),{headers:{Accept:'application/json'}})
   if(!response.ok)throw new Error('The map search service is unavailable. Try again later.')
   const results=await response.json() as {lat:string;lon:string}[]
   if(!results.length)throw new Error('No map location was found. Check the property address and try again.')
   const saved=await db.from('properties').update({latitude:Number(results[0].lat),longitude:Number(results[0].lon)}).eq('id',p.id)
   if(saved.error)throw new Error(saved.error.message)
   setCoordinates(current=>({...current,[p.id]:[Number(results[0].lat),Number(results[0].lon)]}))
  }catch(e){setError(e instanceof Error?e.message:'Could not locate this property.')}
  finally{setLocating(null)}
 }
 return <section>
  <div className="section-heading"><div><p className="eyebrow">5H LAWN CARE</p><h1>Property map</h1><p className="subheading">See your saved property pins and open directions to each lawn.</p></div></div>
  <p className="map-hint">Property addresses are only sent to OpenStreetMap when you choose “Find on map.” Once located, coordinates are saved to your property record. Map tiles are provided by OpenStreetMap.</p>
  {error&&<div className="app-alert error-alert">{error}</div>}
  {!active.length?<div className="panel schedule-empty"><MapPin size={27}/><strong>No active properties yet</strong><span>Add an active property first. It will appear here so you can locate it and save its map pin.</span></div>:<div className="property-map-layout">
   <div className="property-map-canvas"><MapContainer key={mapped.length+':'+center.join(',')} center={center} zoom={mapped.length?12:11} scrollWheelZoom style={{height:'100%',width:'100%'}}><TileLayer attribution='&copy; OpenStreetMap contributors' url='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'/>{mapped.map(p=><CircleMarker key={p.id} center={coordsFor(p)!} radius={9} pathOptions={{color:'#294b34',fillColor:'#6f9360',fillOpacity:.9}}><Popup><strong>{p.address}</strong><br/>{customerName(p.customer_id)}<br/>${Number(p.price_per_cut).toFixed(2)} per cut<br/><a href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(fullAddress(p))} target='_blank' rel='noreferrer'>Get directions</a></Popup></CircleMarker>)}</MapContainer></div>
   <div className="property-map-list"><div className="panel-heading"><div><p className="eyebrow">YOUR PROPERTIES</p><h2>{mapped.length} of {active.length} mapped</h2></div><button className="secondary-button" onClick={()=>window.location.reload()}><RefreshCw size={13}/> Refresh</button></div>
    {active.map(p=><article className="map-property-card" key={p.id}><strong>{p.address}</strong><small>{customerName(p.customer_id)} · {[p.city,p.state,p.zip_code].filter(Boolean).join(', ')}</small><div className="map-property-actions">{coordsFor(p)?<span className="job-status status-completed">Pinned on map</span>:<button className="secondary-button" disabled={locating!==null} onClick={()=>void locate(p)}><LocateFixed size={13}/>{locating===p.id?'Finding…':'Find on map'}</button>}<a className="secondary-button" href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(fullAddress(p))} target='_blank' rel='noreferrer'><Navigation size={13}/> Directions</a></div></article>)}
   </div>
  </div>}
 </section>
}
