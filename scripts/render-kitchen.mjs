import { writeFileSync } from 'node:fs';

// 所有几何坐标以毫米表示。镜头保持水平，房间纵深统一朝同一个消失点收敛。
const camera = { x: 1900, y: 1460, z: 5480, focal: 1190, cx: 555, cy: 236 };
const drawing = [];
const defs = [];
const put = svg => drawing.push(svg);
const round = number => Math.round(number * 100) / 100;

/** 将空间里的一个点投到 1200 × 650 的画幅。 */
function project([x, y, z]) {
  const scale = camera.focal / (camera.z - z);
  return [round(camera.cx + (x - camera.x) * scale), round(camera.cy + (camera.y - y) * scale)];
}

/** 用同一个投影绘制柜板、地砖和台面的可见面。 */
function face(points, fill, extra = '') {
  put('<polygon points="' + points.map(point => project(point).join(',')).join(' ') + '" fill="' + fill + '" ' + extra + '/>');
}

/** 投影装配缝、拉手和材质边缘。 */
function line(points, stroke, width, extra = '') {
  put('<polyline points="' + points.map(point => project(point).join(',')).join(' ') + '" fill="none" stroke="' + stroke + '" stroke-width="' + width + '" stroke-linejoin="round" stroke-linecap="round" ' + extra + '/>');
}

/** 根据眼高与观察方向选择长方体朝向镜头的面。 */
function box(x, y, z, w, h, d, front, side, cap) {
  const X = x+w, Y = y+h, Z = z+d;
  if (x > camera.x) face([[x,y,z],[x,Y,z],[x,Y,Z],[x,y,Z]], side);
  if (X < camera.x) face([[X,y,z],[X,Y,z],[X,Y,Z],[X,y,Z]], side);
  if (Y < camera.y) face([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]], cap);
  if (y > camera.y) face([[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]], cap);
  face([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],front);
}

/** 添加材质渐变；同一组家具共用一致的窗光方向。 */
function gradient(id, colors, vertical = false) {
  defs.push('<linearGradient id="'+id+'" x2="'+(vertical ? 0 : 1)+'" y2="'+(vertical ? 1 : 0)+'">'+colors.map(([at,color])=>'<stop offset="'+at+'" stop-color="'+color+'"/>').join('')+'</linearGradient>');
  return 'url(#'+id+')';
}

const walnut = gradient('walnut', [[0,'#614a36'],[.18,'#775d44'],[.54,'#82674c'],[.81,'#70543d'],[1,'#604a36']]);
const darkWood = gradient('endgrain',[[0,'#46372b'],[1,'#6a523d']]);
const stone = gradient('stone',[[0,'#c9c7bb'],[.53,'#e8e6da'],[1,'#dddace']]);
const metal = gradient('metal',[[0,'#504f49'],[.2,'#9f9f96'],[.43,'#e6e5d8'],[.6,'#b7b7ac'],[1,'#6c6d67']]);
const glass = gradient('glass',[[0,'#414749'],[.42,'#272e30'],[.44,'#303738'],[1,'#151a1b']]);
const plaster = gradient('plaster',[[0,'#bdb9aa'],[.18,'#dedbd0'],[.45,'#efede4'],[.82,'#dbd8cc'],[1,'#c7c3b6']]);
const floor = gradient('floor',[[0,'#a49e90'],[.5,'#c4bdae'],[1,'#ddd7ca']],true);
defs.push('<filter id="blur"><feGaussianBlur stdDeviation="6"/></filter><filter id="soft"><feGaussianBlur stdDeviation="2"/></filter>');
defs.push('<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".64" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>');
// 只对已经绘制的房间叠加柔光，避免门面和所有材质受到相同的平均照明。
defs.push('<radialGradient id="windowLight" cx=".39" cy=".34" r=".72"><stop stop-color="#fff8e7" stop-opacity=".19"/><stop offset=".52" stop-color="#fff7e7" stop-opacity="0"/><stop offset="1" stop-color="#332b26" stop-opacity=".19"/></radialGradient>');
defs.push('<linearGradient id="faceShade" x2=".21" y2="1"><stop stop-color="#19160f" stop-opacity=".30"/><stop offset=".065" stop-color="#423525" stop-opacity=".11"/><stop offset=".43" stop-color="#f0d9ae" stop-opacity=".04"/><stop offset="1" stop-color="#35291d" stop-opacity=".15"/></linearGradient>');
defs.push('<pattern id="quartz" width="110" height="75" patternUnits="userSpaceOnUse"><rect width="110" height="75" fill="#dedcd0"/><rect width="110" height="75" filter="url(#grain)" opacity=".105"/></pattern>');
const wood = 'url(#veneer)';
const quartz = 'url(#quartz)';
let seed = 1956;
/** 纹理使用固定随机种子，方便重新生成完全相同的房间。 */
function random() { seed = (Math.imul(seed,1664525)+1013904223) >>> 0; return seed/4294967296; }
let fibres = '';
for(let i=0;i<215;i++) {
  const x=round(random()*170), y=round(random()*240-80), bend=round(random()*6-3);
  fibres += '<path d="M'+x+' '+y+'q'+bend+' 27 0 49t0 72" fill="none" stroke="'+(i%3?'#2d1c12':'#f7ddaa')+'" opacity="'+round(.035+random()*.10)+'" stroke-width="'+round(.25+random()*.65)+'"/>';
}
defs.push('<pattern id="veneer" width="170" height="180" patternUnits="userSpaceOnUse"><rect width="170" height="180" fill="'+walnut+'"/>'+fibres+'</pattern>');

/** 以背板墙的坐标画挂柜投影和防溅板。 */
function wallRect(x,y,w,h,fill,z=2,extra='') {
  face([[x,y,z],[x+w,y,z],[x+w,y+h,z],[x,y+h,z]],fill,extra);
}
put('<rect width="1200" height="650" fill="'+plaster+'"/>');
face([[0,0,0],[0,2900,0],[0,2900,2400],[0,0,2400]],'#bcb8ab');
face([[-1000,0,0],[5200,0,0],[5200,0,2800],[-1000,0,2800]],floor);
for(let x=-600;x<5400;x+=600) line([[x,0,0],[x,0,2450]],'#958e80',.7,'opacity=".48"');
for(let z=400;z<2500;z+=600) line([[-900,0,z],[5100,0,z]],'#a8a092',.8);
wallRect(0,0,4700,70,'#aca698');
wallRect(0,895,3180,530,'#e2ded1');
for(let x=0;x<3180;x+=780) line([[x,898,6],[x,1420,6]],'#c1baac',.8);
wallRect(10,1240,1160,300,'#70695a',4,'opacity=".29" filter="url(#blur)"');
wallRect(3160,1680,845,460,'#6b6354',4,'opacity=".24" filter="url(#blur)"');

// 背墙的吊柜、炉上烟机和冰箱上方的矮柜。
/** 柜门有独立门缝、封边及离开门板的金属拉手。 */
function door(x,y,w,h,z,handleAt,handleY=y+h*.77) {
  box(x,y,z,w,h,20,wood,darkWood,'#977a59');
  line([[x+3,y+4,z+21],[x+3,y+h-3,z+21],[x+w-4,y+h-3,z+21]],'#dec4a1',.65,'opacity=".52"');
  wallRect(x,y,w,h,'url(#faceShade)',z+21);
  const hx=x+handleAt;
  line([[hx+9,handleY-8,z+24],[hx+9,handleY+115,z+24]],'#302217',2.1,'opacity=".47" filter="url(#soft)"');
  box(hx-5,handleY,z+20,10,13,27,'#53534c','#5f5c50',metal);
  box(hx-5,handleY+111,z+20,10,13,27,'#53534c','#5f5c50',metal);
  box(hx-5,handleY,z+43,11,125,10,metal,'#5b5b53','#e1dfd0');
}
box(0,1490,0,1150,800,345,'#423428',darkWood,'#574634');
door(8,1495,552,786,346,500,1540); door(568,1495,573,786,346,48,1540);
box(565,1415,45,582,65,475,metal,'#5b5c56','#393b36');
box(4010,0,12,677,91,530,'#453c31','#483d32','#584c3c');
box(4008,85,0,680,2205,600,'#493b2d',darkWood,'#a88d68');
door(4013,101,660,1772,604,53,878); door(4013,1890,660,385,604,53,1946);

box(3150,1895,0,850,395,590,'#493b2e',darkWood,'#554331');
door(3157,1904,411,375,591,365,1945); door(3576,1904,417,375,591,44,1945);

// 右侧冰箱窄侧壁和落地阴影。正门由同位置的交互层承担。
face([[3165,0,58],[3980,0,58],[4070,0,850],[3170,0,860]],'#474336','opacity=".42" filter="url(#blur)"');
box(3180,25,30,760,1760,684,'#383b38',gradient('appliance',[[0,'#555653'],[.72,'#444641'],[1,'#292c29']]),'#42443e');

// 柜底接地、吊柜投在后墙的柔影，以及窗边台面上的侧光。
face([[0,0,430],[3160,0,430],[3215,0,734],[0,0,756]],'#50483b','opacity=".46" filter="url(#blur)"');
face([[350,0,610],[647,0,610],[732,0,1980],[350,0,2035]],'#564d3f','opacity=".46" filter="url(#blur)"');
wallRect(6,1338,1120,132,'#514637',10,'opacity=".18" filter="url(#blur)"');
// 台面下方踢脚、箱体和分扇门板。
box(0,0,0,3150,110,525,'#443c31','#393026','#443c31');
box(0,95,0,3150,780,584,'#453b2e',darkWood,'#65503a');
for(const [x,w,at] of [[5,552,510],[1170,455,408],[1634,456,45],[2100,505,454],[2615,523,48]]) door(x,107,w,750,588,at,590);
box(0,864,0,565,36,640,'#c6c3b6','#aaa89b',quartz);
box(1160,864,0,1990,36,640,'#cfccbf','#aaa89b',quartz);
line([[1160,899,641],[3150,899,641]],'#faf9ed',1.2);
line([[1160,859,615],[3148,859,615]],'#4a3c2e',2.3,'opacity=".64"');

// 炉具的旋钮、分层玻璃、烤箱把手和四组炉架。
box(568,80,35,582,791,576,'#323532','#262a28','#3d403b');
box(573,95,611,574,110,21,'#282c29','#242724','#65675d');
box(590,228,608,540,454,30,'#373a37','#232724','#555850');
box(616,259,639,490,378,5,glass,'#272b29','#62645d');
box(600,653,637,519,20,48,metal,'#5b5b54','#c8c8bc');
box(574,726,607,569,114,30,'#41433f','#252824','#65685f');
for(let i=0;i<5;i++) {
  const [cx,cy]=project([638+i*108,785,647]);
  put('<circle cx="'+cx+'" cy="'+(cy+1)+'" r="7.6" fill="#232523"/><circle cx="'+cx+'" cy="'+cy+'" r="6.3" fill="'+metal+'" stroke="#63665d"/><path d="M'+cx+' '+(cy-4)+'v4" stroke="#41413b"/>');
}
box(568,865,30,582,31,610,'#484b45','#2c302d','#2c302c');
for(const x of [716,1002]) for(const z of [165,455]) {
  const [cx,cy]=project([x,897,z]);
  put('<ellipse cx="'+cx+'" cy="'+cy+'" rx="20.5" ry="3.6" fill="#161916" stroke="#77786b" stroke-width="1.8"/>');
  line([[x-111,918,z],[x+111,918,z]],'#4f514b',2);
  line([[x,918,z-108],[x,918,z+108]],'#65665c',2);
}

// 不锈钢水槽由嵌入台面的多层环边构成。
face([[1310,902,105],[1960,902,105],[1960,902,530],[1310,902,530]],metal);
for(const x of [1328,1644]){
  face([[x,903,126],[x+289,903,126],[x+289,903,503],[x,903,503]],'#696e69');
  face([[x+11,903,161],[x+278,903,161],[x+278,903,472],[x+11,903,472]],metal);
}
const [fx,fy]=project([1615,903,91]);
put('<path d="M'+fx+' '+fy+'v-46q0-17 11-17t11 14v12" fill="none" stroke="#62665f" stroke-width="5.5"/><path d="M'+(fx-.8)+' '+fy+'v-46q0-16 11-16t11 13v12" fill="none" stroke="#dedfd3" stroke-width="2.1"/>');

// 左侧回转台面朝向房间中央，门板、门缝和拉手随深度透视。
box(0,0,600,501,112,1290,'#43392e','#4b4032','#5c4c38');
box(0,105,600,577,763,1320,darkWood,'#67503a','#69533c');
for(let z=610;z<1900;z+=435){
  box(577,116,z,22,738,425,darkWood,wood,'#977b59');
  face([[600,116,z],[600,854,z],[600,854,z+425],[600,116,z+425]],'url(#faceShade)');
  line([[600,847,z+3],[600,847,z+419],[600,119,z+419]],'#b49771',.75);
  line([[602,634,z+345],[636,634,z+345],[636,753,z+345],[602,753,z+345]],'#79776b',2.6);
  line([[636,635,z+345],[636,753,z+345]],'#d3d0bd',1.1);
}
box(0,108,1920,577,756,16,wood,darkWood,'#896f51');
box(0,864,599,638,36,1350,'#c9c5b8','#cbc8bc',quartz);
box(0,1500,360,317,790,1250,darkWood,'#534130','#584837');
for(let z=365;z<1590;z+=418){
  box(318,1507,z,22,776,408,darkWood,wood,'#6b533c');
  line([[341,1560,z+349],[372,1560,z+349],[372,1676,z+349],[341,1676,z+349]],'#b5b2a4',2);
}

// 台面前缘和靠墙处的环境遮蔽，瓷盘插在左侧沥水架的槽位上。
line([[1160,863,614],[3150,863,614]],'#342a20',2.7,'opacity=".48" filter="url(#soft)"');
line([[1170,905,25],[3130,905,25]],'#756c59',3.2,'opacity=".46" filter="url(#soft)"');
face([[90,901,875],[450,901,875],[497,901,1360],[100,901,1360]],'#564e40','opacity=".37" filter="url(#soft)"');
for(let n=0;n<5;n++){
  const [cx,cy]=project([238,1032,956+n*61]);
  put('<ellipse cx="'+cx+'" cy="'+cy+'" rx="24" ry="34" transform="rotate(-12 '+cx+' '+cy+')" fill="#d6d6c8" stroke="#9fa597" stroke-width="1.1"/><ellipse cx="'+cx+'" cy="'+cy+'" rx="18" ry="27" fill="none" stroke="#eaebde" stroke-width="1.7"/>');
}
for(const x of [80,422]){
  for(const y of [932,1012]) line([[x,y,875],[x,y,1360]],'#3f4440',1.7);
  for(const z of [875,1360]) line([[x,907,z],[x,1022,z]],'#383d39',2.2);
}
for(let z=875;z<=1360;z+=61) line([[80,1012,z],[80,931,z],[422,931,z],[422,1012,z]],'#505550',1.2);
// 柜上绿植与陶杯用于提供大小参照。
for(let k=0;k<3;k++){
  const [cx,cy]=project([140+k*113,2293,620+k*192]);
  for(let i=0;i<125;i++){
    const a=random()*Math.PI*2,r=Math.sqrt(random());
    put('<ellipse cx="'+round(cx+25*r*Math.cos(a))+'" cy="'+round(cy-9+12*r*Math.sin(a))+'" rx="'+round(1.2+random()*3.8)+'" ry="'+round(1.2+random()*2.2)+'" fill="'+['#526044','#6b7754','#45543d','#88906a','#384a37'][i%5]+'"/>');
  }
}
const [mx,my]=project([2180,906,340]);
put('<ellipse cx="'+(mx+4)+'" cy="'+my+'" rx="18" ry="3" fill="#777060" opacity=".35" filter="url(#soft)"/><path d="M'+(mx+11)+' '+(my-19)+'q13-4 12 4t-13 9" fill="none" stroke="#879185" stroke-width="3"/><path d="M'+(mx-12)+' '+(my-24)+'h25l-2 22q-11 5-21 0z" fill="#a3ada0"/><ellipse cx="'+mx+'" cy="'+(my-24)+'" rx="12" ry="3" fill="#697166" stroke="#c4c9ba"/>');
put('<rect width="1200" height="650" fill="url(#windowLight)"/>');
put('<rect width="1200" height="650" filter="url(#grain)" opacity=".042" pointer-events="none"/>');
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 650"><defs>'+defs.join('\n')+'</defs>\n'+drawing.join('\n')+'\n</svg>\n';
writeFileSync(new URL('../client/kitchen.svg',import.meta.url),svg);
console.log('冰箱正门边界',project([3180,1800,735]),project([3940,0,735]));
console.log('照片墙边界',project([1270,2170,50]),project([3100,1210,50]));
