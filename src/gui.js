import Rand from "./rand.js";
import { VERSION, Any, Sudoku, xyb } from "./sudoku.js";

class Game {
  static Wait     = 0;
  static Play     = 1;
  static Pause    = 2;
  static End      = 4;
  static Load     = 5;
  /**
   * @constructor
   * @property {number} _state
   * @property {Array<Event>} tool_evt
   * @property {Array<Event>} cell_evt
   * @property {number} tool_bit
   * @property {Sudoku} sudoku
   * @property {number} start_time
   * @property {number} pause_start
   * @property {number} pause_sum
   */
  constructor() {
    this._state = Game.Wait;
    //
    this.tool_evt = [];
    this.cell_evt = [];
    this.tool_bit = -1;
    //
    this.sudoku = null;
    // timer
    this.start_time  = 0;
    this.pause_start = 0;
    this.pause_sum   = 0;
  }

  get state() { return this._state; }

  /**
   * @param {number} pos
   * @return {number} ビット位置(1~9)
   */
  q2n(pos) {
    return 32 - Math.clz32(this.sudoku.que[pos]);
  }

  erase_red() {
    if (this.red === undefined || this.red.size === 0) return;
    for (let p of [...this.red]) {
      const cell = document.getElementById(`cell_${p}`);
      cell.classList.remove('warn', 'xybox');
      if (this.sudoku.que[p] === Any) cell.classList.add('user');
    }
    this.red = new Set();
  }

  erase_cell(tar) {
    tar.classList.remove('n0','n1','n2','n3','n4','n5','n6','n7','n8','n9');
  }

  check_tool() {
    const counter = [0, 0,0,0,0,0,0,0,0,0];
    for (let i = 0; i < 81; ++i) {
      if (this.game[i] !== Any)
        counter[ 32 - Math.clz32(this.game[i]) ] += 1;
    }
    for (let i = 1; i <= 9; ++i) {
      const tool = document.getElementById(`tool_${i}`);
      if (counter[i] === 9) {
        if (!tool.classList.contains('nashi')) tool.classList.add('nashi');
      } else {
        if (tool.classList.contains('nashi')) tool.classList.remove('nashi');
      }
    }
  }

  /**
   * ボードを初期化
   */
  init_board() {
    this.cell_event = e => {
      if (this.state !== Game.Play) return;
      // クリックしたとき
      const pos = Number(e.target.dataset.pos); // data-pos
      //console.assert(pos !== NaN && pos >= 0 && pos <= 80, `click event: pos = ${pos}`);
      this.erase_red();
      // イベントがセットされるのは que[pos] === Any だけ
      if (this.tool_num === 0 && this.game[pos] !== Any) {
        this.game[pos] = Any;
        const tar = document.getElementById(`cell_${pos}`);
        //console.assert(tar !== undefined, `tar=${tar}, pos=${pos}`);
        this.erase_cell(tar);
        tar.classList.add('n0');
        xyb(pos, p => {
          if (this.red.has(p)) return;
          this.red.add(p);
          const tar = document.getElementById(`cell_${p}`);
          // 背景色が変わるだけなので削除しなくてよい
          //if (tar.classList.contains('user')) tar.classList.remove('user');
          tar.classList.add('xybox');
        }, this.sudoku.use_cross);
        this.check_tool();
      } else {
        const bit = 1 << (this.tool_num - 1);
        if (this.game[pos] === bit) { return; }
        xyb(pos, p => {
          if (pos === p) return;
          if (this.game[p] === bit && !this.red.has(p)) {
            this.red.add(p);
            const tar = document.getElementById(`cell_${p}`);
            if (tar.classList.contains('user')) tar.classList.remove('user');
            tar.classList.add('warn');
          }
        }, this.sudoku.use_cross);
        if (this.red.size === 0) {
          this.game[pos] = bit;
          if (this.sudoku.ans[pos] !== bit) console.log(`debug-hint: ${pos}`);
          const tar = document.getElementById(`cell_${pos}`);
          //console.assert(tar !== undefined, `tar=${tar}, pos=${pos}`);
          this.erase_cell(tar);
          tar.classList.add(`n${this.tool_num}`, 'user');
          this.check_tool();
          this.check_end();
        }
      }
    };
    //////////////////////////////////////////////////////////////////////////
    const CLS = [
      'n0', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9',
      'user', 'xybox', 'warn',
    ];
    for (let pos = 0; pos < 81; ++pos) {
      const cell = document.getElementById(`cell_${pos}`);
      cell.classList.remove(...CLS);
      const is_any = this.sudoku.que[pos] === Any;
      if (this._state === Game.Load) {
        // URLからロードしてるなら数値を隠す
        cell.classList.add('n0');
      } else {
        // そうでないならすぐにゲームが始まるので数字を表示する
        cell.classList.add(is_any? 'n0': `n${this.q2n(pos)}`);
      }
      if (is_any) {
        cell.addEventListener('click', this.cell_event);
      }
    }
  }

  init_tool() {
    this.tool_evt = [];
    this.tool_num = -1;
    this.tool_event = e => {
      const tar = e.target;
      if (this.state !== Game.Play ||
        tar.classList.contains('tool-sel') ||
        tar.classList.contains('nashi')) return;
      ///////////////////
      for (let i = 0; i <= 9; ++i) {
        const t = document.getElementById(`tool_${i}`);
        if (tar === t) {
          this.tool_num = i;
        } else if (t.classList.contains('tool-sel')) {
          t.classList.remove('tool-sel');
        }
      }
      tar.classList.add('tool-sel');
    };
    for (let i = 0; i <= 9; ++i) {
      const tool = document.getElementById(`tool_${i}`);
      tool.addEventListener('click', this.tool_event);
      if (tool.classList.contains('tool-sel')) this.tool_num = i;
    }
    if (this.tool_num === -1) throw new Error('panic');
  }

  check_end() {
    for (let i = 0; i < 81; ++i) {
      if (this.game[i] !== this.sudoku.ans[i]) return;
    }
    const score = this.time2str();
    this.remove_all_events();
    clearInterval(this.timer_id);
    this._state = Game.End;
    alert(`ゲーム終了\n${score}`);
    document.getElementById('txt_area').textContent = score;
    const but = document.getElementById('pause_but');
    but.classList.remove('mode-start', 'mode-pause');
    but.classList.add('mode-reload');
  }

  remove_all_events() {
    for (let i = 0; i < 81; ++i) {
      if (i <= 9) {
        const tool = document.getElementById(`tool_${i}`);
        tool.removeEventListener('click', this.tool_event);
        if (i !== 0) tool.classList.remove('nashi');
      }
      const cell = document.getElementById(`cell_${i}`);
      cell.removeEventListener('click', this.cell_event);
    }
  }

  time2str() {
    const t_pad = n => String(n).padStart(2, '0');
    //
    const ms = Date.now() - this.start_time - this.pause_sum;
    const tsec  = Math.trunc(ms / 1000);
    const hours = Math.min(9, Math.trunc(tsec / 3600));
    const mins  = Math.trunc((tsec % 3600) / 60);
    const sec   = tsec % 60;
    return hours > 0 ? `${t_pad(hours)}:${t_pad(mins)}:${t_pad(sec)}`:
      `${t_pad(mins)}:${t_pad(sec)}`;
  }

  show_time() {
    const tm = this.time2str();
    document.getElementById('txt_area').textContent = tm;
  }

  init_link() {
    const params = {
      seed: this.sudoku.rnd.seed.toString(16),
      low: this.sudoku.opt_low,
      ver: VERSION.slice(0, 1),
    };
    if (this.sudoku.use_cross || this.sudoku.use_slim) {
      params.flag = `${this.sudoku.use_cross?'c':''}${this.sudoku.use_slim?'s':''}`;
    }
    const base = window.location.origin + window.location.pathname;
    const sp   = '?' + (new URLSearchParams(params).toString());
    const url  = base.slice(-1) === '/'? base + sp: base + '/' + sp;
    console.log(url);
    //
    const link = document.createElement('a');
    link.href = url;
    link.textContent = `[この問題 (0x${params.seed}) をコピー]`;
    link.addEventListener('click', e => {
      e.preventDefault();
      navigator.clipboard.writeText(url).then(()=>{
        alert('コピーしました。');
      }).catch(err => {
        alert(`コピーできませんでした\n${err.message}`);
      });
    });
    const lh = document.getElementById('link_here');
    lh.textContent = '';
    lh.appendChild(link);
  }

  init(rnd_, use_slim_, use_cross_, opt_low_) {
    const rnd       = rnd_ ?? new Rand();
    const use_slim  = use_slim_  ?? document.getElementById('use_slim').checked;
    const use_cross = use_cross_ ?? document.getElementById('use_cross').checked;
    const opt_low   = opt_low_   ?? Number( document.getElementById('opt_low').value );
    console.log(`-l${opt_low} -${use_cross?'c':''}${use_slim?'d':''}s 0x${rnd.seed.toString(16)}`);
    // 非表示に
    document.getElementById('init-form').style.display = 'none';
    const txt = document.getElementById('txt_area');
    txt.style.display = 'block';
    txt.textContent = '00:00';
    // title
    document.getElementById('tit_txt').textContent =
      use_cross? '数独Ｘ': '数独';
    //
    const lst = [];
    for (let i = 0; i < opt_low; ++i) {
      const s = new Sudoku(rnd, use_slim, use_cross, opt_low);
      lst.push(s);
    }
    lst.sort((a,b) => a.hints - b.hints);
    this.sudoku = lst[0];
    console.log(`Hints: ${this.sudoku.hints}`);
    this.init_link();
    //
    this.game = [...this.sudoku.que];
    this.red = new Set();
    this.init_tool();
    this.init_board();
  }

  show_game() {
    this.red = new Set();
    for (let i = 0; i < 81; ++i) {
      const cell = document.getElementById(`cell_${i}`);
      this.erase_cell(cell);
      cell.classList.remove('user', 'warn', 'xybox');
      if (this.game[i] !== Any) {
        cell.classList.add(`n${32 - Math.clz32(this.game[i])}`);
        if (this.sudoku.que[i] === Any) cell.classList.add('user');
      }
    }
  }

  hide_game() {
    this.red = new Set();
    for (let i = 0; i < 81; ++i) {
      const cell = document.getElementById(`cell_${i}`);
      this.erase_cell(cell);
      cell.classList.remove('user', 'warn', 'xybox');
      cell.classList.add('n0');
    }
  }

  pause_or_resume(e) {
    switch (this.state) {
      case Game.Wait:
        this.init();
        // *** BREAK しないで次へ ***
      case Game.Load:
        this.show_game();
        e.target.classList.remove('mode-start');
        e.target.classList.add('mode-pause');
        this._state = Game.Play;
        this.start_time  = Date.now();
        this.pause_sum   = 0;
        this.pause_start = 0;
        //
        this.timer_id = setInterval(this.show_time.bind(this), 1000);
        break;
      case Game.Play:
        // ポーズする
        e.target.classList.remove('mode-pause');
        e.target.classList.add('mode-start');
        this.pause_start = Date.now();
        this._state = Game.Pause;
        clearInterval(this.timer_id);
        this.hide_game();
        break;
      case Game.Pause:
        // ポーズから復帰
        e.target.classList.remove('mode-start');
        e.target.classList.add('mode-pause');
        this.pause_sum += Date.now() - this.pause_start;
        this._state = Game.Play;
        this.timer_id = setInterval(this.show_time.bind(this), 1000);
        this.show_game();
        break;
      case Game.End:
        // timer は停止している
        // スコアは算出されている
        // => ゲーム終了済画面から最初に戻る処理をここに
        e.target.classList.remove('mode-reload');
        e.target.classList.add('mode-start');
        document.getElementById('txt_area').style.display = 'none';
        document.getElementById('init-form').style.display = 'block';
        // Load の有無を無視して最初に戻る
        this._state = Game.Wait;
        break;
      default:
        throw new Error(`Unknown state: ${this.state}`);
    }
  }

  may_load() {
    const p = new URLSearchParams(window.location.search);
    // 少なくとも ver = '0' かつ seed があればロード可能
    if (p.has('ver') && p.get('ver') === '0' &&
      p.has('seed') && /^[0-9a-fA-F]+$/.test(p.get('seed'))) {
      const seed = parseInt(p.get('seed'), 16);
      let use_cross = false;
      let use_slim  = false;
      let opt_low   = 1;
      if (p.has('flag') && /^[cs]+$/.test(p.get('flag'))) {
        const flg = p.get('flag');
        use_cross = flg.includes('c');
        use_slim  = flg.includes('s');
      }
      if (p.has('low') && /^[1-9][0-9]*$/.test(p.get('low'))) {
        opt_low = parseInt(p.get('low'));
        if (opt_low <= 0 || opt_low > 100) {
          const msg = `url に異常な値 ${opt_low} を検出。\n動作を停止します。`;
          alert(msg);
          throw new Error(msg);
        }
      }
      const rnd = new Rand(seed);
      this._state = Game.Load;
      this.init(rnd, use_slim, use_cross, opt_low);
    }
  }
}

//////////////////////////////////////////////////////////////////////////////
// start
window.onload = () => {
  const game = new Game();
  game.may_load();
  document.getElementById('pause_but').addEventListener('click', game.pause_or_resume.bind(game));
};

