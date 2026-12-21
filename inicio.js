const cfg={"args": [], "canvasResizePolicy": 2, "emscriptenPoolSize": 8, "ensureCrossOriginIsolationHeaders": true, "executable": "piloto", "experimentalVK": true, "fileSizes": {"piloto.pck": 51508484, "piloto.wasm": 39514754}, "focusCanvas": true, "gdextensionLibs": [], "godotPoolSize": 4, "persistentPaths": []}, endpoint="https://script.google.com/macros/s/AKfycbwOTy3hC4saA7AoTzb3Zn2Z5wPi-dAxD-8jUAHuA6ahIcI2azFW_zBn7o-3NsZogu_X/exec";

'use strict';
const $=key=>document.getElementById(key),canvas=$('canvas'),format='CU/10.39/v1';
const client=window;
let ready=false,registration=null,heartbeat=null,closed=false;
client.b13Touch=matchMedia('(pointer:coarse)').matches;
client.pilotoBloqueado=false;
client.pilotoXR=false;
client.pilotoCamada=value=>{$('gpu').hidden=!value};
client.pilotoPronto=()=>{
  ready=true;$('wait').hidden=true;document.body.classList.add('active');canvas.focus();
};
client.pilotoTela=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{})};
client.pilotoSair=()=>{if(registration&&!closed)interrupt();location.href='./'};
const fail=err=>{
  if(!$('done').hidden)return;
  document.body.classList.remove('active');
  $('wait').hidden=false;$('title').textContent='Falha no visualizador';$('bar').hidden=true;
  $('info').textContent=String(err?.message||err).slice(0,240);$('retry').hidden=false;
};
$('retry').onclick=()=>location.reload();
client.pilotoLiberar=()=>{client.pilotoDados=null};
client.pilotoMapa=async json=>{
  client.pilotoEstado=0;client.pilotoProgresso=0;client.pilotoLiberar();
  const control=new AbortController(),timer=setTimeout(()=>control.abort(),180000);
  try{
    const info=JSON.parse(json),bytes=new Uint8Array(info.size);
    let offset=0;
    for(const filename of info.files){
      const res=await fetch(filename,{signal:control.signal,credentials:'omit'});
      if(!res.ok)throw Error('Download '+res.status);
      const reader=res.body.getReader();
      for(;;){
        const {value,done}=await reader.read();if(done)break;
        bytes.set(value,offset);offset+=value.length;
        client.pilotoProgresso=Math.min(99,Math.floor(offset/info.size*100));
      }
    }
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    if(info.size!==offset||info.sha256!==hash)throw Error('Cenário incompleto');
    client.pilotoDados=bytes;client.pilotoProgresso=100;client.pilotoEstado=1;
  }catch(err){console.error(err);client.pilotoEstado=-1}finally{clearTimeout(timer)}
};
async function post(payload,keepalive=false){
  if(!endpoint)throw Error('Serviço indisponível');
  const control=new AbortController(),timer=setTimeout(()=>control.abort(),payload.files?110000:40000);
  try{
    const res=await fetch(endpoint,{method:'POST',body:JSON.stringify({format,consent:true,...payload}),credentials:'omit',
      keepalive,redirect:'follow',headers:{'Content-Type':'text/plain;charset=UTF-8'},referrerPolicy:'no-referrer',signal:control.signal});
    if(!res.ok)throw Error('Conexão');
    return await res.json();
  }finally{clearTimeout(timer)}
}
client.pilotoReservar=async(token,choice)=>{
  client.pilotoLista='';
  try{
    const v=await post({action:'reserve',token,choice});
    if(v.ok===true&&/^L\d{3}$/.test(v.list)){
      registration={token,choice:v.list};
      clearInterval(heartbeat);
      heartbeat=setInterval(()=>post({...registration,action:'heartbeat'}).catch(()=>{}),15*60*1000);
      client.pilotoLista=v.list;
    }else client.pilotoLista=v.reason||'error';
  }catch{client.pilotoLista='error'}
};
function interrupt(){
  if(!registration||closed)return;
  clearInterval(heartbeat);closed=true;
  post({...registration,action:'finish',status:'interrompida'},true).catch(()=>{});
}
addEventListener('pagehide',e=>{if(!e.persisted)interrupt()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready&&!closed)client.webAction?.('pause')});
async function finishBook(status){
  $('again').hidden=true;
  $('reservation').textContent='Atualizando a vaga…';
  try{
    const r=await post({...registration,action:'finish',status},true);
    if(!r.ok||r.receipt!==registration.token)throw Error();
    $('reservation').textContent='Situação da vaga atualizada. O envio dos arquivos é opcional.';
  }catch{
    $('reservation').textContent='Não foi possível confirmar a atualização da vaga. Tente novamente e guarde o ZIP.';
    $('again').hidden=false;$('again').onclick=()=>finishBook(status);
  }
}
client.pilotoResultados=(code,token,status,b64,json)=>{
  closed=true;clearInterval(heartbeat);client.pilotoBloqueado=true;
  document.body.classList.remove('active');
  $('wait').hidden=true;$('done').hidden=false;$('state').focus();
  const files=JSON.parse(json),demo=!registration;
  $('kind').textContent=(demo?'DEMONSTRAÇÃO':'PESQUISA')+'   /   '+code;
  $('state').textContent=status==='concluida'?'Sessão concluída':'Sessão interrompida';
  $('receipt').textContent=token;
  $('research').hidden=demo;
  if(!demo)finishBook(status);
  else $('reservation').textContent='Teste local, sem reserva de vaga ou envio automático.';
  const zip=new File([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))],code+'_resultados.zip',{type:'application/zip'});
  $('download').download=zip.name;$('download').href=URL.createObjectURL(zip);
  for(const path of Object.keys(files).sort())$('files').append(new Option(path,path));
  $('files').onchange=()=>{$('data').textContent=files[$('files').value]};
  $('files').onchange();
  if(navigator.canShare?.({files:[zip]})){
    $('share').hidden=$('explain').hidden=false;
    $('share').onclick=async()=>{
      $('shareStatus').textContent='';
      try{await navigator.share({files:[zip]})}catch(e){
        if(e.name!=='AbortError')$('shareStatus').textContent='O aplicativo recusou o ZIP. Baixe a cópia e anexe-a manualmente.';
      }
    };
  }
  if(demo)return;
  $('allow').checked=false;
  $('allow').onchange=()=>{$('send').disabled=!$('allow').checked};
  $('send').onclick=async()=>{
    if(!$('allow').checked||$('send').disabled||registration.token!==token)return;
    $('send').disabled=$('allow').disabled=true;
    $('report').textContent='Enviando a cópia… Mantenha a página aberta.';
    try{
      const result=await post({files});
      if(result.ok!==true||result.receipt!==token)throw Error();
      $('send').textContent='Cópia recebida ✓';$('again').hidden=true;
      $('reservation').textContent='Vaga atualizada e cópia recebida.';
      $('report').textContent='O Drive confirmou o recebimento. Seu comprovante é '+token+'.';
    }catch{
      $('send').disabled=$('allow').disabled=false;
      $('report').textContent='Não houve confirmação. Tente novamente ou baixe o ZIP para enviar por e-mail.';
    }
  };
};
async function boot(){
  if(!window.Engine||!window.DecompressionStream)throw Error('Use um navegador atualizado com WebGL 2 e suporte a descompressão.');
  const missing=Engine.getMissingFeatures({threads:false});
  if(missing.length)throw Error('Falta suporte a '+missing.join(', '));
  if(navigator.xr)try{client.pilotoXR=await navigator.xr.isSessionSupported('immersive-vr')}catch{}
  await client.b13Init(client.pilotoXR);
  $('gpu').hidden=true;
  if(client.b13GPU){
    client.pilotoXR=false;
    const get=canvas.getContext.bind(canvas);
    canvas.getContext=(type,options)=>get(type,{...options,alpha:true});
  }
  await new Engine(cfg).startGame({canvas,onProgress:(n,total)=>{
    if(ready||!total)return;
    $('bar').value=Math.min(100,Math.max($('bar').value,100*n/total));
    $('info').textContent=$('bar').value>=99?'Preparando os controles…':Math.floor($('bar').value)+'%  ·  Carregando o piloto';
  },onPrintError:msg=>{console.error(msg);if(/SCRIPT ERROR|Failed to load script|out of memory/i.test(msg))fail(msg)},
  onExit:()=>{if(!closed)fail('O motor encerrou inesperadamente.')}});
}
canvas.addEventListener('webglcontextlost',()=>fail('O navegador perdeu a conexão com a placa gráfica.'));
boot().catch(fail);

