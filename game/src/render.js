// All drawing: arena, ship, drones, shards, particles and the HUD. The HUD is
// painted on the canvas so every screenshot carries it: score across the top,
// lives as ship icons in the top-left corner, wave in the top-right, and the
// game-over panel keeps the HUD visible behind it with the final score.
import { H, W } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function shipPath(ctx, x, y, angle, r) {
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * r * 1.4, y + Math.sin(angle) * r * 1.4);
  ctx.lineTo(x + Math.cos(angle + 2.5) * r, y + Math.sin(angle + 2.5) * r);
  ctx.lineTo(x + Math.cos(angle + Math.PI) * r * 0.7, y + Math.sin(angle + Math.PI) * r * 0.7);
  ctx.lineTo(x + Math.cos(angle - 2.5) * r, y + Math.sin(angle - 2.5) * r);
  ctx.closePath();
}

function poly(ctx, x, y, r, n, rot) {
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawHud(s, best) {
    // Top bar.
    ctx.fillStyle = 'rgba(5, 8, 20, 0.72)';
    ctx.fillRect(0, 0, W, 52);
    ctx.strokeStyle = '#24304f';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 52.5);
    ctx.lineTo(W, 52.5);
    ctx.stroke();

    // Lives: ship icons, top-left, labelled.
    ctx.fillStyle = '#8affc1';
    ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHIPS', 16, 18);
    for (let i = 0; i < s.lives; i++) {
      shipPath(ctx, 88 + i * 26, 18, -Math.PI / 2, 9);
      ctx.fillStyle = '#8affc1';
      ctx.fill();
    }
    ctx.fillStyle = '#5b6b8c';
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`CREDITS ${Math.max(s.lives, 0)}`, 16, 38);

    // Score: top-centre, big.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(s.score).padStart(6, '0'), W / 2, 20);
    ctx.fillStyle = '#8b98b8';
    ctx.font = '11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('SCORE', W / 2, 42);

    // Wave: top-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#7ee8fa';
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`WAVE ${s.wave}`, W - 16, 18);
    ctx.fillStyle = '#8b98b8';
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`SHARDS ${s.shards}   KILLS ${s.kills}`, W - 16, 38);

    // Combo meter under the score.
    if (s.combo > 1) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff9de2';
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`COMBO x${s.combo}`, W / 2, 68);
      ctx.fillStyle = 'rgba(255,157,226,0.35)';
      ctx.fillRect(W / 2 - 40, 76, 80 * Math.max(s.comboTimer / 3, 0), 4);
    }

    // Active power timers, bottom-left.
    let ty = H - 18;
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px "Segoe UI", system-ui, sans-serif';
    if (s.shield > 0) {
      ctx.fillStyle = '#8affc1';
      ctx.fillText(`SHIELD ${Math.ceil(s.shield)}s`, 16, ty);
      ty -= 18;
    }
    if (s.rapidTimer > 0) {
      ctx.fillStyle = '#7ee8fa';
      ctx.fillText(`RAPID ${Math.ceil(s.rapidTimer)}s`, 16, ty);
      ty -= 18;
    }
    if (s.spreadTimer > 0) {
      ctx.fillStyle = '#ff9de2';
      ctx.fillText(`SPREAD ${Math.ceil(s.spreadTimer)}s`, 16, ty);
      ty -= 18;
    }
    // Dash readiness, bottom-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = s.dashCooldown <= 0 ? '#7ee8fa' : '#5b6b8c';
    ctx.fillText(s.dashCooldown <= 0 ? 'DASH READY [SHIFT]' : `DASH ${s.dashCooldown.toFixed(1)}s`, W - 16, H - 18);
    if (best > 0) {
      ctx.fillStyle = '#8b98b8';
      ctx.font = '12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`BEST ${best}`, W - 16, H - 38);
    }
  }

  function drawArena(s) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 620);
    g.addColorStop(0, '#0b1030');
    g.addColorStop(1, '#05060f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    for (const st of s.stars) {
      const a = 0.35 + 0.55 * Math.abs(Math.sin(st.tw));
      ctx.fillStyle = `rgba(190, 210, 255, ${a * st.z})`;
      ctx.fillRect(st.x, st.y, st.z > 0.7 ? 2 : 1, st.z > 0.7 ? 2 : 1);
    }
    // Arena frame.
    ctx.strokeStyle = 'rgba(60, 80, 140, 0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 60, W - 16, H - 68);
  }

  function drawShip(s) {
    const ship = s.ship;
    if (s.invuln > 0 && Math.floor(s.time * 12) % 2 === 0) return; // blink while invulnerable
    if (s.shield > 0) {
      ctx.strokeStyle = 'rgba(138, 255, 193, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x, ship.y, ship.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Engine flame.
    const flame = 10 + Math.random() * 8;
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath();
    ctx.moveTo(ship.x + Math.cos(ship.aim + Math.PI) * ship.radius, ship.y + Math.sin(ship.aim + Math.PI) * ship.radius);
    ctx.lineTo(ship.x + Math.cos(ship.aim + Math.PI + 0.4) * ship.radius * 0.6, ship.y + Math.sin(ship.aim + Math.PI + 0.4) * ship.radius * 0.6);
    ctx.lineTo(ship.x + Math.cos(ship.aim + Math.PI) * (ship.radius + flame), ship.y + Math.sin(ship.aim + Math.PI) * (ship.radius + flame));
    ctx.lineTo(ship.x + Math.cos(ship.aim + Math.PI - 0.4) * ship.radius * 0.6, ship.y + Math.sin(ship.aim + Math.PI - 0.4) * ship.radius * 0.6);
    ctx.closePath();
    ctx.fill();
    shipPath(ctx, ship.x, ship.y, ship.aim, ship.radius);
    ctx.fillStyle = '#7ee8fa';
    ctx.fill();
    ctx.strokeStyle = '#e8fbff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Cockpit.
    ctx.fillStyle = '#0b1030';
    ctx.beginPath();
    ctx.arc(ship.x + Math.cos(ship.aim) * 4, ship.y + Math.sin(ship.aim) * 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawEnemy(e) {
    const flash = e.flash > 0;
    if (e.kind === 'drifter') {
      poly(ctx, e.x, e.y, e.radius, 6, e.t * 0.6);
      ctx.fillStyle = flash ? '#ffffff' : '#b388ff';
      ctx.fill();
      ctx.strokeStyle = '#e2d4ff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#2a1650';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'darter') {
      const a = Math.atan2(e.vy, e.vx);
      ctx.fillStyle = flash ? '#ffffff' : '#ff5d8f';
      ctx.beginPath();
      ctx.moveTo(e.x + Math.cos(a) * e.radius * 1.5, e.y + Math.sin(a) * e.radius * 1.5);
      ctx.lineTo(e.x + Math.cos(a + 2.4) * e.radius, e.y + Math.sin(a + 2.4) * e.radius);
      ctx.lineTo(e.x + Math.cos(a - 2.4) * e.radius, e.y + Math.sin(a - 2.4) * e.radius);
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'spinner') {
      poly(ctx, e.x, e.y, e.radius, 4, e.t * 3);
      ctx.fillStyle = flash ? '#ffffff' : '#ffb020';
      ctx.fill();
      ctx.strokeStyle = '#ffe1a1';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#3a2500';
      ctx.beginPath();
      ctx.arc(e.x, e.y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'splitter') {
      poly(ctx, e.x, e.y, e.radius, 8, e.t * 0.4);
      ctx.fillStyle = flash ? '#ffffff' : '#4ade80';
      ctx.fill();
      ctx.strokeStyle = '#c9f7d6';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = '#0c2b16';
      ctx.beginPath();
      ctx.moveTo(e.x - e.radius * 0.6, e.y);
      ctx.lineTo(e.x + e.radius * 0.6, e.y);
      ctx.moveTo(e.x, e.y - e.radius * 0.6);
      ctx.lineTo(e.x, e.y + e.radius * 0.6);
      ctx.stroke();
    } else {
      // brute: big ringed hexagon
      poly(ctx, e.x, e.y, e.radius, 6, e.t * 0.3);
      ctx.fillStyle = flash ? '#ffffff' : '#ff3b5c';
      ctx.fill();
      ctx.strokeStyle = '#ffc2cc';
      ctx.lineWidth = 2;
      ctx.stroke();
      poly(ctx, e.x, e.y, e.radius * 0.55, 6, -e.t * 0.5);
      ctx.fillStyle = '#5c0a18';
      ctx.fill();
      // hp pips
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < e.hp; i++) {
        ctx.fillRect(e.x - e.hp * 5 + i * 10, e.y - e.radius - 12, 7, 3);
      }
    }
  }

  function drawWorld(s) {
    drawArena(s);
    for (const sh of s.shardsList) {
      const pulse = 0.7 + 0.3 * Math.sin(sh.t * 6);
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.t);
      ctx.fillStyle = `rgba(255, 209, 102, ${pulse})`;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 1;
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }
    for (const p of s.powerups) {
      const colors = { shield: '#8affc1', rapid: '#7ee8fa', spread: '#ff9de2' };
      const labels = { shield: 'S', rapid: 'R', spread: 'W' };
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13 + Math.sin(p.t * 5) * 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(5, 8, 20, 0.85)';
      ctx.fill();
      ctx.strokeStyle = colors[p.kind];
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = colors[p.kind];
      ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[p.kind], p.x, p.y + 0.5);
    }
    for (const e of s.enemies) drawEnemy(e);
    for (const b of s.bullets) {
      ctx.strokeStyle = '#ffe27a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (const p of s.particles) {
      ctx.globalAlpha = Math.max(p.ttl / p.max, 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    if (!s.over) drawShip(s);
    for (const f of s.floaters) {
      ctx.globalAlpha = Math.min(f.ttl, 1);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    if (s.waveBanner > 0) {
      ctx.globalAlpha = Math.min(s.waveBanner, 1);
      ctx.fillStyle = '#e8fbff';
      ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.waveBannerText, W / 2, H / 2 - 40);
      ctx.globalAlpha = 1;
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#2c3a5e';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  function draw(screen, s, best, score) {
    ctx.clearRect(0, 0, W, H);
    if (screen === SCREEN_TITLE) {
      drawArena(s);
      // A few drifting drones behind the title, for life.
      for (const e of s.enemies.slice(0, 8)) drawEnemy(e);
      panel(W / 2 - 330, 120, 660, 400);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7ee8fa';
      ctx.font = 'bold 58px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('NOVA HARVEST', W / 2, 200);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('SALVAGE THE SHARDS  ·  DODGE THE DRONES', W / 2, 236);
      ctx.fillStyle = '#c7d2e8';
      ctx.font = '16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('WASD / arrows — fly      Mouse — aim      Click / hold — fire', W / 2, 300);
      ctx.fillText('SHIFT — dash      P — pause      M — mute', W / 2, 328);
      ctx.fillStyle = '#8b98b8';
      ctx.font = '14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('Chain kills for combo x8. Grab shards for +25. Clear a wave for +250.', W / 2, 372);
      ctx.fillText('Shield, rapid fire and spread shot drop from wrecked drones.', W / 2, 396);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(best > 0 ? `BEST ${best}` : 'NO RUNS YET — FLY, PILOT', W / 2, 444);
      ctx.fillStyle = '#e8fbff';
      ctx.font = 'bold 18px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PRESS SPACE OR CLICK TO START', W / 2, 486);
      return;
    }
    drawWorld(s);
    drawHud(s, best);
    if (screen === SCREEN_PAUSED) {
      panel(W / 2 - 200, H / 2 - 90, 400, 180);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8fbff';
      ctx.font = 'bold 36px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PAUSED', W / 2, H / 2 - 14);
      ctx.fillStyle = '#8b98b8';
      ctx.font = '15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('P or Space to resume', W / 2, H / 2 + 28);
    }
    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(5, 6, 15, 0.55)';
      ctx.fillRect(0, 0, W, H);
      panel(W / 2 - 280, H / 2 - 170, 560, 340);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5d5d';
      ctx.font = 'bold 46px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('GAME OVER', W / 2, H / 2 - 108);
      ctx.fillStyle = '#8b98b8';
      ctx.font = '15px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(s.overReason, W / 2, H / 2 - 74);
      ctx.fillStyle = '#8b98b8';
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('FINAL SCORE', W / 2, H / 2 - 34);
      ctx.fillStyle = '#ffd166';
      ctx.font = 'bold 52px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(String(score).padStart(6, '0'), W / 2, H / 2 + 26);
      ctx.fillStyle = '#c7d2e8';
      ctx.font = '16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(`Reached wave ${s.wave}  ·  ${s.kills} drones down  ·  ${s.shards} shards  ·  Best combo x${s.bestCombo}`, W / 2, H / 2 + 66);
      ctx.fillStyle = score >= best && score > 0 ? '#8affc1' : '#8b98b8';
      ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(score >= best && score > 0 ? 'NEW BEST!' : `BEST ${best}`, W / 2, H / 2 + 100);
      ctx.fillStyle = '#e8fbff';
      ctx.font = 'bold 17px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('PRESS SPACE OR CLICK TO FLY AGAIN', W / 2, H / 2 + 140);
    }
  }

  return { draw };
}
