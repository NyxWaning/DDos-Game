/* ============================================================
 * DDoS 模拟游戏 · 共享服务器状态引擎
 * 一个目标节点的“服务器状态模型”：四个资源分开，四种攻击各打一种
 *
 *   资源（0..100，满=该资源崩溃）：
 *     bw    带宽占用      ← 流量型 UDP Flood 打这个
 *     conn  连接表使用率  ← 协议型 SYN Flood 打这个
 *     cpu   CPU 中断占用  ← 应用层 HTTP Flood 打这个
 *     queue 队列长度      ← 反射放大 打这个
 *   派生：lat（正常请求延迟，ms），由资源占用推导
 *
 * 难度配置：
 *   sandbox（低难度）：防御免费、即时、无副作用，无输赢
 *   strategy（高难度）：防御有成本/延迟/副作用，攻击自适应
 *
 * 本文件与页面无关，可被任意页面 <script src> 引入
 * ============================================================ */
(function (global) {
  'use strict';

  /* ---------- 攻击类型 → 打的资源 ---------- */
  var ATTACKS = {
    udp:  { name: 'UDP Flood',  cls: 'volumetric', resource: 'bw',    desc: '填满管道，合法流量进不来' },
    syn:  { name: 'SYN Flood',  cls: 'protocol',   resource: 'conn',  desc: '占满半连接队列，新连接被丢弃' },
    http: { name: 'HTTP Flood', cls: 'application', resource: 'cpu',  desc: '耗尽 CPU / 队列，处理不过来' },
    amp:  { name: '反射放大',    cls: 'amplify',    resource: 'queue', desc: '伪造源放大数十倍，非对称流量' }
  };

  /* ---------- 资源元信息（用于显示） ---------- */
  var RESOURCES = {
    bw:    { name: '带宽',   unit: '%' },
    conn:  { name: '连接表', unit: '%' },
    cpu:   { name: 'CPU',   unit: '%' },
    queue: { name: '队列',   unit: '%' }
  };

  /* ---------- 难度配置 ---------- */
  var DIFFICULTY = {
    sandbox: {
      key: 'sandbox',
      name: '沙盒模式',
      subtitle: '观察与理解：随意折腾，看服务器怎么崩',
      cost: false,        // 防御免费、即时、无副作用
      attackAdapts: false, // 攻击行为固定
      winLose: false,      // 无输赢，只有观察结束
      noise: false         // 指标全量实时
    },
    strategy: {
      key: 'strategy',
      name: '策略模式',
      subtitle: '权衡与博弈：预算有限，每一步都有代价',
      cost: true,
      attackAdapts: true,
      winLose: true,
      noise: true
    }
  };

  /* ---------- 新建一个服务器状态 ---------- */
  function createServer() {
    return {
      bw: 0, conn: 0, cpu: 0, queue: 0,   // 占用 0..100
      lat: 12,                            // 正常请求延迟 ms（基准 12ms）
      dead: false,                        // 是否已崩溃
      deadReason: ''
    };
  }

  function clamp(v) { return v < 0 ? 0 : (v > 100 ? 100 : v); }

  /* ---------- 一步更新 ----------
   * server   : 服务器状态对象（就地修改）
   * attack   : { udp: 强度, syn: 强度, http: 强度, amp: 强度 }  每个 0..∞（0~100 量级的强度）
   * defense  : { limit: 0..1, clean: 0..1, scale: 0..1, cdn: 0..1 }  各防御生效比例
   * dt       : 步长（秒）
   * 返回本次变化摘要
   */
  function step(server, attack, defense, dt) {
    defense = defense || {};
    var before = { bw: server.bw, conn: server.conn, cpu: server.cpu, queue: server.queue };

    // 1) 攻击注入：每种攻击打到它对应的资源
    var aUdp  = attack.udp  || 0;
    var aSyn  = attack.syn  || 0;
    var aHttp = attack.http || 0;
    var aAmp  = attack.amp  || 0;

    // 2) 防御作用：不同防御对不同攻击的削弱程度
    //    limit(限速)   : 主要压 HTTP/SYN 的高频请求
    //    clean(清洗)   : 对流量型/放大有效，贵、加延迟
    //    scale(扩容)   : 直接提高带宽承载（相当于多扛流量）
    //    cdn(隐藏源站): 对直接 IP 攻击（多数流量型）有效，对应用层无效
    var lim = defense.limit || 0;
    var cln = defense.clean || 0;
    var scl = defense.scale || 0;
    var cdn = defense.cdn || 0;

    // 每条攻击的“有效注入” = 注入 × (1 - 对应防御削减)
    var effUdp  = aUdp  * (1 - 0.55 * cln) * (1 - 0.25 * cdn) * (1 - 0.4 * scl);
    var effSyn  = aSyn  * (1 - 0.35 * lim) * (1 - 0.35 * cln);
    var effHttp = aHttp * (1 - 0.55 * lim) * (1 - 0.15 * cln);
    var effAmp  = aAmp  * (1 - 0.5  * cln) * (1 - 0.3 * cdn);

    // 3) 资源增加（攻击压入） + 自然恢复（服务器自身处理能力）
    //    恢复速率按资源不同：队列恢复最快、连接表较慢
    var RECOVER = { bw: 4.0, conn: 2.2, cpu: 3.2, queue: 5.0 };
    server.bw    = clamp(server.bw    + effUdp  * dt - RECOVER.bw    * dt);
    server.conn  = clamp(server.conn  + effSyn  * dt - RECOVER.conn  * dt);
    server.cpu   = clamp(server.cpu   + effHttp * dt - RECOVER.cpu   * dt);
    server.queue = clamp(server.queue + effAmp  * dt - RECOVER.queue * dt);

    // 4) 正常请求延迟：由最高占用的资源推导（谁先红看谁）
    var peak = Math.max(server.bw, server.conn, server.cpu, server.queue);
    server.lat = Math.round(12 + Math.pow(peak / 100, 2) * 1800);

    // 5) 崩溃判定：任一资源满
    if (!server.dead) {
      if (server.bw >= 100)    { server.dead = true; server.deadReason = '带宽被打满，合法流量进不来'; }
      else if (server.conn >= 100) { server.dead = true; server.deadReason = '半连接队列占满，新连接被丢弃'; }
      else if (server.cpu >= 100)  { server.dead = true; server.deadReason = 'CPU 中断占用打满，处理不过来了'; }
      else if (server.queue >= 100){ server.dead = true; server.deadReason = '队列溢出，请求被丢弃'; }
    }

    return {
      delta: {
        bw: server.bw - before.bw,
        conn: server.conn - before.conn,
        cpu: server.cpu - before.cpu,
        queue: server.queue - before.queue
      },
      peak: peak,
      lat: server.lat,
      dead: server.dead,
      deadReason: server.deadReason
    };
  }

  /* 哪个资源最红（用于“先红的是谁”→ 反推攻击类型） */
  function hottest(server) {
    var m = -1, k = null;
    var res = ['bw', 'conn', 'cpu', 'queue'];
    for (var i = 0; i < res.length; i++) {
      if (server[res[i]] > m) { m = server[res[i]]; k = res[i]; }
    }
    return { resource: k, value: m };
  }

  /* 由最红资源反推攻击类型 */
  function likelyAttack(server) {
    var h = hottest(server);
    for (var id in ATTACKS) if (ATTACKS[id].resource === h.resource) return id;
    return null;
  }

  /* 重置服务器 */
  function reset(server) {
    server.bw = 0; server.conn = 0; server.cpu = 0; server.queue = 0;
    server.lat = 12; server.dead = false; server.deadReason = '';
    return server;
  }

  var ENGINE = {
    ATTACKS: ATTACKS,
    RESOURCES: RESOURCES,
    DIFFICULTY: DIFFICULTY,
    createServer: createServer,
    step: step,
    hottest: hottest,
    likelyAttack: likelyAttack,
    reset: reset,
    clamp: clamp
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;
  global.ENGINE = ENGINE;
})(typeof window !== 'undefined' ? window : globalThis);
