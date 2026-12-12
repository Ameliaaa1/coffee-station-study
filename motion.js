'use strict';
// Station illustrations use dimensionless coordinates. Only the source frames
// and the cited component pages are evidence of a control's exact position.
function stationDrawing(canvas, machine, front, control = '', progress = 0, action = '', side = '') {
  const c = canvas.getContext('2d');
  const id = Number(machine);
  const slug = control.split('.').pop();
  const metal = ['#a0a3a1','#f3f3ef','#c8caca','#f7f8f7','#959997'];
  const dark = ['#151719','#494b4b','#1b1c1e','#333637','#101213'];
  const white = ['#d6d6d2','#fff','#edece8'];
  const wood = ['#9c6236','#dbac78','#a96d3d'];
  const active = '#bd5823';
  const tau = 2*Math.PI;
  const phase = Math.sin(Math.PI*progress);
  const delta = action==='remove_part'||action==='unlock_portafilter'?progress:1-progress;
  const targets = new Map();
  const selected = x => id!==4 || (side!=='l' && side!=='r') || (x<320)===(side==='l');
  function paint(fill,x,w){
    if (!Array.isArray(fill)) return fill;
    const g=c.createLinearGradient(x,0,x+w,0);
    fill.forEach((s,i)=>g.addColorStop(i/(fill.length-1),s));
    return g;
  }
  function box(x,y,w,h,fill,r=1,stroke='#505354'){
    c.beginPath();c.roundRect(x,y,w,h,r);
    c.fillStyle=paint(fill,x,w);c.fill();
    if(stroke){c.lineWidth=.9;c.strokeStyle=stroke;c.stroke();}
  }
  function poly(points,fill,stroke='#55595a'){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
    c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=.9;c.stroke();}
  }
  function dot(x,y,r,fill,stroke='#343537'){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=paint(fill,x-r,2*r);c.fill();
    if(stroke){c.lineWidth=1;c.strokeStyle=stroke;c.stroke();}
  }
  function line(x,y,u,v,width=1,color='#373b3b'){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineCap='round';c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function mark(keys,x,y){
    for(const key of keys.split(' ')){
      if(!targets.has(key))targets.set(key,[]);
      if(selected(x))targets.get(key).push([x,y]);
    }
  }
  function gauge(x,y,r){
    dot(x,y,r+3,metal);dot(x,y,r,'#fffefa');
    for(let i=0;i<=24;i++){
      const a=.76*Math.PI+i*1.48*Math.PI/24;
      const t=i%4?0.82:0.7;
      line(x+r*t*Math.cos(a),y+r*t*Math.sin(a),x+r*.92*Math.cos(a),y+r*.92*Math.sin(a),.8);
    }
    dot(x,y,2.6,'#343638');
    mark('pressure_gauge group_gauge factory_gauge',x,y);
  }
  function knob(x,y,key){
    dot(x+2,y-2,14,metal);dot(x,y,13,dark);dot(x-1,y+1,9,'#222629');
    const a=key===slug&&selected(x)?phase*1.1:0;
    line(x,y,x+7*Math.sin(a),y-7*Math.cos(a),1.7,'#ebebe6');mark(key,x,y);
  }
  function tap(x,y,w=14,key='power_button'){
    box(x-w/2,y-7,w,14,key===slug&&selected(x)&&phase>.3?'#f8c27e':white,2);dot(x,y,1.8,'#515757',null);mark(key,x,y);
  }
  function wand(x,y,d=1){
    const swing=slug==='steam_wand'&&selected(x)&&action==='reposition_part'?phase*18:0;
    const end=x+d*(24+swing);
    for(const [w,col] of [[6,'#484c4b'],[3.6,'#d0d3cf'],[1,'#fff']]){
      line(x,y,x+9*d,y+19,w,col);line(x+9*d,y+19,end,y+68,w,col);
    }
    dot(x,y,6,metal);line(end,y+66,end+d*2,y+72,5);
    mark('steam_wand steam_tip',end,y+65);
  }
  function group(x,y,w=50){
    box(x-w/2,y,w,14,metal,4);box(x-w*.4,y+13,w*.8,8,dark,2);
    const turn=slug==='portafilter'&&selected(x)&&action.includes('lock')?delta:0;
    const px=x-50+turn*36,py=y+54+turn*18;
    line(x,y+20,px,py,11,'#565755');line(x-6,y+25,px,py,12,'#1a1c1d');
    line(x-8,y+23,px,py-3,2,'#555859');
    mark('coffee_basket portafilter convertible_spout',x,y+19);
  }
  function tray(x,y,w){
    box(x+12,y+16,16,16,dark,3);box(x+w-28,y+16,16,16,dark,3);
    box(x,y,w,22,metal,2);
    for(let a=x+4;a<x+w-4;a+=6)line(a,y+1,a+1,y+6,1.7,'#575b5c');
    mark('drip_tray drip_grid tray_grille',x+w/2,y+9);
  }
  function body(x,y,w,h,fill=metal){
    const dx=front?0:29, dy=front?0:-24;
    poly([[x,y],[x+dx,y+dy],[x+w+dx,y+dy],[x+w,y]],'#c3c6c5');
    poly([[x+w,y],[x+w+dx,y+dy],[x+w+dx,y+h+dy],[x+w,y+h]],'#74797a');
    box(x,y,w,h,fill,4);
  }
  function screen(x,y,w,h){
    box(x,y,w,h,'#1c252b',4);
    for(let n=0;n<3;n++){
      const a=x+w*(n+1)/4;
      box(a-6,y+h*.33,12,h*.29,'#cdd9df',2,null);
      line(a-6,y+h*.71,a+6,y+h*.71,1.3,'#f3f4f0');
    }
    mark('display touchscreen brew_size_touch brew_touch milk_temperature_touch milk_texture_touch milk_touch settings_touch',x+w/2,y+h/2);
  }
  c.setTransform(canvas.width/640,0,0,canvas.height/360,0,0);
  c.fillStyle='#f3f3f1';c.fillRect(0,0,640,360);
  c.fillStyle='#e5e5e2';c.fillRect(0,293,640,67);
  c.beginPath();c.ellipse(323,303,208,14,0,0,tau);c.fillStyle='#d2d2ce';c.fill();
  c.save();
  if(front){c.translate(320,174);c.scale(1.13,1.13);c.translate(-320,-174);}
  else {c.transform(1,.032,0,1,-12,-9);}
  if(id===4){
    body(115,74,405,177);box(116,119,402,132,['#818581','#a6aaa6','#777e7d'],2);
    for(let n=0;n<16;n++)line(135+22*n,74,156+22*n,54,1.1,'#848985');
    for(const y of [38,48,58]){
      line(145,y,550,y,2.1);line(115,y+24,145,y,2);line(520,y+24,550,y,2);
    }
    box(109,58,8,126,dark);box(519,57,10,119,dark);
    box(110,81,411,65,metal,2);
    gauge(313,120,18);
    for(const x of [231,392]){
      box(x-41,92,82,26,'#212425',2);
      ['single_short','single_long','double_short','double_long','continuous_program'].forEach((k,i)=>{
        const a=x-31+i*15.5;tap(a,105,12,k);
        line(a-3,110,a+3,110,1.5,i===4?'#bc4840':'#40565e');
      });
      tap(x+29,134,14,'manual_override_switch');group(x,146,65);
    }
    box(175,92,13,19,'#78291f');mark('main_switch',181,101);
    tap(346,134,15,'hot_water_switch');line(316,148,316,193,7,'#495150');
    line(316,148,316,192,3,'#d5d5d0');mark('hot_water_outlet',316,193);
    for(const [x,d] of [[144,-1],[487,1]]){knob(x,116,'steam_knob');wand(x,149,d);}
    box(450,164,19,51,metal,8);box(456,170,7,38,'#535f5c',3);mark('water_level',460,190);
    tray(109,252,413);
    for(let j=0;j<4;j++)line(110+j*2,245-j*5,516+j*2,245-j*5,2,'#d0d2d0');
    box(111,272,406,9,metal);
    for(const x of [132,482])box(x,281,13,23,metal,2);
  } else if(id<=6){
    const integrated=id<=3;
    body(180,integrated?88:62,280,186,id===6?white:metal);
    if(integrated){
      poly([[204,40],[300,40],[285,88],[219,88]],'#70706a');
      box(201,34,102,9,dark,4);mark('hopper',250,55);
      box(202,161,75,56,dark,6);box(219,204,40,12,metal,4);
      if(id===3)screen(250,99,148,51);
      else{gauge(315,123,20);knob(249,124,'grind_amount');tap(207,123);
        if(id===1){
          ['program_button','single_button','double_button'].forEach((k,i)=>tap(357+i*31,124,19,k));
        }else{
          tap(355,124,17,'ok_button');knob(406,124,'mode_dial');
        }}
      group(357,161);if(id===1)knob(451,138,'steam_water_dial');
      if(id===2){line(180,127,160,194,11);mark('tamp_lever',161,193);}
    }else{
      knob(211,104,'steam_knob');knob(428,104,'steam_knob');group(321,145,75);
      const k=id===5?'flow_paddle':'brew_paddle';
      box(278+(slug===k?phase*13:0),96,83,14,id===5?wood:dark,6);mark(k,320,103);
      if(id===5){gauge(321,133,12);line(355,158,389,195,6);dot(389,195,9,wood);mark('brew_lever',389,195);mark('lcc_buttons',213,220);dot(213,220,15,dark);}
      else {gauge(226,176,15);gauge(413,176,15);}
    }
    wand(432,165);tray(175,268,291);
  } else if(id<=12){
    const pods=id>=10,w=pods?142:215,x=320-w/2;
    body(x,59,w,220,id===8||id===9?metal:dark);
    box(x+12,154,w-24,109,'#252729',5);
    if(pods){
      box(x-48,85,48,187,['#d3dfdf','#f2f6f6','#b2c3c6'],6);mark('water_tank',x-26,168);
      const up=slug.includes('lever')||slug==='handle'?phase*22:0;
      box(x+4,63-up,w-8,64,id===11?metal:dark,id===10?4:26);
      box(x+16,66-up,w-32,10,metal,4);
      mark('capsule_lever head_lever handle',320,72-up);
      if(id===10){tap(281,98,20,'espresso_button');tap(359,98,20,'lungo_button');}
      if(id===11){dot(320,93,13,'#d6dcd7');dot(320,93,9,dark);mark('status_ring coffee_button',320,93);}
      if(id===12){screen(282,86,76,30);mark('pod_chamber pod_holder',320,132);}
      mark('capsule_chamber',320,126);box(300,130,40,29,metal,4);mark('coffee_outlet',320,159);
    }else{
      box(x+3,70,w-6,67,dark,4);
      if(id===8){screen(268,74,105,58);for(let n=1;n<4;n++){tap(248,68+n*17,18,'softkey_left_'+n);tap(394,68+n*17,18,'softkey_right_'+n);}}
      if(id===9){knob(320,105,'strength_dial');tap(267,104,18,'single_short');tap(372,104,18,'single_long');wand(235,166,-1);}
      if(id===7){['power_button','drink_espresso','drink_coffee','drink_latte_macchiato','drink_hot_water','aroma_icon','start_stop'].forEach((k,i)=>tap(233+i*29,98,18,k));box(231,150,47,76,white,11);mark('lattego',255,186);}
      box(288,145,64,58,metal,7);mark('coffee_spout',320,194);mark('hopper',320,52);
    }
    tray(x-4,264,w+8);mark('cup_support',320,264);
  }else if(id<=15){
    const robot=id===14,pavoni=id===15;
    const force=slug.includes('lever')?(action==='pull_lever'?1-progress:progress):.35;
    const shade=robot?['#648e84','#abd4c7','#78a7a1']:pavoni?metal:dark;
    tray(191,275,258);
    if(pavoni){box(211,85,110,190,metal,24);box(244,65,44,26,dark,10);mark('boiler_cap',266,75);mark('boiler',256,168);knob(222,119,'steam_knob');wand(224,149,-1);tap(217,281,18,'power_switch');}
    else if(robot){for(const x of [246,392])box(x,106,13,175,shade,5);}
    else line(242,274,319,76,24,'#2d2f31');
    const x=pavoni?361:320;
    box(x-40,90,80,76,shade,robot?28:8);group(x,162,74);mark('brew_chamber piston plunger',x,134);
    const levers=robot?[-1,1]:[1];
    for(const d of levers){
      const a=(force*1.28-.66),u=x+d*153*Math.cos(a),v=108+129*Math.sin(a);
      line(x,108,u,v,11,robot?'#727c7a':'#46433f');
      line(x,106,u,v-2,4,'#c5c7c6');
      line(u-d*34*Math.cos(a),v-30*Math.sin(a),u,v,15,id===13?'#b98654':'#333638');mark('lever lever_arms',u,v);
    }
    dot(x,108,9,metal);
    if(!pavoni){line(x-24,123,x-64,98,4);gauge(x-66,93,16);}
  }else{
    const modern=id===18;
    body(186,74,260,204,modern?dark:metal);
    box(284,151,152,120,'#343636',4);
    box(189,80,83,137,modern?dark:['#b2c5c6','#e9efee','#9cabad'],4);
    mark('water_tank',226,148);mark('tank_lid water_lid',226,76);
    box(285,86,151,65,dark,7);mark('brew_basket batch_basket single_basket brew_filter paper_filter',362,118);mark('brew_lid basket_lid',360,85);
    if(id===16){
      tap(210,252,23,'power_switch');tap(247,252,23,'volume_selector');line(219,71,353,71,8);mark('outlet_arm',335,71);
    }else{
      screen(193,92,70,42);knob(226,179,id===17?'select_dial':'dial');tap(227,217,22,'start_cancel');
    }
    const off=slug.includes('carafe')&&action==='remove_part'?progress*40:0;
    box(391+off,185,36,63,dark,13);box(398+off,193,21,46,'#464c4d',8);
    box(308+off,182,95,82,id===16?['#848383','#dededc','#9aa5a5']:modern?dark:metal,13);
    box(306+off,171,99,15,dark,4);mark('carafe thermal_carafe',356+off,224);mark('carafe_lid',356+off,179);tray(180,274,274);
  }
  const points=targets.get(slug)||[];
  for(const [x,y] of points){
    c.beginPath();c.arc(x,y,17+phase*4,0,tau);c.lineWidth=3;c.strokeStyle=active;c.stroke();
    dot(x,y,4,active,'#fff');
  }
  c.restore();
  return points.length>0;
}
