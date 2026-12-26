/* ============================================================
 * DDoS 模拟游戏 · 共享地图数据
 * 等距圆柱投影（Plate Carrée）：经度 -180..180 → x 0..1000，纬度 85..-55 → y 0..500
 * 大陆轮廓用关键点定义简化多边形；节点带独立配置，运行时投影到地图坐标
 * 与页面无关，可被任意页面 <script src> 引入
 * ============================================================ */
(function (global) {
  'use strict';

  var MAP = {
    width: 1000, height: 500,
    lonMin: -180, lonMax: 180,
    latMax: 85, latMin: -55
  };

  function project(lon, lat) {
    var x = (lon - MAP.lonMin) / (MAP.lonMax - MAP.lonMin) * MAP.width;
    var y = (MAP.latMax - lat) / (MAP.latMax - MAP.latMin) * MAP.height;
    return { x: x, y: y };
  }

  /* ---------- 大陆轮廓（简化真实形状，关键点经纬度，闭合多边形） ---------- */
  var CONTINENTS = {
    // 北美（顺时针海岸线：阿拉斯加→西岸→墨西哥→中美→东岸→加拿大北缘）
    northAmerica: [
      [-168,66],[-165,60],[-156,58],[-152,57],[-144,56],[-136,55],[-130,49],
      [-125,48],[-124,41],[-121,35],[-117,32],[-114,29],[-111,25],[-106,21],
      [-97,16],[-92,15],[-88,16],[-83,10],[-79,8],[-77,9],[-82,11],[-84,14],
      [-88,17],[-91,18],[-95,19],[-97,22],[-97,26],[-90,29],[-85,30],[-82,29],
      [-81,25],[-81,31],[-76,35],[-73,38],[-70,42],[-67,45],[-63,46],[-60,47],
      [-56,47],[-53,48],[-56,53],[-62,58],[-67,60],[-78,62],[-80,66],[-85,70],
      [-75,72],[-68,70],[-68,63],[-75,60],[-80,54],[-85,52],[-90,57],[-95,60],
      [-102,67],[-112,70],[-122,70],[-133,69],[-145,70],[-156,71],[-168,66]
    ],
    // 南美（顺时针：加勒比→巴西东岸→南部→太平洋西岸）
    southAmerica: [
      [-77,8],[-72,11],[-65,10],[-60,8],[-54,5],[-50,0],[-44,-2],[-39,-5],
      [-35,-8],[-38,-13],[-39,-17],[-43,-23],[-48,-26],[-53,-33],[-58,-35],
      [-62,-39],[-65,-43],[-68,-47],[-70,-52],[-74,-52],[-75,-47],[-73,-42],
      [-71,-36],[-70,-30],[-71,-24],[-72,-18],[-77,-12],[-79,-6],[-81,-2],
      [-80,2],[-78,6],[-77,8]
    ],
    // 欧洲（顺时针：伊比利亚→法国→北欧→东欧→巴尔干→地中海→伊比利亚）
    europe: [
      [-9,37],[-9,43],[-2,44],[-1,46],[-4,48],[0,50],[4,52],[8,54],
      [10,58],[12,60],[18,69],[24,71],[30,70],[36,68],[42,67],[50,68],
      [58,64],[60,58],[56,52],[52,48],[48,45],[42,45],[38,44],[36,41],
      [30,40],[26,40],[24,38],[22,37],[20,40],[16,41],[14,45],[12,44],
      [10,44],[8,44],[4,43],[2,42],[-3,40],[-6,37],[-9,37]
    ],
    // 非洲（顺时针：北岸→红海→东岸→南非→西岸→几内亚湾→北岸）
    africa: [
      [-6,36],[0,37],[10,37],[20,32],[30,31],[34,31],[36,24],[38,18],
      [43,12],[51,12],[45,3],[42,-2],[40,-6],[40,-12],[35,-19],[32,-26],
      [28,-33],[21,-35],[18,-34],[15,-27],[13,-18],[12,-8],[9,-1],[9,4],
      [5,5],[-2,5],[-8,5],[-13,9],[-17,14],[-17,21],[-16,28],[-13,33],
      [-6,36]
    ],
    // 亚洲（顺时针：中东→印度→东南亚→中国→远东→西伯利亚→中亚→中东）
    asia: [
      [26,40],[36,37],[42,33],[48,30],[56,26],[60,25],[66,25],[70,21],
      [76,8],[80,18],[84,22],[88,22],[92,22],[95,17],[98,13],[100,10],
      [104,10],[106,16],[110,20],[114,22],[118,25],[122,28],[122,32],
      [122,37],[126,40],[130,43],[136,44],[140,46],[142,50],[142,54],
      [146,60],[152,60],[160,60],[170,62],[180,66],[170,70],[160,72],
      [150,74],[140,74],[130,72],[120,74],[110,74],[100,74],[90,72],
      [80,74],[70,72],[60,70],[50,68],[42,66],[36,62],[32,58],[30,52],
      [26,46],[26,40]
    ],
    // 大洋洲（澳大利亚顺时针）
    oceania: [
      [114,-22],[114,-27],[118,-34],[126,-32],[135,-34],[140,-38],[146,-39],
      [150,-37],[153,-32],[153,-28],[152,-24],[147,-19],[142,-14],[136,-12],
      [132,-12],[130,-14],[126,-14],[122,-16],[117,-20],[114,-22]
    ],
    // 格陵兰
    greenland: [
      [-45,60],[-52,64],[-56,70],[-60,76],[-52,80],[-40,83],[-28,82],
      [-20,78],[-18,72],[-24,68],[-32,64],[-40,61],[-45,60]
    ]
  };

  /* ---------- 节点数据（数据中心城市，独立配置） ---------- */
  var NODES = [
    // 北美洲
    {id:'SEA',  name:'西雅图',  region:'北美',  lon:-122.3,lat:47.6, cap:150,key:true, type:'骨干'},
    {id:'SJC',  name:'圣何塞',  region:'北美',  lon:-121.9,lat:37.3, cap:140,key:false,type:'数据中心'},
    {id:'LAX',  name:'洛杉矶',  region:'北美',  lon:-118.2,lat:34.0, cap:130,key:false,type:'数据中心'},
    {id:'DEN',  name:'丹佛',    region:'北美',  lon:-104.9,lat:39.7, cap:90, key:false,type:'边缘'},
    {id:'ORD',  name:'芝加哥',  region:'北美',  lon:-87.6, lat:41.8, cap:110,key:false,type:'骨干'},
    {id:'NYC',  name:'纽约',    region:'北美',  lon:-74.0, lat:40.7, cap:135,key:true, type:'骨干'},
    {id:'IAD',  name:'华盛顿',  region:'北美',  lon:-77.4, lat:38.9, cap:100,key:false,type:'政务'},
    {id:'YYZ',  name:'多伦多',  region:'北美',  lon:-79.4, lat:43.7, cap:95, key:false,type:'边缘'},
    // 南美
    {id:'GRU',  name:'圣保罗',  region:'南美',  lon:-46.6,lat:-23.5,cap:110,key:true, type:'骨干'},
    {id:'RIO',  name:'里约',    region:'南美',  lon:-43.2,lat:-22.9,cap:70, key:false,type:'数据中心'},
    {id:'EZE',  name:'布宜诺斯',region:'南美',  lon:-58.4,lat:-34.6,cap:60, key:false,type:'边缘'},
    // 欧洲
    {id:'LHR',  name:'伦敦',    region:'欧洲',  lon:-0.1, lat:51.5, cap:140,key:true, type:'骨干'},
    {id:'AMS',  name:'阿姆斯特丹',region:'欧洲',lon:4.9,  lat:52.4, cap:130,key:false,type:'骨干'},
    {id:'FRA',  name:'法兰克福',region:'欧洲',  lon:8.7,  lat:50.1, cap:145,key:true, type:'骨干'},
    {id:'CDG',  name:'巴黎',    region:'欧洲',  lon:2.4,  lat:48.9, cap:105,key:false,type:'数据中心'},
    {id:'ARN',  name:'斯德哥尔摩',region:'欧洲',lon:18.1, lat:59.3, cap:80, key:false,type:'边缘'},
    {id:'MOW',  name:'莫斯科',  region:'欧洲',  lon:37.6, lat:55.8, cap:90, key:false,type:'骨干'},
    {id:'MXP',  name:'米兰',    region:'欧洲',  lon:9.2,  lat:45.5, cap:75, key:false,type:'边缘'},
    // 非洲
    {id:'LOS',  name:'拉各斯',  region:'非洲',  lon:3.4,  lat:6.5,  cap:60, key:false,type:'边缘'},
    {id:'CAI',  name:'开罗',    region:'非洲',  lon:31.2, lat:30.0, cap:70, key:false,type:'骨干'},
    {id:'CPT',  name:'开普敦',  region:'非洲',  lon:18.4, lat:-33.9,cap:55, key:false,type:'边缘'},
    // 亚洲
    {id:'NRT',  name:'东京',    region:'亚洲',  lon:139.7,lat:35.7, cap:150,key:true, type:'骨干'},
    {id:'SEL',  name:'首尔',    region:'亚洲',  lon:127.0,lat:37.6, cap:130,key:false,type:'骨干'},
    {id:'PEK',  name:'北京',    region:'亚洲',  lon:116.4,lat:39.9, cap:140,key:true, type:'骨干'},
    {id:'SHA',  name:'上海',    region:'亚洲',  lon:121.5,lat:31.2, cap:135,key:false,type:'骨干'},
    {id:'HKG',  name:'香港',    region:'亚洲',  lon:114.2,lat:22.3, cap:120,key:false,type:'骨干'},
    {id:'SIN',  name:'新加坡',  region:'亚洲',  lon:103.8,lat:1.4,  cap:115,key:true, type:'骨干'},
    {id:'BOM',  name:'孟买',    region:'亚洲',  lon:72.9, lat:19.1, cap:100,key:false,type:'骨干'},
    {id:'DXB',  name:'迪拜',    region:'亚洲',  lon:55.3, lat:25.2, cap:85, key:false,type:'边缘'},
    // 大洋洲
    {id:'SYD',  name:'悉尼',    region:'大洋洲',lon:151.2,lat:-33.9,cap:90, key:false,type:'骨干'},
    {id:'AKL',  name:'奥克兰',  region:'大洋洲',lon:174.8,lat:-36.8,cap:60, key:false,type:'边缘'}
  ];

  NODES.forEach(function(n){
    var p=project(n.lon,n.lat);
    n.mx=p.x; n.my=p.y;
    // 防御强度（按节点类型派生）：骨干/政务高，数据中心中，边缘低
    var base={骨干:1.0, 政务:1.15, 数据中心:0.8, 边缘:0.5}[n.type] || 0.7;
    n.def = Math.round(n.cap * base);
  });

  function nodeById(id){ for(var i=0;i<NODES.length;i++) if(NODES[i].id===id) return NODES[i]; return null; }
  function nodesByRegion(r){ return NODES.filter(function(n){return n.region===r;}); }

  /* 大陆轮廓 → SVG path */
  function continentToPath(cont){
    var pts=cont.map(function(p){
      var m=project(p[0],p[1]);
      return m.x.toFixed(1)+','+m.y.toFixed(1);
    });
    return 'M'+pts.join(' L')+' Z';
  }
  function allContinentsPath(){
    var out=[];
    for(var k in CONTINENTS){
      out.push('<path d="'+continentToPath(CONTINENTS[k])+'" class="land"/>');
    }
    return out.join('');
  }
  function continentName(k){ return {northAmerica:'北美洲',southAmerica:'南美',europe:'欧洲',africa:'非洲',asia:'亚洲',oceania:'大洋洲',greenland:'格陵兰'}[k]||k; }

  var MAPDATA={
    MAP:MAP, project:project, NODES:NODES,
    nodeById:nodeById, nodesByRegion:nodesByRegion,
    CONTINENTS:CONTINENTS, continentToPath:continentToPath,
    allContinentsPath:allContinentsPath, continentName:continentName
  };

  if (typeof module!=='undefined' && module.exports) module.exports=MAPDATA;
  global.MAPDATA=MAPDATA;
})(typeof window!=='undefined'?window:globalThis);
