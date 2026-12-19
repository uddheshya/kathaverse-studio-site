const W = 960, H = 540;
const palettes = {
  stylized: ['#78bde3', '#ffd4a2', '#647da4', '#447b69'],
  cinematic: ['#345477', '#efb794', '#394f68', '#375d60'],
  fairytale: ['#997fd0', '#ffd0b0', '#73639d', '#668f78'],
  anime: ['#629be8', '#ffc69f', '#4b5d91', '#367b68'],
};
const coats = ['#d96754', '#527fca', '#9a6dc2', '#cf9841', '#378e85', '#c05b83'];
const skins = ['#d79874', '#e8b794', '#a96f52', '#eac3a1', '#bb805f', '#d49e80'];
const hairs = ['#34283a', '#54362e', '#282039', '#754336'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rand(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function ellipse(c, x, y, rx, ry, fill) {
  c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
}
function polygon(c, points, fill) {
  c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath(); c.fillStyle = fill; c.fill();
}
function outlinedPolygon(c, points, fill, ink = '#292744', width = 3) {
  polygon(c, points, fill);
  stroke(c, [...points, points[0]], ink, width);
}
function outlinedEllipse(c, x, y, rx, ry, fill, ink = '#292744', width = 3) {
  ellipse(c, x, y, rx, ry, fill);
  c.beginPath(); c.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, Math.PI * 2);
  c.strokeStyle = ink; c.lineWidth = width; c.stroke();
}
function stroke(c, points, color, width) {
  c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
function rect(c, x, y, w, h, fill, radius = 0) {
  c.beginPath(); c.roundRect(x, y, w, h, radius); c.fillStyle = fill; c.fill();
}
function gradient(c, x, y, x2, y2, colors) {
  const g = c.createLinearGradient(x, y, x2, y2);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color)); return g;
}
function shade(c, color, x, y, w, h) {
  return gradient(c, x, y, x + w, y + h, ['#ffffff88', color, '#22233b99']);
}
function hills(c, fill, base, amplitude, seed) {
  const pts = [[-30, H]];
  for (let x = -30, i = 0; x <= W + 45; x += 35, i++)
    pts.push([x, base - amplitude * (.25 + .55 * rand(seed + i) + .2 * Math.sin(i * .6))]);
  pts.push([W + 45, H]); polygon(c, pts, fill);
}
function tree(c, x, y, size, tint = '#438269') {
  rect(c, x - size * .06, y - size * .64, size * .12, size * .64, '#77533b', 3);
  ellipse(c, x, y - size * .7, size * .34, size * .41, shade(c, tint, x-size/3, y-size, size*.66, size*.7));
  ellipse(c, x - size * .13, y - size * .8, size * .2, size * .22, '#b5e29a55');
}
function building(c, x, bottom, w, h, seed, castle = false, night = false) {
  const base = castle ? '#84729f' : (seed % 2 ? '#425a74' : '#536980');
  rect(c, x, bottom - h, w, h, shade(c, base, x, bottom-h, w, h), 2);
  if (castle) polygon(c, [[x-5,bottom-h],[x+w/2,bottom-h-30],[x+w+5,bottom-h]], '#64456f');
  else rect(c, x + w*.15, bottom-h-5, w*.7, 5, '#33475e', 1);
  for (let a = 0; a < Math.max(1, Math.floor(w / 13)); a++) {
    for (let b = 0; b < Math.floor(h / 17) - 1; b++) {
      const lit = rand(seed + a * 19 + b * 7) > (night ? .28 : .65);
      rect(c, x + 6 + a * 13, bottom - h + 11 + b * 17, 5, 7, lit ? '#ffe2a0' : '#b4d5e555', 1);
    }
  }
}
function interior(c, p, time) {
  rect(c, 0, 0, W, H, gradient(c, 0, 0, W, H, ['#565270', p[1], '#796978']));
  rect(c, 0, 348, W, 192, gradient(c, 0, 348, 0, H, ['#927f82', '#493d54']));
  for (let x = -800; x <= 1800; x += 100) stroke(c, [[480,348],[x,540]], '#ffffff20', 2);
  for (const y of [370, 401, 443, 501]) stroke(c, [[0,y],[W,y]], '#322d4940', 2);
  rect(c, 64, 55, 235, 190, '#413b55', 9);
  rect(c, 74, 65, 215, 170, gradient(c, 0, 65, 0, 235, [p[0], p[1]]), 4);
  ellipse(c, 244, 104, 23, 23, '#ffe4a9');
  stroke(c, [[181,65],[181,235]], '#55475a', 7); stroke(c, [[74,150],[289,150]], '#55475a', 7);
  rect(c, 48, 240, 266, 12, '#68546a', 3);
  rect(c, 640, 63, 220, 13, '#634c5c', 4);
  for (let i = 0; i < 9; i++) rect(c, 655+i*20, 76-(24+rand(i)*15), 15, 24+rand(i)*15, coats[i%6], 2);
  const light = c.createRadialGradient(190, 150, 10, 190, 150, 330);
  light.addColorStop(0, '#fff1b745'); light.addColorStop(1, '#fff1b700'); rect(c, 0, 0, W, H, light);
}
function staircase(c, time, night) {
  const x0 = 54, baseY = 452, tread = 47, rise = 12, count = 18, endX = x0 + tread * count;
  // Stairwell wall and landing give this setting its own geography.
  rect(c, 0, 0, W, H, gradient(c, 0, 0, W, H, night ? ['#20243b','#51425b','#39384b'] : ['#899ab0','#d9c7bd','#827d8a']));
  rect(c, 0, 395, W, 145, gradient(c, 0, 395, 0, H, ['#676578','#302f43']));
  rect(c, 672, 86, 198, 176, '#4a5265', 8);
  rect(c, 682, 96, 178, 156, gradient(c, 0, 96, 0, 252, night ? ['#565e83','#9c8eaa'] : ['#a8d6dd','#f5d2aa']), 3);
  stroke(c, [[771,96],[771,252]], '#515267', 6); stroke(c, [[682,174],[860,174]], '#515267', 6);
  const stairPoints = [[x0, baseY]];
  for (let i = 0; i < count; i++) stairPoints.push([x0 + (i+1)*tread, baseY - i*rise], [x0 + (i+1)*tread, baseY - (i+1)*rise]);
  stairPoints.push([endX, H], [x0, H]); polygon(c, stairPoints, gradient(c, x0, 250, endX, 520, ['#6e6b7d','#35364a','#24283b']));
  for (let i = 0; i < count; i++) {
    const x = x0 + i*tread, y = baseY - i*rise;
    stroke(c, [[x,y],[x+tread,y]], i%2 ? '#e4d3c088' : '#fff0d5a8', 3.2);
    stroke(c, [[x+tread,y],[x+tread,y-rise]], '#26283d99', 2.5);
  }
  // Handrail follows the stairs and subtly shifts with the animated light.
  stroke(c, [[x0+8,baseY-66],[endX-8,baseY-count*rise-66]], '#292b40', 12);
  stroke(c, [[x0+8,baseY-70],[endX-8,baseY-count*rise-70]], '#c8b69d', 5);
  for (let i=0;i<=count;i+=2) {
    const x=x0+i*tread, y=baseY-i*rise-68;
    stroke(c, [[x,y],[x,baseY-i*rise-13]], '#b9a98f', 3);
  }
  const light = c.createRadialGradient(742,112,10,742,112,260);
  light.addColorStop(0, night ? '#e6c3ff24' : '#fff0cc55'); light.addColorStop(1,'#ffffff00');
  rect(c,520,0,440,400,light);
  if (time) stroke(c, [[670,80+Math.sin(time*.8)*4],[876,80+Math.sin(time*.8)*4]], '#ffffff18', 2);
}
function ladderScene(c, time, night) {
  rect(c,0,0,W,H,gradient(c,0,0,W,H,night?['#151b2e','#4a4053','#252b3a']:['#7c8fa4','#c6c1bb','#665f69']));
  rect(c,0,410,W,130,gradient(c,0,410,0,H,['#666577','#2d3041']));
  rect(c,730,68,160,186,'#4a5062',7); rect(c,740,78,140,166,gradient(c,0,78,0,244,night?['#454b72','#8c7792']:['#9bd1dd','#ffdfa9']),3);
  stroke(c,[[810,78],[810,244]],'#505467',5); stroke(c,[[740,160],[880,160]],'#505467',5);
  stroke(c,[[404,470],[430,104]],'#2b2e41',18); stroke(c,[[536,470],[510,104]],'#2b2e41',18);
  stroke(c,[[404,470],[430,104]],'#b6a98f',10); stroke(c,[[536,470],[510,104]],'#d1c1a0',10);
  for(let y=132;y<470;y+=32) stroke(c,[[424+(470-y)*.055,y],[522-(470-y)*.055,y]],'#d9c8a4',7);
  const glow=c.createRadialGradient(790,100,8,790,100,230);
  glow.addColorStop(0,night?'#d2bbff20':'#fff0c944'); glow.addColorStop(1,'#ffffff00'); rect(c,570,0,390,360,glow);
  if(time) stroke(c,[[365,108+Math.sin(time)*3],[574,108+Math.sin(time)*3]],'#ffffff1a',2);
}
function animeAtmosphere(c, plan, time, seed) {
  c.save();
  const glow = c.createRadialGradient(W*.74,H*.25,8,W*.74,H*.25,340);
  glow.addColorStop(0, plan.night ? '#bdc8ff22' : '#fff2bd45'); glow.addColorStop(1,'#ffffff00');
  c.globalCompositeOperation = 'screen'; rect(c,0,0,W,H,glow); c.globalCompositeOperation = 'source-over';
  if (!plan.night && plan.environment !== 'space' && !plan.rain) {
    for (let i=0;i<5;i++) {
      const x = ((i*250 + time*(5+i%3*2)) % (W+260))-130;
      const y = 42 + i%3*36;
      c.globalAlpha = .20;
      ellipse(c,x,y,30,9,'#fff8e9'); ellipse(c,x+18,y-5,25,13,'#fff8e9'); ellipse(c,x+38,y,28,9,'#fff8e9');
    }
  }
  c.globalAlpha = .62;
  for (let i=0;i<22;i++) {
    const x = (rand(seed+i*13)*W + time*(i%2 ? 7 : -4))%(W+10);
    const y = 65+rand(seed+i*13+3)*420;
    const pulse = .7+.3*Math.sin(time*2+i);
    if (i%3===0) {
      c.save(); c.translate(x,y); c.rotate(time*.55+i); c.beginPath(); c.ellipse(0,0,3.4,1.4,0,0,Math.PI*2);
      c.fillStyle = plan.environment === 'snow' ? '#ffffff' : '#ffe2a0'; c.fill(); c.restore();
    } else ellipse(c,x,y,1.1*pulse,1.1*pulse,'#fff6d9');
  }
  const vignette = c.createRadialGradient(W/2,H/2,170,W/2,H/2,590);
  vignette.addColorStop(0,'#ffffff00'); vignette.addColorStop(1,'#11132b26');
  rect(c,0,0,W,H,vignette); c.restore();
}
export function drawEnvironment(c, plan, style, time, seed) {
  const p = palettes[style] || palettes.stylized;
  if (plan.environment === 'interior') { interior(c, p, time); if(style==='anime') animeAtmosphere(c,plan,time,seed); return; }
  if (plan.environment === 'stairs') {
    staircase(c, time, plan.night);
    if(style==='anime') animeAtmosphere(c,plan,time,seed);
    return;
  }
  if (plan.environment === 'ladder') {
    ladderScene(c,time,plan.night);
    if(style==='anime') animeAtmosphere(c,plan,time,seed);
    return;
  }
  const dark = plan.night || plan.environment === 'space';
  const sky = dark ? ['#10172f','#555181','#716188'] : plan.sunset ? ['#65588f','#f3a57f','#ffdc9d'] : [p[0],p[1],p[2]];
  rect(c, 0, 0, W, H, gradient(c, 0, 0, 0, H*.85, sky));
  const sx = W*.79, sy = H*.22;
  const glow = c.createRadialGradient(sx, sy, 4, sx, sy, 130);
  glow.addColorStop(0, dark ? '#c4ccff77' : '#fff3b888'); glow.addColorStop(1, '#ffffff00');
  rect(c, sx-130, sy-130, 260, 260, glow);
  ellipse(c, sx, sy, dark ? 28 : 34, dark ? 28 : 34, dark ? '#d5dfff' : '#ffe5aa');
  for (let i = 0; i < (dark ? 95 : 12); i++) {
    const x = ((rand(seed+i*7)*W + (dark ? 0 : time*(2+rand(i)*4))) % (W+160))-80;
    const y = 15 + rand(seed+i*7+1)*225;
    if (dark) ellipse(c, x, y, .6+rand(i)*1.6, .6+rand(i)*1.6, '#e7e9ffbb');
    else ellipse(c, x, y, 28+rand(i)*35, 5+rand(i+1)*6, '#ffffff44');
  }
  if (plan.environment === 'space') {
    ellipse(c, 208, 136, 52, 52, shade(c, '#9c76bd', 156, 84, 104, 104));
    c.save(); c.translate(208,136); c.rotate(-.3); c.beginPath(); c.ellipse(0,0,77,13,0,0,Math.PI*2);
    c.strokeStyle = '#e2b8ed'; c.lineWidth = 5; c.stroke(); c.restore();
    rect(c, 0, 430, W, 110, gradient(c, 0, 430, 0, H, ['#596079','#292b43']));
  } else {
    const desert = plan.environment === 'desert', snow = plan.environment === 'snow';
    if (plan.environment === 'mountain' || desert || snow) {
      hills(c, snow ? '#b4c8d4' : desert ? '#d9a46e' : p[2], 302, 82, seed);
      hills(c, snow ? '#8fa9b9' : desert ? '#bd855e' : '#526a81', 337, 57, seed+31);
    }
    if (plan.environment === 'city' || plan.environment === 'castle') {
      const castle = plan.environment === 'castle';
      if (castle) {
        for (let i = 0; i < 5; i++) building(c, 285+i*75, 356, 75, 78+rand(seed+i)*87, seed+i, true, dark);
      } else {
        for (let i = 0; i < 22; i++) building(c, i*48-12, 358, 36+rand(i+seed)*10, 50+rand(i*3+seed)*120, seed+i, false, dark);
      }
    } else if (plan.environment === 'water') {
      rect(c, 0, 335, W, 205, gradient(c, 0, 335, 0, H, ['#72b5c2','#305c85']));
      for (let i = 0; i < 65; i++) {
        const x = (rand(seed+i*3)*W + Math.sin(time*1.4+i)*9), y = 342+rand(seed+i*3+1)*192;
        stroke(c, [[x,y],[x+12+rand(i)*27,y]], '#d9f0ed66', 1.5);
      }
    } else if (plan.environment === 'forest') {
      for (let i = 0; i < 30; i++) tree(c, i*36-16, 363+rand(seed+i)*16, 65+rand(seed+i*4)*67, i%2 ? '#437e61' : '#568d69');
    }
    if (plan.environment === 'land') {
      rect(c, 0, 337, W, 34, gradient(c, 0, 337, 0, 371, ['#ffffff00', '#ffffff22']));
      stroke(c, [[0,365],[W,365]], '#e8f2d44d', 2);
    }
    if (plan.environment !== 'water') {
      const floor = snow ? ['#e2eaf0','#9cb5c8'] : desert ? ['#e6bb83','#bd8159'] :
        ['city','castle'].includes(plan.environment) ? ['#76808a','#3c465b'] : [p[3],'#31594d'];
      rect(c, 0, 365, W, 175, gradient(c, 0, 365, 0, H, floor));
      for (let i = 0; i < 80; i++) {
        const x = rand(seed+i*5)*W, y = 371+rand(seed+i*5+2)*164;
        stroke(c, [[x,y],[x+3+rand(i)*10,y-1]], '#ffffff2d', 1.3);
      }
    }
  }
  if(style==='anime') animeAtmosphere(c,plan,time,seed);
}
function animeHuman(c, e, t, i, color, progress = 0.5) {
  const ink = '#29243f', skin = skins[i % skins.length], action = e.action || 'still';
  const hair = /blond|golden hair|सुनहरे बाल/iu.test(e.description || '') ? '#d5a64e' :
    /white hair|grey hair|gray hair|सफेद बाल/iu.test(e.description || '') ? '#c8d0e1' :
    /red hair|ginger|लाल बाल/iu.test(e.description || '') ? '#ba594d' :
    /brown hair|भूरे बाल/iu.test(e.description || '') ? '#704736' : hairs[i % hairs.length];
  const moving = ['walk','run','climb','descend','crawl','slide','roll','dive','jump','hop','dance','spin','drive','ride','fall','swing','swim','kick'].includes(action);
  const gait = action === 'run' ? 12.5 : action === 'climb' || action === 'descend' ? 9.2 : action === 'dance' ? 6.8 : 7.1;
  const stride = moving ? Math.sin(t * gait + i) * (action === 'run' ? 15 : action === 'climb' ? 7 : 8) : 0;
  const breath = Math.sin(t * 2.2 + i) * (action === 'sleep' ? .45 : 1.3);
  const blink = Math.sin(t * .86 + i * 1.7) > .996;
  const emotion = e.emotion || 'neutral';
  const waving = action === 'wave' || e.gesture === 'wave';
  const pairedHands = ['clap','pray'].includes(action), hug = action === 'hug';
  const raisedBoth = ['cheer','dance','stretch','catch','lift','yawn','wake_up'].includes(action);
  const phone = action === 'use_phone', eating = ['eat','drink'].includes(action);
  const pushing = action === 'push', pulling = action === 'pull';
  const leftLift = waving ? 42 + Math.sin(t * 8) * 7 : raisedBoth ? 48 + Math.sin(t * 6 + i) * 5 :
    action === 'run' || action === 'climb' || action === 'descend' ? -stride * .38 : pairedHands ? 12 :
    hug ? 18 : pushing ? -4 : pulling ? 20 : phone || eating ? 28 + Math.sin(t * 4) * 2 : Math.sin(t * 2 + i) * 3;
  const rightLift = waving ? 0 : raisedBoth ? 48 + Math.sin(t * 6 + i + 1) * 5 :
    action === 'run' || action === 'climb' || action === 'descend' ? stride * .38 : pairedHands ? 12 :
    hug ? 18 : pushing ? -4 : pulling ? 20 : eating ? 28 + Math.sin(t * 4 + 1) * 2 : Math.sin(t * 2.2 + i + 1) * 2;
  const shoe = '#302c48', trouser = '#364469';
  c.save();
  c.translate(0, breath - (action === 'dance' ? Math.abs(Math.sin(t*7+i))*7 : 0));
  if (action === 'run' || action === 'climb') c.rotate(-.035);
  else if (action === 'fall') c.rotate(.42 + Math.sin(t*5)*.04);
  else if (action === 'bow' || action === 'bend' || action === 'pick_up' || action === 'put_down') c.rotate(.12 + Math.sin(t*3)*.025);
  else if (action === 'lie_down' || action === 'sleep') { c.rotate(Math.PI/2); c.translate(0, 18); }
  else if (action === 'crawl' || action === 'dive') { c.rotate(.48); c.translate(-8, 7); }
  else if (action === 'slide') c.rotate(.24 + Math.sin(t*5)*.035);
  else if (action === 'roll') c.rotate(t*5.2);
  else if (action === 'spin') c.rotate(t*3.1);
  else if (action === 'swing') c.rotate(Math.sin(t*2.8)*.2);
  else if (action === 'fight' || action === 'punch') c.rotate(-.09);
  ellipse(c, 0, 0, 37, 8, '#11142655');
  const limb = (points, tint, width = 10) => { stroke(c, points, ink, width + 5); stroke(c, points, tint, width); };
  if (action === 'jump' || action === 'hop' || action === 'fall') {
    limb([[-10,-69],[-24,-48],[-9,-31]], trouser, 10);
    limb([[10,-69],[23,-51],[12,-34]], '#43547c', 10);
    outlinedEllipse(c, -8, -30, 11, 6, shoe, ink, 2.6);
    outlinedEllipse(c, 13, -33, 11, 6, shoe, ink, 2.6);
  } else if (action === 'climb' || action === 'descend') {
    const lift = Math.max(0, Math.sin(t*gait+i))*18;
    limb([[-10,-69],[-16+stride,-44-lift],[-17+stride,-4]], trouser, 10);
    limb([[10,-69],[14-stride,-38+lift*.55],[18-stride,-4]], '#425077', 10);
    outlinedEllipse(c,-18+stride,-3,12,6,shoe,ink,2.5); outlinedEllipse(c,18-stride,-3,12,6,shoe,ink,2.5);
  } else if (action === 'kick') {
    const kick = Math.max(0,Math.sin(t*5+i))*26;
    limb([[-10,-69],[-16,-39],[-18,-4]],trouser,10);
    limb([[10,-69],[22+kick*.35,-42-kick*.6],[31+kick,-12-kick*.35]],'#425077',10);
    outlinedEllipse(c,-18,-3,12,6,shoe,ink,2.5); outlinedEllipse(c,31+kick,-11-kick*.35,12,6,shoe,ink,2.5);
  } else if (['sit','kneel','crouch','meditate'].includes(action)) {
    const hip = action === 'sit' ? -53 : -60;
    if (action === 'meditate') {
      limb([[-10,hip],[-32,-24],[-5,-7]],trouser,10); limb([[10,hip],[32,-24],[5,-7]],'#425077',10);
      outlinedEllipse(c,-5,-6,12,6,shoe,ink,2.5); outlinedEllipse(c,5,-6,12,6,shoe,ink,2.5);
    } else {
      limb([[-10,hip],[-22,-35],[-38,-7]], trouser, 10);
      limb([[10,hip],[24,-39],[34,-7]], '#425077', 10);
      outlinedEllipse(c,-38,-5,12,6,shoe,ink,2.5); outlinedEllipse(c,34,-5,12,6,shoe,ink,2.5);
    }
  } else {
    const strideLift = Math.abs(Math.sin(t * gait + i)) * (action === 'run' ? 9 : 3);
    limb([[-10,-69],[-13 + stride,-37],[-17 + stride,-4 + strideLift]], trouser, 10);
    limb([[10,-69],[13 - stride,-38],[18 - stride,-4 + Math.abs(Math.sin(t*gait+i+Math.PI))*4]], '#425077', 10);
    outlinedEllipse(c, -18 + stride, -3 + strideLift, 12, 6, shoe, ink, 2.5);
    outlinedEllipse(c, 18 - stride, -3, 12, 6, shoe, ink, 2.5);
  }
  let leftEnd = [-37, -78-leftLift], rightEnd = [36, -78-rightLift];
  if (pairedHands) {
    const clapGap = action === 'clap' ? Math.abs(Math.sin(t*10+i))*12 : 0;
    leftEnd = [-5-clapGap, -91-leftLift]; rightEnd = [5+clapGap, -91-rightLift];
  }
  if (hug) { leftEnd = [9, -93]; rightEnd = [-9, -93]; }
  if (action === 'point' || action === 'reach' || action === 'throw' || action === 'handshake')
    rightEnd = [54, -96-(action==='throw' ? Math.max(0,Math.sin(t*7))*18 : 0)];
  if (action === 'high_five') rightEnd = [30, -142];
  if (action === 'raise_hand' || action === 'salute') leftEnd = [-23, -128];
  if (action === 'stop') leftEnd = [-24, -118];
  if (action === 'shrug') { leftEnd = [-45, -118]; rightEnd = [45, -118]; }
  if (action === 'push') { leftEnd = [-8, -98]; rightEnd = [8, -98]; }
  if (action === 'hold' || action === 'carry' || action === 'pull') { leftEnd = [-12, -86]; rightEnd = [12, -86]; }
  if (action === 'catch') { leftEnd = [-48, -114]; rightEnd = [48, -114]; }
  if (action === 'cough' || action === 'sneeze' || action === 'whisper') leftEnd = [-20, -122];
  if (action === 'swim') { leftEnd = [-46,-118+Math.sin(t*6)*18]; rightEnd = [46,-118+Math.sin(t*6+Math.PI)*18]; }
  if (action === 'punch' || action === 'fight') { leftEnd = [-2, -111]; rightEnd = [37+Math.sin(t*8)*10, -105]; }
  if (action === 'kick') { leftEnd = [-40,-112]; rightEnd = [35,-110]; }
  if (action === 'pick_up' || action === 'put_down' || action === 'bend') { leftEnd = [-33, -52]; rightEnd = [33, -52]; }
  if (action === 'read' || action === 'write' || action === 'type' || action === 'play' || action === 'draw') {
    leftEnd = [-11, -89]; rightEnd = [11, -89];
  }
  if (phone) leftEnd = [-28, -126];
  if (eating) leftEnd = [-20, -116];
  const armLeft = [[-18,-116],[-30+(leftEnd[0]+37)*.35,-96-leftLift*.55],leftEnd];
  const armRight = [[18,-116],[30+(rightEnd[0]-36)*.35,-96-rightLift*.45],rightEnd];
  limb(armLeft, color, 11); limb(armRight, color, 11);
  outlinedEllipse(c, leftEnd[0], leftEnd[1]+2, 7, 8, skin, ink, 2.5);
  outlinedEllipse(c, rightEnd[0], rightEnd[1]+2, 7, 8, skin, ink, 2.5);
  const torsoY = ['sit','kneel','crouch'].includes(action) ? -113 : -127;
  outlinedPolygon(c, [[-22,torsoY],[-14,torsoY-5],[14,torsoY-5],[23,torsoY+3],[20,-78],[13,-66],[-12,-66],[-22,-80]],
    gradient(c,-20,-130,20,-65,[color,'#fff4d9',color]), ink, 4);
  // Costume accents, folds and collar keep the silhouette readable in motion.
  outlinedPolygon(c, [[-11,-126],[0,-108],[11,-126],[5,-119],[0,-114],[-5,-119]], '#fff1d9', ink, 2.2);
  stroke(c, [[-14,-103],[-7,-93],[-12,-84]], '#ffffff90', 2.2);
  stroke(c, [[14,-103],[8,-94],[12,-83]], '#ffffff66', 1.8);
  stroke(c, [[-20,-74],[0,-70],[20,-74]], '#f5d68b', 2.5);
  outlinedEllipse(c, 0, -139, 8, 10, skin, ink, 2.5);
  c.save(); c.translate(0,-151);
  const headTilt = ['look','listen','nod','shake_head'].includes(action) ?
    action === 'nod' ? Math.sin(t*7)*.09 : action === 'shake_head' ? Math.sin(t*8)*.12 : Math.sin(t*1.6)*.07 : 0;
  c.rotate(headTilt + (emotion === 'curious' ? Math.sin(t*1.3)*.045 : emotion === 'sad' ? -.035 : 0));
  outlinedEllipse(c, 0, 0, 25, 30, skin, ink, 3.5);
  outlinedEllipse(c, -24, 2, 5, 8, skin, ink, 2.3); outlinedEllipse(c, 24, 2, 5, 8, skin, ink, 2.3);
  // Large, layered eyes with specular highlights and expression-specific shapes.
  const eyeY = 1, eyeH = action === 'sleep' ? 1.3 : emotion === 'surprised' || emotion === 'fearful' ? 10 : blink ? 1.5 : emotion === 'happy' ? 6 : 8.5;
  for (const x of [-9,9]) {
    if (emotion === 'happy' && !e.speaking) {
      stroke(c, [[x-5,eyeY+1],[x,eyeY-4],[x+5,eyeY+1]], ink, 3);
      stroke(c, [[x-4,eyeY+1],[x,eyeY-2],[x+4,eyeY+1]], '#fff0dc', 1.6);
    } else {
      outlinedEllipse(c,x,eyeY,6.8,eyeH,'#fff9ef',ink,2.3);
      if (!blink) {
        ellipse(c,x+.5,eyeY+1.7,3.7,5.2,gradient(c,x-3,eyeY-3,x+4,eyeY+7,['#b9e8fa','#5a8fd0','#543e73']));
        ellipse(c,x+.7,eyeY+2.1,2.1,3.4,'#28253f');
        ellipse(c,x-1.2,eyeY-.8,1.5,1.8,'#ffffff'); ellipse(c,x+2,eyeY+4,1,1,'#fff4d9');
        stroke(c,[[x-6,eyeY-2],[x-2,eyeY-5],[x+3,eyeY-5],[x+6,eyeY-2]],ink,2.3);
      }
    }
  }
  if (emotion === 'angry') {
    stroke(c,[[-15,-11],[-8,-8]],ink,3); stroke(c,[[8,-8],[15,-11]],ink,3);
  } else if (emotion === 'sad' || emotion === 'fearful') {
    stroke(c,[[-15,-10],[-8,-13]],ink,2.5); stroke(c,[[8,-13],[15,-10]],ink,2.5);
  } else if (emotion === 'surprised') {
    stroke(c,[[-15,-14],[-8,-16]],ink,2.5); stroke(c,[[8,-16],[15,-14]],ink,2.5);
  } else {
    stroke(c,[[-15,-10],[-8,-11]],ink,2.2); stroke(c,[[8,-11],[15,-10]],ink,2.2);
  }
  stroke(c,[[0,3],[-1,8],[2,9]],'#9c5c58',1.6);
  const speaking = e.speaking || ['talk','whisper','shout','sing'].includes(action);
  if (speaking) outlinedEllipse(c,0,14,4,2+Math.abs(Math.sin(t*12))*3,'#8c3f59',ink,1.3);
  else if (emotion === 'surprised' || action === 'yawn' || action === 'shout' || action === 'sing') outlinedEllipse(c,0,14,3.2,4.3,'#8c3f59',ink,1.5);
  else if (action === 'kiss') outlinedEllipse(c,0,14,4,2,'#8c3f59',ink,1.2);
  else if (emotion === 'happy') stroke(c,[[-5,12],[0,16],[5,12]],'#8c3f59',2.3);
  else if (emotion === 'sad' || emotion === 'fearful') stroke(c,[[-5,15],[0,12],[5,15]],'#8c3f59',2.3);
  else if (emotion === 'angry') stroke(c,[[-4,13],[0,12],[4,13]],'#8c3f59',2.2);
  else stroke(c,[[-3,13],[0,13],[3,13]],'#8c3f59',1.8);
  if (emotion === 'happy' || emotion === 'embarrassed') {
    ellipse(c,-16,11,4,2.2,'#ec819077'); ellipse(c,16,11,4,2.2,'#ec819077');
  }
  // Hair silhouette and individual inked locks.
  outlinedPolygon(c,[[-24,-3],[-27,-19],[-20,-31],[-8,-35],[9,-33],[23,-24],[27,-10],[21,-14],[16,-24],[10,-17],[3,-25],[-4,-15],[-12,-22],[-18,-8]],hair,ink,3.5);
  stroke(c,[[-18,-25],[-12,-31],[-7,-32]],'#ffffff75',2.2);
  stroke(c,[[3,-30],[9,-31],[15,-27]],'#ffffff55',1.7);
  c.restore();
  c.restore();
}

function human(c, e, t, i, color, style, progress = 0.5) {
  if (style === 'anime') return animeHuman(c,e,t,i,color,progress);
  const skin = skins[i%skins.length], hair = /blond|golden hair/iu.test(e.description || '') ? '#bc8a4c' :
    /white hair|grey hair|gray hair/iu.test(e.description || '') ? '#b8bbc3' : hairs[i%hairs.length], action = e.action;
  const moving = ['walk','run','drive'].includes(action), gait = action === 'run' ? 12 : 7;
  const stride = moving ? Math.sin(t*gait)*15 : Math.sin(t*2+i)*2;
  const settle = moving ? Math.sin(t*gait*2)*2.5 : Math.sin(t*2+i)*1.2;
  const sit = action === 'sit';
  ellipse(c, 0, 0, 33, 7, '#17213955');
  const hip = sit ? -54 : -70;
  stroke(c, [[-12,hip+settle],[-15+stride,-36+settle],[-18-stride*.3,-5]], '#344461', 13);
  stroke(c, [[12,hip+settle],[15-stride,-36+settle],[19+stride*.3,-5]], '#26344f', 13);
  ellipse(c, -21-stride*.3, -4, 13, 6, '#282b40'); ellipse(c, 22+stride*.3, -4, 13, 6, '#282b40');
  const lift = action === 'wave' || e.gesture === 'wave' ? 32+Math.sin(t*8)*7 : 0;
  stroke(c, [[-22,-116],[-33,-94-lift],[-37+stride*.3,-74-lift]], color, 12);
  stroke(c, [[22,-116],[33,-94],[36-stride*.3,-73]], color, 12);
  ellipse(c, -37+stride*.3, -72-lift, 7, 8, skin); ellipse(c, 36-stride*.3, -71, 7, 8, skin);
  rect(c, -24, -125+settle, 48, 61, shade(c, color, -24, -125+settle, 48, 61), 13);
  polygon(c, [[-9,-123],[0,-109],[9,-123]], '#f2d8b8'); rect(c, -7, -138, 14, 16, skin, 4);
  ellipse(c, 0, -151, 25, 29, hair); ellipse(c, 0, -148, 21, 24, shade(c, skin, -20, -170, 40, 44));
  polygon(c, [[-23,-150],[-23,-168],[-9,-179],[9,-179],[23,-168],[17,-162],[6,-170],[-8,-161]], hair);
  const blink = Math.sin(t*.85+i*1.3) > .995;
  const emotion = e.emotion || 'neutral';
  const eyeHeight = emotion === 'surprised' || emotion === 'fearful' ? 4.6 : blink ? .7 : style === 'anime' ? 4.3 : 3.1;
  for (const x of [-8, 8]) {
    ellipse(c, x, -149, style === 'anime' ? 5.1 : 4.1, eyeHeight, '#fff0df');
    if (!blink) ellipse(c, x+.8, -149, 1.9, emotion === 'surprised' ? 3.8 : style === 'anime' ? 3.4 : 2.5, '#35293b');
  }
  stroke(c, [[0,-148],[-2,-143],[1,-142]], '#a26950', 1.3);
  const browColor = '#443239';
  if (emotion === 'angry') {
    stroke(c, [[-13,-158],[-7,-155]], browColor, 2.8); stroke(c, [[7,-155],[13,-158]], browColor, 2.8);
  } else if (emotion === 'sad' || emotion === 'fearful') {
    stroke(c, [[-13,-157],[-7,-160]], browColor, 2.5); stroke(c, [[7,-160],[13,-157]], browColor, 2.5);
  } else if (emotion === 'surprised') {
    stroke(c, [[-13,-162],[-7,-163]], browColor, 2.3); stroke(c, [[7,-163],[13,-162]], browColor, 2.3);
  } else {
    stroke(c, [[-13,-156],[-7,-157]], browColor, 2); stroke(c, [[7,-157],[13,-156]], browColor, 2);
  }
  const talking = e.speaking || action === 'talk';
  if (talking) ellipse(c, 0, -137, 5, 1+Math.abs(Math.sin(t*12))*2.7, '#773f43');
  else if (emotion === 'happy') stroke(c, [[-5,-138],[0,-135],[5,-138]], '#773f43', 2.1);
  else if (emotion === 'sad' || emotion === 'fearful') stroke(c, [[-5,-135],[0,-138],[5,-135]], '#773f43', 2.1);
  else if (emotion === 'surprised') ellipse(c, 0, -137, 3.1, 4, '#773f43');
  else if (emotion === 'angry') stroke(c, [[-4,-136],[0,-135],[4,-136]], '#773f43', 2.2);
  else stroke(c, [[-3,-136],[0,-136],[3,-136]], '#773f43', 1.6);
}
function robot(c, e, t, color) {
  const step = ['walk','run'].includes(e.action) ? Math.sin(t*8)*10 : 0;
  ellipse(c, 0, 0, 37, 7, '#17213955');
  for (const sign of [-1,1]) {
    stroke(c, [[sign*13,-58],[sign*15+sign*step,-28],[sign*17-sign*step,-6]], '#526477', 12);
    rect(c, sign*17-12-sign*step, -9, 24, 9, '#344459', 4);
    const lift = (e.action === 'wave' || e.gesture === 'wave') && sign === -1 ? 30+Math.sin(t*7)*8 : 0;
    stroke(c, [[sign*24,-106],[sign*36,-88-lift],[sign*39,-70-lift]], '#72869a', 11);
    ellipse(c, sign*39, -68-lift, 7, 7, '#b8c6d0');
  }
  rect(c, -25, -113, 50, 57, shade(c,color,-25,-113,50,57), 12);
  rect(c, -15, -100, 30, 22, '#223d54', 5);
  stroke(c, [[-10,-88],[-4,-88],[0,-95],[5,-84],[10,-89]], '#74e8d2', 2);
  stroke(c, [[0,-160],[0,-173]], '#8699a8', 4); ellipse(c,0,-175,5,5,'#70e1d4');
  rect(c, -36, -157, 72, 47, shade(c,color,-36,-157,72,47), 15);
  rect(c, -29, -149, 58, 30, '#25354d', 10);
  for (const x of [-13,13]) ellipse(c,x,-135,8,e.emotion === 'surprised' || e.emotion === 'fearful' ? 11 : 10,gradient(c,x-8,-146,x+8,-124,['#e1ffff','#56d5d6','#3984b5']));
  if (e.speaking) stroke(c, [[-5,-123],[0,-121],[5,-123]], '#87f2db', 2);
  else if (e.emotion === 'happy') stroke(c, [[-6,-123],[0,-120],[6,-123]], '#87f2db', 2);
  else if (e.emotion === 'sad') stroke(c, [[-6,-120],[0,-123],[6,-120]], '#87f2db', 2);
  else if (e.emotion === 'surprised') ellipse(c,0,-121,3,4,'#87f2db');
}
function animal(c, e, t, color) {
  const kind = e.kind, walk = ['walk','run','jump'].includes(e.action), s = walk ? Math.sin(t*8)*8 : 0;
  const fur = shade(c, color, -45,-80,90,80);
  ellipse(c, 0, 0, 44, 6, '#17213955');
  if (kind === 'bird') {
    ellipse(c, 0, -32, 29, 20, fur); ellipse(c, 20, -48, 16, 16, fur);
    polygon(c, [[31,-49],[44,-44],[31,-40]], '#e9ac4b'); ellipse(c,24,-52,3,3,'#25263a');
    c.save(); c.translate(-4,-34); c.rotate(Math.sin(t*11)*.6); ellipse(c,-7,0,22,8,'#ffffff58'); c.restore(); return;
  }
  if (kind === 'fish') {
    polygon(c, [[-28,-32],[-48,-49],[-48,-17]], color); ellipse(c,0,-32,32,19,fur);
    ellipse(c,19,-38,4,4,'#22263a'); polygon(c, [[-10,-48],[4,-60],[14,-47]], color); return;
  }
  const cat = kind === 'cat', rabbit = kind === 'rabbit', dragon = kind === 'dragon';
  stroke(c, [[-32,-36],[-47,-44],[-53,-57+Math.sin(t*3)*4]], color, 8);
  for (const x of [-22,20]) stroke(c, [[x,-26],[x+s*(x<0?1:-1),-5]], color, 12);
  ellipse(c, -2,-34,35,22,fur);
  ellipse(c, 24,-55,20,20,fur);
  if (cat || dragon) {
    polygon(c, [[8,-65],[10,-84],[21,-71]], color); polygon(c, [[27,-71],[40,-82],[41,-63]], color);
  } else if (rabbit) {
    ellipse(c,15,-83,6,22,color); ellipse(c,29,-85,6,22,color);
    ellipse(c,15,-84,2.5,15,'#e6a5a3'); ellipse(c,29,-86,2.5,15,'#e6a5a3');
  } else { ellipse(c,8,-55,8,17,color); }
  if (dragon) polygon(c, [[-23,-44],[-17,-60],[-8,-46],[0,-61],[9,-43]], '#e1b856');
  ellipse(c,31,-59,3.2,e.emotion === 'surprised' || e.emotion === 'fearful' ? 5 : 4,'#26283a'); ellipse(c,41,-50,4,3,'#633e3d');
  if (e.emotion === 'happy') stroke(c, [[36,-46],[40,-44],[44,-46]], '#5f3c40', 1.8);
  else if (e.emotion === 'sad') stroke(c, [[36,-44],[40,-47],[44,-44]], '#5f3c40', 1.8);
  if (cat) { stroke(c, [[34,-48],[48,-45]], '#e4d2b9', 1); stroke(c, [[34,-46],[47,-41]], '#e4d2b9', 1); }
}
function object(c, e, t, color) {
  const k = e.kind;
  if (k === 'car' || k === 'train' || k === 'bicycle') {
    if (k === 'bicycle') {
      for (const x of [-33,33]) { ellipse(c,x,-19,18,18,'#344259'); ellipse(c,x,-19,14,14,'#b8d3d9'); }
      stroke(c, [[-33,-19],[-8,-46],[8,-19],[-33,-19],[-8,-46],[23,-46],[33,-19]], color, 5);
      stroke(c, [[-14,-48],[-1,-48]], '#34364a', 5); return;
    }
    const w = k === 'train' ? 145 : 104;
    ellipse(c,0,0,w*.48,6,'#17213955');
    rect(c,-w/2,-45,w,34,shade(c,color,-w/2,-45,w,34),10);
    if (k === 'car') polygon(c, [[-32,-44],[-18,-65],[20,-65],[39,-44]], color);
    else rect(c,-w/2,-64,w,26,color,7);
    if (k === 'car') polygon(c, [[-15,-60],[16,-60],[28,-46],[-23,-46]], '#b6dce4');
    else for (let x=-w/2+8;x<w/2-9;x+=18) rect(c,x,-59,12,14,'#b6dce4',3);
    for (const x of [-w*.32,w*.32]) { ellipse(c,x,-11,10,10,'#30364a'); ellipse(c,x,-11,4,4,'#b0bec8'); }
  } else if (k === 'rocket') {
    polygon(c, [[-13,-19],[0,14+Math.sin(t*18)*5],[13,-19]], '#ffa64c');
    polygon(c, [[-13,-47],[-26,-19],[-8,-25],[8,-25],[26,-19],[13,-47]], color);
    ellipse(c,0,-50,15,37,shade(c,'#e3e9ed',-15,-87,30,74));
    polygon(c, [[-13,-70],[0,-91],[13,-70]], color); ellipse(c,0,-57,8,8,'#589bb8');
  } else if (k === 'boat') {
    polygon(c, [[-55,-26],[55,-26],[37,-5],[-38,-5]], color);
    stroke(c, [[0,-26],[0,-90]], '#604d48', 4); polygon(c, [[-4,-87],[-4,-31],[-43,-31]], '#f5dfbc');
    polygon(c, [[4,-80],[4,-31],[37,-31]], color);
  } else if (k === 'house' || k === 'castle') {
    if (k === 'castle') { building(c,-52,0,38,79,2,true); building(c,14,0,38,79,3,true); }
    rect(c,-35,-57,70,57,shade(c,color,-35,-57,70,57),3);
    polygon(c, [[-43,-56],[0,-92],[43,-56]], '#6e485c'); rect(c,-8,-27,16,27,'#544457',3);
    for (const x of [-27,17]) rect(c,x,-44,11,12,'#ffdf9a',2);
  } else if (k === 'tree') tree(c,0,0,90,color);
  else if (k === 'table') {
    for (const x of [-43,35]) rect(c,x,-36,8,36,'#654c42',2);
    rect(c,-54,-44,108,10,shade(c,color,-54,-44,108,10),4);
  }
  else if (k === 'flower') {
    stroke(c, [[0,0],[0,-41]], '#559868', 4); ellipse(c,-8,-15,10,4,'#5fa06e');
    for (let i=0;i<6;i++) ellipse(c,Math.cos(i*Math.PI/3)*11,-44+Math.sin(i*Math.PI/3)*11,7,7,color);
    ellipse(c,0,-44,6,6,'#e8b94b');
  } else if (k === 'ball') { ellipse(c,0,-15,16,16,shade(c,color,-16,-31,32,32)); }
  else if (k === 'book') { rect(c,-21,-27,42,27,color,3); rect(c,-17,-23,35,19,'#f4e7cb',2); stroke(c,[[-18,-23],[-18,-3]],color,3); }
  else if (k === 'cup') { ellipse(c,15,-15,8,9,color); ellipse(c,15,-15,4,5,'#536178'); rect(c,-14,-29,29,29,shade(c,color,-14,-29,29,29),6); ellipse(c,0,-28,14,4,'#59483e'); }
  else if (k === 'laptop') { rect(c,-26,-38,52,31,'#36425a',4); rect(c,-22,-34,44,23,'#78b4c9',2); polygon(c,[[-26,-7],[26,-7],[34,0],[-34,0]],color); }
}
const defaultColors = {
  person: '#6684ba', robot: '#7899ae', cat: '#dfaa73', dog: '#a97852', rabbit: '#dfc5b3', bird: '#6dadd1',
  fish: '#e29755', dragon: '#6ba27c', car: '#ce6051', train: '#6689b5', bicycle: '#c36753', rocket: '#df785b',
  boat: '#a15e48', book: '#9574bb', cup: '#79a5bd', laptop: '#7b8fa7', flower: '#e17fa0', ball: '#e9aa47',
  house: '#b88770', castle: '#a18ab4', tree: '#528e68', table: '#9b7353',
};
function animeMotionEffects(c,e,x,y,scale,time,progress,direction,index) {
  c.save(); c.globalAlpha = .48;
  if (e.action === 'run' || e.action === 'drive' || e.action === 'ride') {
    for (let j=0;j<6;j++) {
      const offset = 16+j*10+(Math.sin(time*13+j+index)+1)*4;
      const lineY = y-22-j*17;
      stroke(c,[[x-direction*offset,lineY],[x-direction*(offset+22+j*4),lineY-2]],j%2 ? '#c8f1ff99' : '#fff2c299',1.2+j*.14);
    }
    const puff = Math.max(0,Math.sin(time*13+index));
    for(let j=0;j<3;j++) ellipse(c,x-direction*(20+j*12),y-7-j*2,4+puff*3+j*1.4,2+puff*1.4,'#fff0d355');
  } else if (e.action === 'jump') {
    const currentU=clamp((progress-.12)/.68,0,1), groundY=y+4*68*currentU*(1-currentU);
    for(let j=1;j<=5;j++) {
      const trail=progress-j*.052;
      if(trail<=.12) continue;
      const u=clamp((trail-.12)/.68,0,1), arc=4*68*u*(1-u);
      ellipse(c,x-direction*j*12,groundY-arc,2.2-j*.18,2.2-j*.18,j%2?'#d8f1ff99':'#fff0c9aa');
    }
    if(progress>.72&&progress<.9) for(let j=0;j<4;j++)
      ellipse(c,x+Math.cos(j*1.57)*24*scale,y+Math.sin(j*1.57)*7,2.5,2.5,'#fff1caad');
  } else if (e.action === 'fly' || e.action === 'float') {
    for(let j=0;j<5;j++) ellipse(c,x-direction*j*11*scale,y+Math.sin(time*3+j)*4,2.1-j*.2,2.1-j*.2,'#bceeffa8');
  } else if (e.action === 'climb' || e.action === 'descend') {
    const foot = Math.max(0,Math.sin(time*9+index));
    for(let j=0;j<3;j++) ellipse(c,x-direction*(9+j*9)*scale,y-3-foot*6+j*2,2.2-j*.35,1.5,'#fff0c988');
  } else if (['dance','cheer','clap'].includes(e.action) && Math.sin(time*7+index)>.65) {
    for(let j=0;j<4;j++) ellipse(c,x+Math.cos(j*1.57+time)*30*scale,y-85*scale+Math.sin(j*1.57+time)*25*scale,2.2,2.2,'#fff0c9aa');
  }
  if ((e.action === 'wave' || e.gesture === 'wave') && Math.sin(time*8+index)>0.3) {
    const handX=x-37*scale,handY=y-120*scale;
    stroke(c,[[handX+8,handY-4],[handX+13,handY-9],[handX+17,handY-13]],'#fff4cebb',1.6);
  }
  c.restore();
}
export function drawEntities(c, plan, time, progress, style) {
  const list = plan.entities;
  const actionState = (entity) => {
    const timeline = entity.actionTimeline || [];
    if (!timeline.length) return { action: entity.action || 'still', phase: progress };
    const currentIndex = timeline.findLastIndex(item => progress >= item.at);
    const index = currentIndex < 0 ? 0 : currentIndex;
    const current = timeline[index];
    const end = timeline[index + 1]?.at ?? 1;
    return { action: current.kind, phase: clamp((progress-current.at)/Math.max(.01,end-current.at),0,1), index };
  };
  const positions = list.map((e, i) => {
    const state = actionState(e), action = state.action;
    const horizontalActions = new Set(['walk','run','fly','swim','drive','ride','crawl','slide','roll','dive','hop','dance','swing']);
    let travel = 0, climbNormX = null, climbProgress = null;
    for (let j=0;j<(e.actionTimeline || []).length;j++) {
      const item=e.actionTimeline[j];
      const next=(e.actionTimeline || []).slice(j+1).find(actionItem=>actionItem.at>item.at)?.at ?? 1;
      const phase=clamp((progress-item.at)/Math.max(.01,next-item.at),0,1);
      if (horizontalActions.has(item.kind)) {
      const distance=item.kind==='run' ? .24 : item.kind==='fly' ? .28 : item.kind==='dive' ? .22 : .18;
        travel += distance*phase*plan.direction;
      } else if (item.kind === 'climb') {
        if (progress >= item.at || j===0 && progress<item.at) {
          const start=clamp(e.x+travel,.14,.70);
          climbNormX=start+(.84-start)*phase;
          climbProgress=phase;
        }
      } else if (item.kind === 'descend') {
        if (progress >= item.at || j===0 && progress<item.at) {
          const start=clamp(climbNormX ?? e.x+travel,.30,.84);
          climbNormX=start+(.14-start)*phase;
          climbProgress=1-phase;
        }
      }
      if (progress < item.at) break;
    }
    if (!(e.actionTimeline || []).length && horizontalActions.has(action))
      travel=(action === 'run' ? .24 : action === 'fly' ? .28 : action === 'dive' ? .22 : .18)*state.phase*plan.direction;
    let x = clamp(e.x + travel, .09, .91)*W;
    if (climbNormX !== null) x = climbNormX*W;
    const flying = ['bird','rocket','dragon'].includes(e.kind) && ['fly','float','jump'].includes(action);
    let y = flying ? 260 + Math.sin(time*2+i)*15 : plan.environment === 'water' ? 397 : 434;
    if (plan.environment === 'stairs') {
      const stairX = clamp(x, 54, 900);
      y = 452 - ((stairX-54)/47)*12;
    } else if (plan.environment === 'ladder' && climbProgress !== null) {
      x = .49*W;
      y -= 150*climbProgress;
    } else if (climbProgress !== null) {
      y -= 105*climbProgress;
    }
    if (action === 'fly' && e.kind === 'person') y -= 120*state.phase;
    if (action === 'dive') y += 52*state.phase - 46*(1-state.phase);
    if (action === 'jump' || action === 'hop') {
      // One parabolic flight with a clear takeoff and landing, instead of an endless bounce.
      const u = state.phase;
      y -= 4 * 68 * u * (1 - u);
    }
    if (action === 'fall') y -= 72 * (1-state.phase);
    if (action === 'stand_up') y += 22 * (1-state.phase);
    if (action === 'spin' && e.kind === 'ball') y -= Math.abs(Math.sin(time*3))*10;
    const scale = (list.length > 5 ? .68 : list.length > 3 ? .8 : 1) *
      (list.length === 1 && ['book','cup','laptop','flower','ball'].includes(e.kind) ? 2 : 1);
    return { x, y, scale };
  });
  list.forEach((e, i) => {
    let { x, y, scale } = positions[i];
    const activeAction = actionState(e).action;
    e = { ...e, action: activeAction, gesture: activeAction === 'wave' ? 'wave' : '' };
    const timedEmotion = e.emotionTimeline?.filter(item => progress >= item.at).at(-1)?.emotion;
    if (timedEmotion) e = { ...e, emotion: timedEmotion };
    if (e.heldBy !== undefined && positions[e.heldBy]) {
      const holder = positions[e.heldBy];
      x = holder.x + 34 * holder.scale; y = holder.y - 69 * holder.scale; scale = holder.scale * .67;
    } else if (e.onTable !== undefined && positions[e.onTable]) {
      const table = positions[e.onTable];
      x = table.x; y = table.y - 43 * table.scale; scale = table.scale * .8;
    }
    const color = e.color || (e.kind === 'person' ? coats[(e.castIndex ?? i)%6] : defaultColors[e.kind]);
    const speaking = e.speaking;
    if(style==='anime') animeMotionEffects(c,e,x,y,scale,time,progress,plan.direction||1,i);
    c.save(); c.translate(x, y); c.scale(scale, scale);
    if (e.action === 'spin' && ['ball','rocket','book','cup'].includes(e.kind)) {
      c.translate(0,-22); c.rotate(time*3); c.translate(0,22);
    }
    if (e.kind === 'person') human(c, {...e,speaking}, time, e.castIndex ?? i, color, style, progress);
    else if (e.kind === 'robot') robot(c, {...e,speaking}, time, color);
    else if (['cat','dog','rabbit','bird','fish','dragon'].includes(e.kind)) animal(c,e,time,color);
    else object(c,e,time,color);
    c.restore();
  });
}
export function drawWeather(c, plan, time, seed) {
  if (plan.rain) {
    for (let i=0;i<100;i++) {
      const x = (rand(seed+i*3)*W + time*90)%(W+40)-20;
      const y = (rand(seed+i*3+1)*H + time*(210+rand(i)*90))%H;
      stroke(c, [[x,y],[x-4,y+12]], '#d4e7f388', 1.4);
    }
  }
  if (plan.snow) for (let i=0;i<65;i++) {
    const x = (rand(seed+i*5)*W + time*13 + Math.sin(time+i)*6)%(W+20);
    const y = (rand(seed+i*5+1)*H + time*24)%H; ellipse(c,x,y,2.3,2.3,'#ffffffbb');
  }
}
