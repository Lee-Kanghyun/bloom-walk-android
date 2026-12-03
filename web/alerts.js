// Only bundled app content has access to this bridge. The Android service owns the walk.
export function walkingAlerts(ui){
  let enabled=false,pos=null,recenter=false;
  function sync(){
    const {selected,radius}=ui.settings();
    BloomWalk.configure(JSON.stringify([...selected]),radius);
  }
  function state(){
    const info=JSON.parse(BloomWalk.state());
    enabled=info.running;
    document.getElementById('walk-action').textContent=enabled?'산책 종료':'산책 시작';
    ui.state(enabled,info.message);
    if(info.lat!=null){
      pos={lat:info.lat,lng:info.lng};
      if(recenter){recenter=false;ui.center(pos)}
    }
    ui.position(pos,enabled);
  }
  window.addEventListener('walkstate',state);
  window.addEventListener('walkmessage',e=>ui.toast(e.detail));
  sync();
  queueMicrotask(state);
  const control={
    get enabled(){return enabled},get pos(){return pos},
    toggle(){
      if(enabled){BloomWalk.stop();return}
      if(!ui.settings().selected.size){ui.toast('먼저 모종을 한 종류 이상 선택해 주세요.');return}
      sync();recenter=true;BloomWalk.start();
    },
    locate(){recenter=true;BloomWalk.locate()},
    settingsChanged(){sync();state()},check(){}
  };
  document.getElementById('walk-action').onclick=()=>control.toggle();
  return control;
}
