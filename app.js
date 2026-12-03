const textArea=document.querySelector("#scriptText");
const wordCount=document.querySelector("#wordCount");
const clearButton=document.querySelector("#clearText");
const musicFile=document.querySelector("#musicFile");
const player=document.querySelector("#audioPlayer");
const volume=document.querySelector("#musicVolume");
const volumeValue=document.querySelector("#musicVolumeValue");
const uploadTitle=document.querySelector("#uploadTitle");
const uploadHint=document.querySelector("#uploadHint");
const previewTitle=document.querySelector("#previewTitle");
const previewHint=document.querySelector("#previewHint");
let currentAudioUrl=null;

function countWords(value){
  const words=value.trim().match(/[\p{L}\p{N}]+(?:['’_-][\p{L}\p{N}]+)*/gu);
  return words?words.length:0;
}
textArea.addEventListener("input",()=>{
  const count=countWords(textArea.value);
  wordCount.textContent=count+" "+(count===1?"لفظ":"الفاظ");
});
clearButton.addEventListener("click",()=>{
  textArea.value="";
  wordCount.textContent="0 الفاظ";
  textArea.focus();
});
volume.addEventListener("input",()=>{
  const level=Number(volume.value);
  volumeValue.textContent=level+"%";
  player.volume=level/100;
});
musicFile.addEventListener("change",()=>{
  const file=musicFile.files&&musicFile.files[0];
  if(!file)return;
  if(currentAudioUrl)URL.revokeObjectURL(currentAudioUrl);
  currentAudioUrl=URL.createObjectURL(file);
  player.src=currentAudioUrl;
  player.volume=Number(volume.value)/100;
  player.hidden=false;
  uploadTitle.textContent=file.name;
  uploadHint.textContent=(file.size/1024/1024).toFixed(1)+" MB · صرف اسی ڈیوائس پر";
  previewTitle.textContent="آپ کی موسیقی تیار ہے";
  previewHint.textContent="نیچے پلے دبائیں اور والیوم سلائیڈر سے آواز بدلیں۔";
});
if("serviceWorker" in navigator && location.protocol!=="file:"){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
