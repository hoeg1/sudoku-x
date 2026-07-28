import { cursorTo, clearLine } from 'node:readline';
import { styleText, parseArgs } from 'node:util';
import Rand from "./src/rand.js";
import { Sudoku, is_single, is_same_dat, Any, p2xy, xyb, VERSION } from './src/sudoku.js';

/**
 * 問題または解答を描画
 * @param {Sudoku}   sd
 * @param {boolean} [is_ans] 答えを表示？
 */
const draw_quiz = (sd, is_ans=false) => {
  if (!is_ans) {
    console.clear();
  }
  const dat = is_ans? sd.ans: sd.que;
  const bar = '+---------'.repeat(3) + '+';
  let tos = bar + '\n';
  for (let y = 0; y < 9; ++y) {
    let s = '|';
    for (let x = 0; x < 9; ++x) {
      const pos = x + y * 9;
      const cur = dat[pos];
      const n   = is_single(cur)? String(32 - Math.clz32(cur)): '_';
      s += ` ${is_ans? styleText(sd.que[pos] === Any? 'blue': 'none', n): n} `;
      if (x === 2 || x === 5 || x === 8) {
        s += '|';
      }
    }
    tos += s + '\n';
    if (y === 2 || y === 5 || y === 8) tos += bar + '\n';
  }
  const header = `[${sd.hints}] ${sd.opt_low===0?'':`-l ${sd.opt_low} `}-${sd.use_cross?'c':''}${sd.use_slim?'d':''}`;
  tos += styleText('dim', `${header}s 0x${sd.rnd.seed.toString(16).toUpperCase()}\n`);
  process.stdout.write(tos);
};

/**
 * ９ｘ９座標を画面上のx位置に翻訳
 * @constant {Array<number}
 */
const XP = [2, 5, 8, 12, 15, 18, 22, 25, 28];
/**
 * ９ｘ９座標を画面上のy位置に翻訳
 * @constant {Array<number}
 */
const YP = [1, 2, 3, 5, 6, 7, 9, 10, 11];

/**
 * 論理的なカーソル位置から具体的なカーソル位置へカーソルを移動
 * @param {number} x  0~8
 * @param {number} y  0~8
 */
const move_cursor = (x, y) => {
  cursorTo(process.stdout, XP[x], YP[y]);
};

/**
 * １マスを書き換える
 * @param {number} x
 * @param {number} y
 * @param {string} ch     書き換えたあとの１文字
 * @param {string} color  その色
 */
const redraw_at = (x, y, ch, color) => {
  move_cursor(x, y);
  const col_ch = styleText(color, String(ch));
  process.stdout.write(col_ch);
};


/**
 * ゲームループ
 * setRawMode(true) により、この関数は明示しなければ終了しなくなる
 * @param {Sudoku} sd
 */
const game_loop = sd => {
  draw_quiz(sd);
  let game = [...sd.que];
  let yn_mode = 0;
  let xpos = 0;
  let ypos = 0;
  let colord = new Set();

  // カーソルを初期位置に
  for (let i = 0; i < 81; ++i) {
    if (game[i] === Any) {
      [xpos, ypos] = p2xy(i);
      break;
    }
  }
  move_cursor(xpos, ypos);

  // ハイライトを消す
  const reset_colord = () => {
    if (colord.size === 0) return;
    for (let p of [...colord]) {
      const [x, y] = p2xy(p);
      const f = game[p] === Any;
      redraw_at(x, y,
        f? '_': String(32 - Math.clz32(game[p])),
        !f && sd.que[p] === Any? 'blue': 'none');
    }
    move_cursor(xpos, ypos);
    colord = new Set();
  };

  // TIME周り
  const start_time = performance.now();
  let   pause_start = 0.0;
  let   pause_sum   = 0.0;
  /**
   * @return {number} 経過時刻を返す
   */
  const calc_ms = () => performance.now() - start_time - pause_sum;

  /**
   * @param {number} n
   * @return {string} n を２文字ゼロ埋め
   */
  const t_pad = n => String(n).padStart(2, '0');
  /**
   * 時刻を描画
   */
  const time_to_str = () => {
    const ms = calc_ms();
    //
    const tsec  = Math.trunc(ms / 1000);
    const hours = Math.min(9, Math.trunc(tsec / 3600));
    const mins  = Math.trunc((tsec % 3600) / 60);
    const sec   = tsec % 60;
    return hours > 0 ? `${hours}:${t_pad(mins)}:${t_pad(sec)}`:
      `${t_pad(mins)}:${t_pad(sec)}`;
  };

  /**
   * あるカーソル下の数字すべてをハイライト
   * @param {number} pos  0~80
   */
  const on_focus = () => {
    const pos = xpos + ypos * 9;
    if (game[pos] !== Any) {
      const tar = game[pos];
      for (let i = 0; i < 81; ++i) {
        if (!colord.has(i) && game[i] !== Any && game[i] === tar) {
          colord.add(i);
          const [x, y] = p2xy(i);
          redraw_at(x, y, 32 - Math.clz32(game[i]), 'green');
        }
      }
    }
    // いずれにしろ
    move_cursor(xpos, ypos);
  };

  // タイマの更新
  setInterval(() => {
    //+---------+ .:..:.. +---------+
    //+---------+- ..:.. -+---------+
    if (yn_mode === 3) return; // pause
    const txt = ` ${time_to_str()} `;
    const is_h = txt.length > 7;
    cursorTo(process.stdout, is_h? 11: 12, 0);
    process.stdout.write(txt);
    if (yn_mode === 0) move_cursor(xpos, ypos);
    else cursorTo(process.stdout, 0, 15);
  }, 1000);


  ///////////////////////////////////////////////////////////////////////////

  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');

  ////////////////////////////////////////////////////
  // キーイベントを設定
  process.stdin.on('data', key => {
    if (key === '\u0003') {
      // 状況によらず強制終了
      cursorTo(process.stdout, 0, 14);
      process.stdout.write('> 強制終了しました\n');
      process.stdin.setRawMode(false);
      process.exit(-1);
    }
    ////////////////////////////////////////////////////
    // yn_mode で反応をわける
    if (yn_mode === 0) { // 通常モード
      // 基本的に、なにかやったらハイライトを消す
      reset_colord();
      /////////////////////////////////////////////////////
      // 移動コマンド
      if (key === 'k' || key === 'w' || key === '\u001b[A') {
        ypos -= 1;
        if (ypos < 0) ypos = 8;
        on_focus();
      } else
      if (key === 'j' || key === 's' || key === '\u001b[B') {
        ypos += 1;
        if (ypos > 8) ypos = 0;
        on_focus();
      } else
      if (key === 'l' || key === 'd' || key === '\u001b[C') {
        xpos += 1;
        if (xpos > 8) xpos = 0;
        on_focus();
      } else
      if (key === 'h' || key === 'a' || key === '\u001b[D') {
        xpos -= 1;
        if (xpos < 0) xpos = 8;
        on_focus();
      } else
      /////////////////////////////////////////////////////
      // 設置コマンド
      if (key === '0' || key === 'e' || key === '_') {
        const pos = xpos + ypos * 9;
        if (sd.que[pos] === Any) {
          game[pos] = Any;
          redraw_at(xpos, ypos, '_', 'none');
          move_cursor(xpos, ypos);
        }
      } else
      if (/^[1-9]$/.test(key)) {
        const pos = xpos + ypos * 9;
        if (sd.que[pos] === Any) {
          const bit = 1 << (parseInt(key) - 1);
          xyb(pos, p => {
            if (game[p] === bit && !colord.has(p)) {
              colord.add(p);
              const [x, y] = p2xy(p);
              redraw_at(x, y, key, 'red');
            }
          }, sd.use_cross);
          move_cursor(xpos, ypos);
          if (colord.size === 0) {
            game[pos] = bit; // 矛盾なしならセット
            redraw_at(xpos, ypos, key, 'blue');
            move_cursor(xpos, ypos);
            // 終了したか？
            if ( is_same_dat(sd.ans, game) ) {
              const score = Math.trunc( calc_ms() / 1000 ); // sec
              const txt = time_to_str();
              cursorTo(process.stdout, 0, 14);
              process.stdout.write(`タイム: ${txt}\n`);
              process.stdin.setRawMode(false);
              process.exit(score); // 秒数を返す
            } else {
              on_focus();
            }
          } // end 矛盾なし
        }
      } else
      /////////////////////////////////////////////////////
      // 特殊コマンド
      if (key === 'g') {
        xyb(xpos + ypos * 9, p => {
          if (!colord.has(p) && game[p] !== Any) {
            colord.add(p);
            const [x, y] = p2xy(p);
            redraw_at(x, y, 32 - Math.clz32(game[p]), 'green');
          }
        }, sd.use_cross);
        move_cursor(xpos, ypos);
      } else
      if (key === 'C') {
        cursorTo(process.stdout, 0, 14);
        process.stdout.write('最初からやり直しますか？ y/n\n');
        yn_mode = 1;
      } else
      if (key === 'X') {
        cursorTo(process.stdout, 0, 14);
        process.stdout.write('諦めて正解を表示しますか？ y/n\n');
        yn_mode = 2;
      } else
      if (key === 'p') {
        // ポーズ開始時刻を記録
        pause_start = performance.now();
        // パズルを隠す
        console.clear();
        console.log("ポーズ中: 'p' で再開");
        // 再開するまで yn_mode = 3 にする
        yn_mode = 3;
      } else
      // チート **************************************************************
      if (key === '?') {
        // 正解ではないマスを赤く表示する
        for (let i = 0; i < 81; ++i) {
          if (game[i] !== Any && sd.ans[i] !== game[i]) {
            colord.add(i);
            const [x, y] = p2xy(i);
            redraw_at(x, y, 32 - Math.clz32(game[i]), 'red');
          }
        }
        move_cursor(xpos, ypos);
      } // else
      // if (key === foo) { command... }
    } else /* この else をなくすとkeyが二重に解釈されて意味不明な動作をする */
    //////////////////////////////////////////////////////////////////////////
    if (yn_mode === 1) { // 最初から
      if (key === 'y') {
        game = [...sd.que]; // reset
        draw_quiz(sd, false);
      } else {
        cursorTo(process.stdout, 0, 14);
        clearLine(process.stdout, 0);
      }
      // いずれにしてもカーソルをリセット
      move_cursor(xpos, ypos);
      yn_mode = 0;
    } else if (yn_mode === 2) { // 正解を表示して終了
      if (key === 'y') {
        draw_quiz(sd, true);
        process.stdin.setRawMode(false);
        process.exit(-2);
      } else {
        cursorTo(process.stdout, 0, 14);
        clearLine(process.stdout, 0);
        move_cursor(xpos, ypos);
        yn_mode = 0;
      }
    } else if (yn_mode === 3) { // ポーズ中
      if (key === 'p') { // ゲーム再開
        const sa = performance.now() - pause_start;
        pause_sum += sa;
        draw_quiz(sd, false);
        // カーソル位置をリセット
        move_cursor(xpos, ypos);
        yn_mode = 0;
      }
    }
    // else if (yn_mode === 4) {...}
  });
};

//////////////////////////////////////////////////////////////////////////////
// main - 引数を解析
(function(){
  const { values } = parseArgs({
    options: {
      version: {
        type: 'boolean',
        short: 'v',
      },
      help: {
        type: 'boolean',
        short: 'h',
      },
      cross: {
        type: 'boolean',
        short: 'c',
      },
      difficult: {
        type: 'boolean',
        short: 'd',
      },

      seed: {
        type: 'string',
        short: 's',
      },

      low: {
        type: 'string',
        short: 'l',
      },
    },
  });
  //////////////////////////////////////////////
  if (values.help) {
    console.log(`【オプション】
  --version, -v    バージョンを表示します
  --help, -h       このヘルプを表示します

  --cross, -c      「ナナメでも１〜９」を有効にします
  --difficult, -d   問題のヒント数を減らします

  --seed, -s       １以上の 10進数 または '0xFF' のような 16進数 でゲームIDを
                   指定します

  --low, -l N      問題候補を N 個作り、最もヒント数の少ない問題を出題します
                   N が多いほど計算に時間がかかります

【ルール】
　9x9 のマス目に１〜９の数字を矛盾なく記入するパズルゲームです。
　各行・各列と 3x3 のブロックにはそれぞれ１〜９の数字がひとつだけ入ります。
　「ナナメ」を有効にした場合、行列と同様に袈裟懸けと逆袈裟の９マスのラインにつ
いても１〜９の数字がひとつだけ入ります。
　空白マスをすべて埋め、問題に正解するまでのタイムを競います。

【操作方法】
  ↑, w or k ... カーソルを 上 に
  ↓, s or j ... カーソルを 下 に
  ←, a or h ... カーソルを 左 に
  →, d or l ... カーソルを 右 に移動させます。
                 ※移動後の足元が数字なら同じ数字がハイライトされます。

         1-9 ... カーソル下が空白または自分が書き込んだ数ならその数字を書き込み
                 ます。
                 ただし、その時点でのあなたの解答と矛盾する書き込みは無視され、
                 矛盾する数を持つすべてのマスが赤く警告されます。
                 無矛盾であれば書き込んだ数字がハイライトされます。
                 すべてのマス目に正答したらゲーム終了で、呼び出し元に自然数を
                 返します。値はクリアまでにかかった秒数です。

           g ... カーソルのマスに関わるすべての数字マスをハイライトします。
                 そのマスに少なくとも入らない数字を知ることができます。

   0, e or _ ... 書いた数字（青色）を消して _ に戻します。
   Shift + C ... これまでの書き込み（青色）をすべて消します。

           p ... タイマーを停止 / 再開します。

   Shift + X ... 諦めて正解を表示させ、負の値でゲームを終了します。
    Ctrl + C ... ゲームを強制終了します。呼び出し元に負の値を返します。

           ? ... 正解とは異なるすべてのマスを赤くハイライトします。
                 ※デバッグ用のチート機能です。使うかどうかは任意です。
`);
    return;
  }
  // ver
  if (values.version) {
    console.log(`Sudoku v${VERSION}`);
    return;
  }


  ///////////////////////////////////////////////////////////////////////////
  // seed
  let seed = Math.trunc( Math.random() * 123456789 ) + 1;
  if (values.seed !== undefined) {
    const s = values.seed;
    const ty = /^0x[a-fA-F0-9]+$/.test(s)? 16: /^[1-9][0-9]+$/.test(s)? 10: -1;
    if (ty === -1) {
      console.error(`'${s}' をパースできません`);
      return;
    }
    const k = parseInt(s, ty);
    if (k !== 0) seed = k;
  }
  // 基本オプション
  const use_cross = values.cross;
  const use_slim  = values.difficult;

  ///////////////////////////////////////////

  const rnd = new Rand(seed);
  let opt_low = 1;
  //
  if (values.low !== undefined) {
    const s = values.low;
    const ty = /^0x[a-fA-F0-9]+$/.test(s)? 16: /^[1-9][0-9]*$/.test(s)? 10: -1;
    if (ty === -1) {
      console.error(`'${s}' をパースできません`);
      return;
    }
    const n = parseInt(s, ty);
    if (n <= 0) { console.error(`--low ${s} は１以上の数値にしてください`); return; }
    opt_low = n;
  }

  const lst = [];
  for (let i = 0; i < opt_low; ++i) {
    const sudoku = new Sudoku(rnd, use_slim, use_cross, opt_low);
    lst.push(sudoku);
  }
  // ベストを採用 or opt_low == 1 なら１つだけ生成されたソレ
  lst.sort( (a,b) => a.hints - b.hints );
  game_loop( lst[0] );
})();

