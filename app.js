const API_URL="https://yaqoob-voice-api.yk4665703.workers.dev";
const HISTORY_DB="yaqoob-voice-history",HISTORY_STORE="audio",HISTORY_LIMIT=20;
const textArea=document.querySelector("#scriptText"),wordCount=document.querySelector("#wordCount"),clearButton=document.querySelector("#clearText");
const generateButton=document.querySelector("#generateVoice"),exportButton=document.querySelector("#exportButton"),previewPlayButton=document.querySelector("#previewPlayButton"),musicFile=document.querySelector("#musicFile");
const musicPlayer=document.querySelector("#musicPlayer"),player=document.querySelector("#audioPlayer"),musicVolume=document.querySelector("#musicVolume"),voiceVolume=document.querySelector("#voiceVolume");
const musicVolumeValue=document.querySelector("#musicVolumeValue"),voiceVolumeValue=document.querySelector("#voiceVolumeValue"),uploadTitle=document.querySelector("#uploadTitle"),uploadHint=document.querySelector("#uploadHint");
const previewTitle=document.querySelector("#previewTitle"),previewHint=document.querySelector("#previewHint"),generationStatus=document.querySelector("#generationStatus"),voiceSelect=document.querySelector("#voice");
const historyList=document.querySelector("#historyList"),historyCount=document.querySelector("#historyCount");
const previewVoiceButton=document.querySelector("#previewVoiceButton"),voiceSampleStatus=document.querySelector("#voiceSampleStatus"),voiceSamplePlayer=document.querySelector("#voiceSamplePlayer");
const voiceSampleCache=new Map();
let currentSampleUrl=null;
let voiceBlob=null,musicBlob=null,currentPreviewUrl=null,currentMusicUrl=null,historyItems=[],previewMixToken=0;
function countWords(value){const words=value.trim().match(/[\p{L}\p{N}]+(?:['’_-][\p{L}\p{N}]+)*/gu);return words?words.length:0}
const FREE_WORD_LIMIT=500;
function updateWordMeter(){const count=countWords(textArea.value);wordCount.textContent=String(count);wordCount.parentElement.classList.toggle("limit-reached",count>=FREE_WORD_LIMIT);wordCount.parentElement.classList.toggle("over-limit",count>FREE_WORD_LIMIT);generateButton.disabled=count>FREE_WORD_LIMIT;return count}
function setStatus(message,isError=false){generationStatus.textContent=message;generationStatus.classList.toggle("error",isError)}
function showPreview(blob,title,hint){if(currentPreviewUrl)URL.revokeObjectURL(currentPreviewUrl);currentPreviewUrl=URL.createObjectURL(blob);player.src=currentPreviewUrl;player.hidden=true;previewPlayButton.disabled=false;previewPlayButton.textContent="▶ Play";previewTitle.textContent=title;previewHint.textContent=hint}
function openHistoryDb(){return new Promise((resolve,reject)=>{const request=indexedDB.open(HISTORY_DB,1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains(HISTORY_STORE))request.result.createObjectStore(HISTORY_STORE,{keyPath:"id"})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})}
function saveHistory(blob,title,kind){return openHistoryDb().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction(HISTORY_STORE,"readwrite"),store=tx.objectStore(HISTORY_STORE);store.put({id:Date.now()+"-"+Math.random().toString(36).slice(2),title,kind,createdAt:Date.now(),blob});const listRequest=store.getAll();listRequest.onsuccess=()=>listRequest.result.sort((a,b)=>b.createdAt-a.createdAt).slice(HISTORY_LIMIT).forEach(item=>store.delete(item.id));tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)};tx.onabort=()=>{db.close();reject(tx.error||new Error("محفوظ نہیں ہو سکا"))}}))}
function getHistory(){return openHistoryDb().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction(HISTORY_STORE,"readonly"),request=tx.objectStore(HISTORY_STORE).getAll();request.onsuccess=()=>resolve(request.result.sort((a,b)=>b.createdAt-a.createdAt));request.onerror=()=>reject(request.error);tx.oncomplete=()=>db.close()}))}
function getHistoryItem(id){return openHistoryDb().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction(HISTORY_STORE,"readonly"),request=tx.objectStore(HISTORY_STORE).get(id);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);tx.oncomplete=()=>db.close()}))}
function removeHistoryItem(id){return openHistoryDb().then(db=>new Promise((resolve,reject)=>{const tx=db.transaction(HISTORY_STORE,"readwrite");tx.objectStore(HISTORY_STORE).delete(id);tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}}))}
function makeHistoryButton(label,action,id){const button=document.createElement("button");button.type="button";button.className="history-action";button.textContent=label;button.dataset.action=action;button.dataset.id=id;return button}
async function renderHistory(){try{const items=await getHistory();historyItems=items;historyCount.textContent=String(items.length);historyList.replaceChildren();if(!items.length){const empty=document.createElement("p");empty.className="history-empty";empty.textContent="No audio saved yet. Your generated voiceovers will appear here.";historyList.append(empty);return}
 for(const item of items){const row=document.createElement("div");row.className="history-item";const info=document.createElement("div");info.className="history-info";const title=document.createElement("strong");title.textContent=item.title;const meta=document.createElement("small");meta.textContent=(item.kind==="mix"?"Mixed audio":"Voice only")+" · "+new Date(item.createdAt).toLocaleString("en-US");info.append(title,meta);const actions=document.createElement("div");actions.className="history-actions";actions.append(makeHistoryButton("Play","play",item.id),makeHistoryButton("Download","download",item.id),makeHistoryButton("Delete","delete",item.id));row.append(info,actions);historyList.append(row)}
 }catch{historyCount.textContent="—";historyList.replaceChildren();const failed=document.createElement("p");failed.className="history-empty";failed.textContent="Audio history could not be opened in this browser.";historyList.append(failed)}}
async function previewSelectedVoice(){
 const voice=voiceSelect.value,option=voiceSelect.selectedOptions[0],language=document.querySelector("#language").value;
 const samples={
  ur:"السلام علیکم! یہ ووکسورا کی آواز کا مختصر نمونہ ہے۔ آپ اپنی پسند کی آواز منتخب کرنے سے پہلے اسے سن سکتے ہیں۔",
  en:"Hello! This is a short VOXORA voice sample. Listen to the selected voice before creating your voiceover.",
  hi:"नमस्कार! यह VOXORA की आवाज़ का एक छोटा नमूना है। अपनी पसंद की आवाज़ चुनने से पहले इसे सुनिए।",
  ar:"مرحباً! هذه عينة صوتية قصيرة من فوكسورا. استمع إلى الصوت قبل اختياره لإنشاء التعليق الصوتي."
 };
 const key=voice+"-"+language;
 previewVoiceButton.disabled=true;
 previewVoiceButton.textContent="Preparing sample…";
 voiceSampleStatus.textContent="Generating a short sample for "+option.textContent.trim()+"…";
 try{
  let blob=voiceSampleCache.get(key);
  if(!blob){
   const response=await fetch(API_URL+"/api/tts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:samples[language]||samples.ur,voice,style:option.dataset.style||"صاف، قدرتی انداز میں پڑھیں۔"})});
   if(!response.ok){let message="Could not generate this voice sample.";try{const data=await response.json();if(data.error)message=data.error}catch{}throw new Error(message)}
   blob=await response.blob();
   if(!blob.size)throw new Error("The voice sample was empty.");
   voiceSampleCache.set(key,blob);
  }
  if(currentSampleUrl)URL.revokeObjectURL(currentSampleUrl);
  currentSampleUrl=URL.createObjectURL(blob);
  voiceSamplePlayer.src=currentSampleUrl;
  await voiceSamplePlayer.play();
  voiceSampleStatus.textContent="Playing sample: "+option.textContent.trim();
 }catch(error){
  voiceSampleStatus.textContent=error.message||"Voice sample could not be played. Please try again.";
 }finally{
  previewVoiceButton.disabled=false;
  previewVoiceButton.textContent="▶ Preview selected voice";
 }
}
previewVoiceButton.addEventListener("click",previewSelectedVoice);
voiceSelect.addEventListener("change",()=>{
 if(!voiceSamplePlayer.paused)voiceSamplePlayer.pause();
 voiceSampleStatus.textContent="Selected: "+voiceSelect.selectedOptions[0].textContent.trim()+". Press Preview selected voice to listen.";
});
document.querySelector("#language").addEventListener("change",()=>{
 if(!voiceSamplePlayer.paused)voiceSamplePlayer.pause();
 voiceSampleStatus.textContent="Language changed. Preview the selected voice in the new language.";
});
voiceSamplePlayer.addEventListener("ended",()=>{voiceSampleStatus.textContent="Sample finished. Select another voice or play this one again."});

previewPlayButton.addEventListener("click",async()=>{if(!player.src)return;if(player.paused){try{await player.play()}catch{setStatus("Could not play this audio. Please try again.",true)}}else{player.pause()}});
player.addEventListener("play",()=>{previewPlayButton.textContent="Ⅱ Pause"});
player.addEventListener("pause",()=>{previewPlayButton.textContent="▶ Play"});
player.addEventListener("ended",()=>{previewPlayButton.textContent="▶ Replay"});
textArea.addEventListener("input",updateWordMeter);
clearButton.addEventListener("click",()=>{textArea.value="";updateWordMeter();textArea.focus()});
updateWordMeter();
musicVolume.addEventListener("input",()=>{const n=Number(musicVolume.value);musicVolumeValue.textContent=n+"%";musicPlayer.volume=n/100});
musicVolume.addEventListener("change",()=>{if(voiceBlob&&musicBlob)refreshMixedPreview()});
voiceVolume.addEventListener("input",()=>{voiceVolumeValue.textContent=voiceVolume.value+"%"});
voiceVolume.addEventListener("change",()=>{if(voiceBlob)refreshMixedPreview()});
musicFile.addEventListener("change",()=>{const file=musicFile.files&&musicFile.files[0];if(!file)return;musicBlob=file;if(currentMusicUrl)URL.revokeObjectURL(currentMusicUrl);currentMusicUrl=URL.createObjectURL(file);musicPlayer.src=currentMusicUrl;musicPlayer.volume=Number(musicVolume.value)/100;musicPlayer.hidden=false;uploadTitle.textContent=file.name;uploadHint.textContent=(file.size/1024/1024).toFixed(1)+" MB · صرف اسی ڈیوائس پر";if(voiceBlob)refreshMixedPreview();else setStatus("Background audio selected. Generate your voice to mix both tracks.");});
generateButton.addEventListener("click",async()=>{const text=textArea.value.trim();if(!text){setStatus("Please enter your script first.",true);textArea.focus();return}if(countWords(text)>FREE_WORD_LIMIT){setStatus("The free limit is 500 words. Remove some words to generate this voiceover.",true);textArea.focus();return}if(text.length>4000){setStatus("Please keep each script under 4,000 characters.",true);return}
 const option=voiceSelect.selectedOptions[0];generateButton.disabled=true;setStatus("Generating your voice…");
 try{const response=await fetch(API_URL+"/api/tts",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,voice:voiceSelect.value,style:option.dataset.style||""})});
  if(!response.ok){let message="Voice generation failed. Please try again.";try{const data=await response.json();if(data.error)message=data.error}catch{}throw new Error(message)}
  voiceBlob=await response.blob();const voiceTitle="آواز · "+text.replace(/\s+/g," ").slice(0,34);showPreview(voiceBlob,"Your voice is ready","Press play to preview it. Add background audio and select Download to mix.");player.volume=Number(voiceVolume.value)/100;exportButton.disabled=false;
  try{await saveHistory(voiceBlob,voiceTitle,"voice");await renderHistory();setStatus("Voice generated and saved to history.")}catch{setStatus("Voice generated, but could not be saved to history. Please download it.",true)}
  if(musicBlob)await refreshMixedPreview();
 }catch(error){setStatus(error.message||"Could not connect to the server.",true)}finally{generateButton.disabled=countWords(textArea.value)>FREE_WORD_LIMIT}});
function decodeAudio(context,blob){return blob.arrayBuffer().then(bytes=>context.decodeAudioData(bytes.slice(0)))}
function encodeWav(buffer){const channels=buffer.numberOfChannels,rate=buffer.sampleRate,frames=buffer.length,dataBytes=frames*channels*2,out=new ArrayBuffer(44+dataBytes),view=new DataView(out);
 const write=(offset,s)=>{for(let i=0;i<s.length;i++)view.setUint8(offset+i,s.charCodeAt(i))};write(0,"RIFF");view.setUint32(4,36+dataBytes,true);write(8,"WAVE");write(12,"fmt ");view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,rate,true);view.setUint32(28,rate*channels*2,true);view.setUint16(32,channels*2,true);view.setUint16(34,16,true);write(36,"data");view.setUint32(40,dataBytes,true);
 const data=Array.from({length:channels},(_,c)=>buffer.getChannelData(c));let offset=44;for(let frame=0;frame<frames;frame++)for(let c=0;c<channels;c++){const sample=Math.max(-1,Math.min(1,data[c][frame]));view.setInt16(offset,sample<0?sample*32768:sample*32767,true);offset+=2}return new Blob([out],{type:"audio/wav"})}
async function refreshMixedPreview(){
 if(!voiceBlob)return;
 const token=++previewMixToken;
 exportButton.disabled=true;
 try{
  const mixed=await makeMix();
  if(token!==previewMixToken)return;
  showPreview(mixed,"Your voice + background music are ready","Both tracks are mixed. Listen to the result, adjust volumes if needed, then download.");
  player.volume=1;
  setStatus("Voice and background music are mixed. Preview the result, then download.");
 }catch(error){
  if(token!==previewMixToken)return;
  showPreview(voiceBlob,"Your voice is ready","Background audio could not be mixed. Check the selected audio file and try again.");
  player.volume=Number(voiceVolume.value)/100;
  setStatus(error.message||"Could not mix background audio. Please try another audio file.",true);
 }finally{
  if(token===previewMixToken)exportButton.disabled=false;
 }
}
async function makeMix(){const AC=window.AudioContext||window.webkitAudioContext,OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!AC||!OC)throw new Error("Audio mixing is not supported in this browser.");
 const decoder=new AC();try{const voice=await decodeAudio(decoder,voiceBlob),music=musicBlob?await decodeAudio(decoder,musicBlob):null,rate=24000,frames=Math.ceil(voice.duration*rate),offline=new OC(2,frames,rate);
 const vs=offline.createBufferSource(),vg=offline.createGain();vs.buffer=voice;vg.gain.value=Number(voiceVolume.value)/100;vs.connect(vg).connect(offline.destination);vs.start(0);
 if(music){const ms=offline.createBufferSource(),mg=offline.createGain();ms.buffer=music;ms.loop=true;mg.gain.value=Number(musicVolume.value)/100;ms.connect(mg).connect(offline.destination);ms.start(0)}
 return encodeWav(await offline.startRendering())}finally{await decoder.close()}}
exportButton.addEventListener("click",async()=>{if(!voiceBlob)return;exportButton.disabled=true;setStatus("Mixing your audio…");try{const blob=await makeMix();showPreview(blob,"Your mixed audio is ready","Your voice and background audio are now combined.");player.volume=1;
 try{const mixTitle="مکس · "+textArea.value.trim().replace(/\s+/g," ").slice(0,34);await saveHistory(blob,mixTitle,"mix");await renderHistory()}catch{}
 const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="yaqoob-voice-over.wav";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);setStatus("Mixed audio downloaded and saved to history.")}catch(error){setStatus(error.message||"There was a problem mixing the audio.",true)}finally{exportButton.disabled=false}});
historyList.addEventListener("click",async event=>{const button=event.target.closest("button[data-action]");if(!button)return;const {action,id}=button.dataset;const item=historyItems.find(record=>record.id===id);if(!item)return;
 if(action==="play"){showPreview(item.blob,item.title,"یہ آڈیو اسی ڈیوائس کے براؤزر میں محفوظ ہے۔");player.volume=1;player.scrollIntoView({behavior:"smooth",block:"center"});const playRequest=player.play();if(playRequest)playRequest.catch(()=>setStatus("Use the audio player to start playback.",true));return}
 try{if(action==="delete"){if(!confirm("Delete this audio from history?"))return;await removeHistoryItem(id);await renderHistory();return}if(action==="download"){const url=URL.createObjectURL(item.blob),link=document.createElement("a");link.href=url;link.download="yaqoob-audio-"+new Date(item.createdAt).toISOString().replace(/[:.]/g,"-")+".wav";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}}catch{setStatus("Could not open this saved audio.",true)}});
renderHistory();
if("serviceWorker"in navigator&&location.protocol!=="file:")window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));

const menuButton=document.querySelector("#menuButton"),menuPopover=document.querySelector("#menuPopover"),historyModal=document.querySelector("#historyModal"),openHistoryButton=document.querySelector("#openHistory"),closeHistoryButton=document.querySelector("#closeHistory");
function closeMenu(){menuPopover.hidden=true;menuButton.setAttribute("aria-expanded","false")}
function openHistoryModal(){closeMenu();historyModal.hidden=false;closeHistoryButton.focus()}
function closeHistoryModal(){historyModal.hidden=true;openHistoryButton.focus()}
menuButton.addEventListener("click",()=>{const willOpen=menuPopover.hidden;menuPopover.hidden=!willOpen;menuButton.setAttribute("aria-expanded",String(willOpen))});
openHistoryButton.addEventListener("click",openHistoryModal);
closeHistoryButton.addEventListener("click",closeHistoryModal);
historyModal.addEventListener("click",event=>{if(event.target===historyModal)closeHistoryModal()});
document.addEventListener("click",event=>{if(!event.target.closest(".menu-wrap"))closeMenu()});
document.addEventListener("keydown",event=>{if(event.key==="Escape"){closeMenu();if(!historyModal.hidden)closeHistoryModal()}});

// Gentle water-like click ripple on informational cards.
document.addEventListener("pointerdown",event=>{
  const card=event.target.closest(".info-card,.tip-panel,.use-case-grid>div,.background-audio-info-card");
  if(!card||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const rect=card.getBoundingClientRect();
  const ripple=document.createElement("span");
  ripple.className="card-ripple";
  ripple.style.left=(event.clientX-rect.left)+"px";
  ripple.style.top=(event.clientY-rect.top)+"px";
  card.appendChild(ripple);
  ripple.addEventListener("animationend",()=>ripple.remove(),{once:true});
});
