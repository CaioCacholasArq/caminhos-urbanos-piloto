const cfg={"args": [], "canvasResizePolicy": 2, "emscriptenPoolSize": 8, "ensureCrossOriginIsolationHeaders": true, "executable": "piloto", "experimentalVK": true, "fileSizes": {"piloto.pck": 51665696, "piloto.wasm": 39514754}, "focusCanvas": true, "gdextensionLibs": [], "godotPoolSize": 4, "persistentPaths": []}, endpoint="https://script.google.com/macros/s/AKfycbwOTy3hC4saA7AoTzb3Zn2Z5wPi-dAxD-8jUAHuA6ahIcI2azFW_zBn7o-3NsZogu_X/exec";

'use strict';
const $=key=>document.getElementById(key),canvas=$('canvas'),format='CU/10.48/v1';
const client=window;
let ready=false,registration=null,heartbeat=null,closed=false,immersive=false;
let inFlight=null,lastAction=0,renewed=0,expired=false;
client.pilotoIOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
client.b13Touch=client.pilotoIOS||matchMedia('(pointer:coarse)').matches;

// O campo recebe o toque diretamente, inclusive após fechar o teclado no iOS.
// O valor só é lido pela pergunta atual, no mesmo fluxo de confirmação do painel.
let answerField=null;
client.pilotoCampo=(x,y,w,h)=>{
  const fresh=!answerField;
  if(fresh){
    const field=document.createElement('input');
    field.id='resposta-ios';
    field.type='text';
    field.maxLength=750;
    field.placeholder='Digite sua resposta';
    field.setAttribute('aria-label','Sua resposta');
    field.autocomplete='off';
    field.enterKeyHint='done';
    field.style.cssText='position:fixed;z-index:2;box-sizing:border-box;touch-action:manipulation;user-select:text;-webkit-user-select:text;background:#081924;color:#f2f8fa;caret-color:#69dec5;border:0;border-bottom:2px solid #69dec5;border-radius:6px;padding:0 9px;font:16px system-ui,sans-serif';
    field.addEventListener('keydown',e=>{
      if(e.key==='Enter'&&!e.isComposing){e.preventDefault();field.blur()}
    });
    for(const type of ['keydown','keyup','keypress','touchstart','touchmove','touchend','pointerdown','pointerup','click']){
      field.addEventListener(type,e=>e.stopPropagation());
    }
    answerField=field;
    canvas.after(field);
  }
  const rect=canvas.getBoundingClientRect();
  const height=Math.max(22,rect.height*h);
  Object.assign(answerField.style,{
    left:rect.left+x*rect.width+'px',top:rect.top+y*rect.height+'px',
    width:rect.width*w+'px',height:height+'px',fontSize:Math.max(16,height*.45)+'px'
  });
  if(fresh)answerField.focus({preventScroll:true});
};
client.pilotoTexto=()=>answerField?.value??'';
client.pilotoOcultarTeclado=()=>answerField?.blur();
client.pilotoFecharCampo=()=>{
  if(!answerField)return;
  answerField.remove();
  answerField=null;
};
client.pilotoBloqueado=false;
client.pilotoXR=false;
client.pilotoJanelaXR=false;
function setupWindowPointer(){
  // Em uma janela do visor, um gatilho pode gerar pointerup, click ou ambos.
  // A entrada no WebXR precisa ocorrer durante o próprio gesto do usuário.
  if(!client.PointerEvent)return;
  client.pilotoJanelaXR=client.pilotoXR||/OculusBrowser|Quest Browser/i.test(navigator.userAgent);
  if(!client.pilotoJanelaXR&&!client.pilotoIOS)return;
  let held=null,completed=null;
  function enabled(){
    return ready&&!immersive&&!document.hidden&&!client.pilotoBloqueado&&$('done').hidden;
  }
  function send(phase,e){
    const box=canvas.getBoundingClientRect();
    if(!box.width||!box.height)return;
    client.webAction('pointer',phase,(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);
  }
  function cancel(){
    if(held!==null)completed=performance.now();
    held=null;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!enabled()||e.isPrimary===false||e.button!==0)return;
    completed=null;
    held=e.pointerId;
    if(!client.pilotoIOS)canvas.focus();
    send('down',e);
  });
  addEventListener('pointerup',e=>{
    if(held===null||e.pointerId!==held||e.button!==0)return;
    cancel();
    if(enabled()){
      send('up',e);
      if(answerField&&e.cancelable)e.preventDefault();
    }
  },true);
  addEventListener('pointercancel',e=>{if(e.pointerId===held)cancel()},true);
  addEventListener('blur',cancel);
  document.addEventListener('visibilitychange',cancel);
  canvas.addEventListener('click',e=>{
    if(!enabled()||e.button!==0)return;
    if(completed!==null&&performance.now()-completed<700)return;
    const phase=held===null?'click':'up';
    cancel();
    send(phase,e);
  });
}
client.pilotoMousePreso=false;
let walking=false,entering=false,locking=false,mouseHint=0;
const fullScreen=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
const canLock=()=>ready&&walking&&!client.b13Touch&&!immersive&&!client.pilotoBloqueado&&
  !document.hidden&&$('done').hidden&&(fullScreen()||entering);
function clearMouseHint(){
  if(mouseHint){clearTimeout(mouseHint);mouseHint=0;$('screen-help').hidden=true}
}
function lockFailed(){
  locking=false;
  if(!canLock()||document.pointerLockElement===canvas)return;
  clearMouseHint();
  $('screen-help').textContent='Clique na cena para olhar com o mouse. Se o navegador bloquear a captura, arraste para olhar.';
  $('screen-help').hidden=false;
  mouseHint=setTimeout(clearMouseHint,5500);
}
function captureMouse(){
  if(!canLock()||locking||document.pointerLockElement||!canvas.requestPointerLock)return;
  locking=true;
  try{canvas.requestPointerLock()?.catch(lockFailed)}catch{lockFailed()}
}
function releaseMouse(){
  client.pilotoMousePreso=false;
  clearMouseHint();
  if(document.pointerLockElement===canvas)document.exitPointerLock();
}
client.pilotoCaminhada=value=>{
  walking=value;
  if(canLock())captureMouse();
  else releaseMouse();
};
document.addEventListener('pointerlockchange',()=>{
  locking=false;
  const lost=client.pilotoMousePreso;
  client.pilotoMousePreso=document.pointerLockElement===canvas;
  clearMouseHint();
  if(!canLock())releaseMouse();
  else if(lost&&!client.pilotoMousePreso)client.webAction?.('pause');
});
document.addEventListener('pointerlockerror',lockFailed);
canvas.addEventListener('pointerdown',e=>{
  if(e.button===0&&e.pointerType==='mouse')captureMouse();
});
addEventListener('blur',()=>{
  if(client.pilotoMousePreso){releaseMouse();client.webAction?.('pause')}
});
client.pilotoCamada=value=>{$('gpu').hidden=!value};
client.pilotoPronto=()=>{
  ready=true;$('wait').hidden=true;document.body.classList.add('active');canvas.focus();screenState();
};
function screenState(){
  const full=fullScreen();
  if(!canLock())releaseMouse();
  const label=full?'Sair da tela cheia':'Tela cheia',button=$('screen');
  button.hidden=!ready||immersive||!$('done').hidden||$('access').open;
  button.title=$('screen-label').textContent=label;
  button.setAttribute('aria-label',label);
  button.setAttribute('aria-pressed',String(full));
  button.querySelector('path').setAttribute('d',full?'M3 9h6V3m12 6h-6V3M9 21v-6H3m12 6v-6h6':'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6');
}
client.pilotoImersivo=value=>{immersive=value;screenState()};
for(const type of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(type,screenState);
client.pilotoTela=$('screen').onclick=async()=>{
  const root=document.documentElement;
  try{
    if(fullScreen())
      await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else{
      // A chamada de tela cheia consome a ativação do clique.
      entering=true;
      canvas.focus();
      captureMouse();
      await (root.requestFullscreen||root.webkitRequestFullscreen).call(root);
    }
    if(!mouseHint)$('screen-help').hidden=true;
  }catch{
    clearMouseHint();
    $('screen-help').textContent='O navegador não permitiu a tela cheia. Use a opção de ocultar a barra do navegador, se disponível.';
    $('screen-help').hidden=false;
    setTimeout(()=>$('screen-help').hidden=true,6500);
  }finally{entering=false;screenState();canvas.focus()}
};
client.pilotoSair=()=>{if(registration&&!closed)interrupt();location.href='./'};
const fail=err=>{
  if(!$('done').hidden)return;
  interrupt();ready=false;screenState();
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
    const staff=['login','logout'].includes(payload.action);
    const res=await fetch(endpoint,{method:'POST',body:JSON.stringify({format,consent:!staff,...payload}),credentials:'omit',
      keepalive,redirect:'follow',headers:{'Content-Type':'text/plain;charset=UTF-8'},referrerPolicy:'no-referrer',signal:control.signal});
    if(!res.ok)throw Error('Conexão');
    return await res.json();
  }finally{clearTimeout(timer)}
}
// A autorização só existe na memória desta aba. A reserva manual é validada no servidor.
(()=>{
  let ticket='',until=0,timer,attempt=0;
  const access=$('access'),pass=$('password');
  const close=()=>{
    pass.value='';
    if(access.open)access.close();
    client.pilotoBloqueado=false;screenState();canvas.focus();
  };
  client.pilotoAutorizado=()=>!!ticket&&Date.now()<until;
  client.pilotoTrancar=()=>{
    ++attempt;
    if(ticket)post({action:'logout',ticket},true).catch(()=>{});
    ticket='';until=0;clearTimeout(timer);
  };
  client.pilotoLogin=msg=>{
    client.pilotoBloqueado=true;
    $('login-error').textContent=msg;
    $('enter').disabled=false;pass.disabled=false;
    if(!access.open)access.showModal();
    screenState();pass.focus();
  };
  access.oncancel=$('cancel').onclick=e=>{
    e.preventDefault();client.pilotoTrancar();close();client.webAction('staff','cancel');
  };
  $('login').onsubmit=e=>{
    e.preventDefault();
    const pin=pass.value.replace(/\s/g,'');
    if(!/^[0-9]{20}$/.test(pin))return client.pilotoLogin('Confira os 20 números da senha.');
    pass.value='';pass.disabled=$('enter').disabled=true;
    $('login-error').textContent='Verificando a senha…';
    client.pilotoVerificar(pin);
  };
  client.pilotoVerificar=async password=>{
    const id=++attempt;
    let result;
    try{result=await post({action:'login',password})}catch{}
    if(id!==attempt)return;
    if(result?.ok===true&&/^[a-f0-9-]{72}$/.test(result.ticket)){
      ticket=result.ticket;until=Date.now()+14*60000;
      clearTimeout(timer);
      timer=setTimeout(()=>{client.pilotoTrancar();client.webAction('lock')},14*60000);
      if(access.open)close();
      client.webAction('staff','ok');
    }else{
      const msg=result?.reason==='wait'?'Muitas tentativas. Aguarde um minuto.':
        result?.reason==='denied'?'Senha incorreta. Tente novamente.':'Não foi possível verificar a senha. Confira a conexão.';
      if(access.open)client.pilotoLogin(msg);
      else client.webAction('staff',msg);
    }
  };
  client.pilotoReservar=async(token,choice)=>{
    client.pilotoLista='';
    if(choice!=='auto'&&!client.pilotoAutorizado()){client.pilotoLista='auth';return}
    if(closed){closed=false;expired=false;registration=null}
    inFlight={token,choice};
    try{
      const v=await post({action:'reserve',token,choice,...(choice==='auto'?{}:{ticket})});
      if(v.ok===true&&/^L\d{3}(?:C?-[AB])?$/.test(v.slot)){
        registration={token,choice:v.slot};inFlight=null;
        client.pilotoTrancar();
        lastAction=renewed=Date.now();
        clearInterval(heartbeat);
        heartbeat=setInterval(renew,30000);
        client.pilotoLista=v.slot;
      }else{inFlight=null;client.pilotoLista=v.reason||'error'}
    }catch{client.pilotoLista='error'}
  };
})();
client.pilotoTemVaga=()=>!!registration&&!closed;
client.pilotoAtividade=()=>{if(!closed&&registration)lastAction=Date.now()};
for(const type of ['pointerdown','keydown','wheel','input'])addEventListener(type,client.pilotoAtividade,{passive:true,capture:true});
let renewing=false;
function expireSession(){
  clearInterval(heartbeat);expired=true;
  client.webAction?.('expired');
  if(!closed)interrupt();
}
async function renew(){
  if(!registration||closed||renewing||(!immersive&&document.hidden))return;
  const now=Date.now();
  if(now-lastAction>=900000)return expireSession();
  if(now-renewed<180000||lastAction<=renewed)return;
  renewing=true;
  try{
    const res=await post({...registration,action:'heartbeat'});
    if(closed)return;
    if(res.ok)renewed=now;
    else if(res.reason==='expired')expireSession();
  }catch{}finally{renewing=false}
}
function interrupt(){
  const row=registration||inFlight;
  if(!row||closed)return;
  clearInterval(heartbeat);closed=true;
  post({...row,action:'finish',status:'interrompida'},true).catch(()=>{});
}
client.pilotoInterromper=interrupt;
addEventListener('pagehide',()=>{interrupt();client.pilotoTrancar()});
addEventListener('pageshow',e=>{
  if(e.persisted&&$('done').hidden){
    if(closed){expired=true;client.webAction?.('expired')}
    else client.webAction?.('lock');
  }
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)releaseMouse();
  if(document.hidden&&ready&&!closed)client.webAction?.('pause');
  if(!document.hidden)renew();
});
async function finishBook(status){
  $('again').hidden=true;
  $('reservation').textContent='Atualizando a vaga…';
  try{
    const r=await post({...registration,action:'finish',status},true);
    if(!r.ok||r.receipt!==registration.token)throw Error();
    $('reservation').textContent=(status==='interrompida'?'Sua vaga foi liberada.':'Sua participação foi registrada.')+' O envio dos arquivos é opcional.';
  }catch{
    $('reservation').textContent='Não foi possível confirmar a atualização da vaga. Tente novamente e guarde o ZIP.';
    $('again').hidden=false;$('again').onclick=()=>finishBook(status);
  }
}
client.pilotoFinalizar=status=>{
  if(closed)return;
  closed=true;clearInterval(heartbeat);
  if(registration)finishBook(status);
};
client.pilotoResultados=(code,token,status,b64,json)=>{
  client.pilotoFinalizar(status);client.pilotoBloqueado=true;
  document.body.classList.remove('active');
  $('wait').hidden=true;$('done').hidden=false;screenState();$('state').focus();
  const files=JSON.parse(json),demo=!registration;
  $('kind').textContent=(demo?'DEMONSTRAÇÃO':'PESQUISA')+'   /   '+code;
  $('state').textContent=status==='concluida'?'Sessão concluída':'Sessão interrompida';
  $('receipt').textContent=token;
  $('research').hidden=demo;
  if(demo)$('reservation').textContent='Teste local, sem reserva de vaga ou envio automático.';
  else if(expired)$('state').textContent='Sessão interrompida por inatividade';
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
  setupWindowPointer();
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

