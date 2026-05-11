export class HUD {
  constructor() {
    this.kills = 0;
    this.wave  = 1;
    this._hp   = 100;
    this._maxHP = 100;
    this._hitFlash = false;

    this._healthFill = document.getElementById('health-fill');
    this._healthVal  = document.getElementById('health-val');
    this._ammoCur    = document.getElementById('ammo-current');
    this._ammoRes    = document.getElementById('ammo-reserve');
    this._killVal    = document.getElementById('kill-val');
    this._waveVal    = document.getElementById('wave-val');
    this._hitEl      = document.getElementById('hit-indicator');

    this._killFeed   = this._createKillFeed();
  }

  _createKillFeed() {
    const el = document.createElement('div');
    el.className = 'kill-feed';
    document.body.appendChild(el);
    return el;
  }

  reset() {
    this.kills = 0;
    this.wave  = 1;
    this._killVal.textContent = '0';
    this._waveVal.textContent = '1';
    this.setHP(100, 100);
    this.setAmmo(30, 90);
    this._killFeed.innerHTML = '';
  }

  update() {
    // flash decay handled by CSS animation
  }

  setHP(hp, max) {
    this._hp = hp;
    this._maxHP = max;
    const pct = Math.max(0, hp / max) * 100;
    this._healthFill.style.width = pct + '%';
    this._healthVal.textContent  = Math.ceil(hp);

    // Color shift: green → orange → red
    if (pct > 60)      this._healthFill.style.background = 'linear-gradient(90deg,#ff3030,#ff8800)';
    else if (pct > 30) this._healthFill.style.background = 'linear-gradient(90deg,#ff8800,#ffcc00)';
    else               this._healthFill.style.background = 'linear-gradient(90deg,#ff0000,#ff4400)';
  }

  setAmmo(cur, reserve) {
    this._ammoCur.textContent = cur;
    this._ammoRes.textContent = reserve;
    this._ammoCur.style.color = cur === 0 ? '#ff3030' : '#ffffff';
  }

  setWave(w) {
    this.wave = w;
    this._waveVal.textContent = w;
    // brief pulse animation
    this._waveVal.style.transform = 'scale(1.6)';
    setTimeout(() => { this._waveVal.style.transition = 'transform 0.3s'; this._waveVal.style.transform = 'scale(1)'; }, 50);
  }

  addKill() {
    this.kills++;
    this._killVal.textContent = this.kills;

    // Kill feed entry
    const entry = document.createElement('div');
    entry.className = 'kill-entry';
    entry.textContent = `ENEMY ELIMINATED  ×${this.kills}`;
    this._killFeed.appendChild(entry);
    setTimeout(() => entry.remove(), 2800);
  }

  flashDamage() {
    const el = this._hitEl;
    el.classList.remove('flash');
    void el.offsetWidth; // reflow
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 200);
  }
}
