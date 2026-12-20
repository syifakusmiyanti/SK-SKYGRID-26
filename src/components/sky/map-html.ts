/**
 * Peta Leaflet (dipakai di WebView / iframe).
 * Perintah dari React Native masuk lewat window.__cmd(obj),
 * event ke React Native keluar lewat postMessage (lihat send()).
 */
export const MAP_HTML = `<!DOCTYPE html>
<html><head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"/>
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"/>
<style>
  html,body,#map{margin:0;padding:0;height:100%;width:100%;background:#060B08;}
  .leaflet-container{background:#060B08;font-family:sans-serif}
  .vtx{width:20px;height:20px;border-radius:50%;background:#B8F55B;border:3px solid #0A1408;box-shadow:0 0 0 2px #B8F55B,0 2px 8px rgba(0,0,0,.6);}
  .vtx.first{width:26px;height:26px;margin:-3px 0 0 -3px;background:#fff;box-shadow:0 0 0 3px #B8F55B,0 2px 8px rgba(0,0,0,.6);}
  .flow{stroke-dasharray:10 8;animation:dash 1s linear infinite;}
  @keyframes dash{to{stroke-dashoffset:-18}}
  .pin{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;
       font:700 12px sans-serif;color:#0A1408;border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.6)}
  .me{width:16px;height:16px;border-radius:50%;background:#5AB0FF;border:3px solid #fff;box-shadow:0 0 0 0 rgba(90,176,255,.7);animation:pulse 1.8s infinite}
  @keyframes pulse{70%{box-shadow:0 0 0 18px rgba(90,176,255,0)}100%{box-shadow:0 0 0 0 rgba(90,176,255,0)}}
  .drn{filter:drop-shadow(0 3px 6px rgba(0,0,0,.7))}
</style>
</head><body>
<div id="map"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>
(function(){
  function send(o){
    var s = JSON.stringify(o);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
    else window.parent.postMessage(s, '*');
  }

  var map = L.map('map',{zoomControl:false,attributionControl:false,maxZoom:21}).setView([-7.7956,110.3695],17);
  var layers = {
    sat: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19}),
    dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',{maxZoom:21,maxNativeZoom:19,subdomains:'abcd'}),
    street: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19})
  };
  var cur = layers.sat.addTo(map);

  var drawMode=false, verts=[], markers=[], poly=null;
  var pathLayer=L.layerGroup().addTo(map);
  var me=null, sim=null, simRaf=null;

  function vIcon(first){ return L.divIcon({className:'',html:'<div class="vtx'+(first?' first':'')+'"></div>',iconSize:[20,20],iconAnchor:[10,10]}); }
  function pin(color,txt){ return L.divIcon({className:'',html:'<div class="pin" style="background:'+color+'">'+txt+'</div>',iconSize:[26,26],iconAnchor:[13,13]}); }

  function emit(){ send({type:'polygon',points:verts.map(function(v){return [v[0],v[1]];})}); }

  function drawPoly(){
    if(poly){ map.removeLayer(poly); poly=null; }
    if(verts.length>=3){
      poly = L.polygon(verts,{color:'#B8F55B',weight:2.5,fillColor:'#B8F55B',fillOpacity:.14,interactive:false}).addTo(map);
    } else if(verts.length===2){
      poly = L.polyline(verts,{color:'#B8F55B',weight:2.5,dashArray:'6 6',interactive:false}).addTo(map);
    }
  }

  function redraw(){
    markers.forEach(function(m){ map.removeLayer(m); }); markers=[];
    verts.forEach(function(v,i){
      var m = L.marker(v,{draggable:true,icon:vIcon(i===0)}).addTo(map);
      m.on('drag',function(e){ verts[i]=[e.latlng.lat,e.latlng.lng]; drawPoly(); });
      m.on('dragend',emit);
      markers.push(m);
    });
    drawPoly();
  }

  map.on('click',function(e){
    if(!drawMode) return;
    verts.push([e.latlng.lat,e.latlng.lng]);
    redraw(); emit();
  });

  function fit(){
    if(verts.length>0){
      map.fitBounds(L.latLngBounds(verts),{paddingTopLeft:[40,120],paddingBottomRight:[60,330],maxZoom:19});
    }
  }

  function stopSim(){ if(simRaf) cancelAnimationFrame(simRaf); simRaf=null; if(sim){ map.removeLayer(sim); sim=null; } }

  function simulate(points,dur){
    stopSim();
    if(!points || points.length<2) return;
    var cum=[0];
    for(var i=1;i<points.length;i++) cum.push(cum[i-1]+map.distance(points[i-1],points[i]));
    var total=cum[cum.length-1];
    var svg='<svg class="drn" width="34" height="34" viewBox="0 0 100 100"><g fill="none" stroke="#B8F55B" stroke-width="6"><circle cx="22" cy="22" r="15"/><circle cx="78" cy="22" r="15"/><circle cx="22" cy="78" r="15"/><circle cx="78" cy="78" r="15"/></g><path d="M30 30L70 70M70 30L30 70" stroke="#fff" stroke-width="7" stroke-linecap="round"/><rect x="36" y="36" width="28" height="28" rx="9" fill="#B8F55B"/></svg>';
    sim=L.marker(points[0],{icon:L.divIcon({className:'',html:svg,iconSize:[34,34],iconAnchor:[17,17]}),interactive:false,zIndexOffset:1000}).addTo(map);
    var t0=null;
    function frame(ts){
      if(!t0) t0=ts;
      var k=Math.min(1,(ts-t0)/dur), d=k*total, j=1;
      while(j<cum.length-1 && cum[j]<d) j++;
      var seg=cum[j]-cum[j-1] || 1, f=(d-cum[j-1])/seg;
      var a=points[j-1], b=points[j];
      sim.setLatLng([a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f]);
      if(k<1) simRaf=requestAnimationFrame(frame);
      else { simRaf=null; send({type:'simdone'}); setTimeout(stopSim,800); }
    }
    simRaf=requestAnimationFrame(frame);
  }

  window.__cmd = function(c){
    switch(c.cmd){
      case 'mode': drawMode=!!c.draw; map.getContainer().style.cursor=drawMode?'crosshair':''; break;
      case 'polygon': verts=(c.points||[]).map(function(p){return [p[0],p[1]];}); redraw(); fit(); break;
      case 'path':
        pathLayer.clearLayers();
        var pts=c.points||[];
        if(pts.length>1){
          L.polyline(pts,{color:'#38BDF8',weight:3.5,className:'flow',interactive:false}).addTo(pathLayer);
          if(c.showPoints) pts.forEach(function(p){ L.circleMarker(p,{radius:3.5,color:'#fff',weight:1.5,fillColor:'#38BDF8',fillOpacity:1,interactive:false}).addTo(pathLayer); });
          L.marker(pts[0],{icon:pin('#B8F55B','S'),interactive:false}).addTo(pathLayer);
          L.marker(pts[pts.length-1],{icon:pin('#FF5C5C','E'),interactive:false}).addTo(pathLayer);
        }
        break;
      case 'layer':
        map.removeLayer(cur); cur=layers[c.value]||layers.sat; cur.addTo(map); cur.bringToBack(); break;
      case 'fly':
        map.flyTo([c.lat,c.lng],c.zoom||18,{duration:1.1});
        if(c.user){
          if(me) map.removeLayer(me);
          me=L.marker([c.lat,c.lng],{icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[16,16],iconAnchor:[8,8]}),interactive:false}).addTo(map);
        }
        break;
      case 'fit': fit(); break;
      case 'undo': verts.pop(); redraw(); emit(); break;
      case 'clear': verts=[]; redraw(); pathLayer.clearLayers(); stopSim(); emit(); break;
      case 'simulate': simulate(c.points, c.durationMs||9000); break;
      case 'stopsim': stopSim(); break;
    }
  };

  send({type:'ready'});
})();
</script>
</body></html>`;
