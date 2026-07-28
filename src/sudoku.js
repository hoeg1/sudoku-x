import Rand from "./rand.js";

/**
 * @constant {string}
 */
export const VERSION = "0.0.1";



/**
 * 要素数８１の配列
 * @typedef {Array<number>} Dat
 */


/**
 * @constant {number}
 * どの数もあり得る状態。空白マス
 */
export const Any = 0b111111111;

/**
 * @param {number} x
 * @return {boolean} x の立っているビットがひとつだけなら真
 */
export const is_single = x => x > 0 && (x & (x - 1)) === 0;

/**
 * @param {number} pos     0から80
 * @return {Array<number>} pos を [x, y] に分解
 */
export const p2xy = (pos=-1) => {
  if (pos < 0 || pos >= 81) throw new RangeError(`pos = ${pos}`);
  return [pos % 9, Math.trunc(pos / 9)];
};

/**
 * @param {number} x       0から8
 * @param {number} y       0から8
 * @return {number}        [x, y] を pos に変換
 */
export const xy2p = (x=-1, y=-1) => {
  if (x < 0 || x >= 9) throw new RangeError(`x = ${x}`);
  if (y < 0 || y >= 9) throw new RangeError(`y = ${x}`);
  return x + y * 9;
};

/**
 * xybを呼んだとき、引数のpがどの文脈のpか
 * @typedef {Object} XYB
 * @property {number} XPos   左右
 * @property {number} YPos   上下
 * @property {number} BPos   ブロック
 * @property {number} CPos   ナナメ
 * @constant {XYB}
 */
const XYB = {
  XPos: 1,
  YPos: 2,
  BPos: 4,
  CPos: 8,
};

/**
 * @callback XYBFunc
 * @param {number} p     周囲の座標, スタート位置と重複するので適宜省くこと
 * @param {XYB}    type
 */

/**
 * pos の属する行・列・ボックス・ナナメ（有効なら）座標をfuncにわたす
 * @param {number}  pos
 * @param {XYBFunc} func
 * @param {boolean} use_cross
 */
export const xyb = (pos, func, use_cross) => {
  const [x, y] = p2xy(pos);
  const [bx, by] = [x - (x % 3), y - (y % 3)];
  const yp = y * 9;
  const g_kesa = x === y;
  const kesa   = (8 - x) === y;
  for (let i = 0; i < 9; ++i) {
    func(i + yp, XYB.XPos);
    func(x + i * 9, XYB.YPos);
    const [cbx, cby] = [i % 3, Math.trunc(i / 3)];
    func(bx + cbx + (by + cby) * 9, XYB.BPos);
    if (use_cross) {
      if (g_kesa) func(i + i * 9, XYB.CPos);
      if (kesa)   func((8 - i) + i * 9, XYB.CPos);
    }
  }
};

/**
 * dat に１つ数値を置いて、周囲にその数値が入らないことを伝播させる
 * @param {Dat}     dat
 * @param {number}  pos       0~80
 * @param {number}  bit       is_single(bit) => true な数値
 * @param {boolean} use_cross ナナメにも作用するか
 */
export const put = (dat, pos, bit, use_cross) => {
  dat[pos] = bit;
  xyb(pos, p => {
    if (p !== pos && (dat[p] & bit) !== 0) {
      if (dat[pos] === dat[p]) throw new Error('重複');
      dat[p] &= ~bit;
      if (dat[p] === 0) throw new Error('ゼロ');
      if (is_single(dat[p])) put(dat, p, dat[p], use_cross);
    }
  }, use_cross);
};

/**
 * 問題を解く
 * @param {Dat} dat
 * @param {boolean} use_cross
 * @return {boolean} 全マス埋まったら真
 */
export const solve = (dat, use_cross) => {
  for (let next = true; next; ) {
    next = false;
    let cnt = 0;
    for (let pos = 0; pos < 81; ++pos) {
      const cur = dat[pos];
      if (cur === 0) return false;
      if (is_single(cur)) {
        cnt += 1;
        if (cnt === 81) return true;
        continue;
      }
      let xf = 0;
      let yf = 0;
      let bf = 0;
      let cf = 0;
      xyb(pos, (p, ty) => {
        if (p === pos) return;
        switch (ty) {
          case XYB.XPos: xf |= dat[p]; break;
          case XYB.YPos: yf |= dat[p]; break;
          case XYB.BPos: bf |= dat[p]; break;
          case XYB.CPos: cf |= dat[p]; break;
          default:
            throw new Error('xyb panic'+ty);
        }
      }, use_cross);
      const x = (xf ^ cur) & cur;
      const y = (yf ^ cur) & cur;
      const b = (bf ^ cur) & cur;
      if      (is_single(x)) { try { put(dat, pos, x, use_cross); next = true; } catch(e) { return false; } }
      else if (is_single(y)) { try { put(dat, pos, y, use_cross); next = true; } catch(e) { return false; } }
      else if (is_single(b)) { try { put(dat, pos, b, use_cross); next = true; } catch(e) { return false; } }
      else if (use_cross) {
        const c = (cf ^ cur) & cur;
        if (is_single(c)) { try { put(dat, pos, c, use_cross); next = true; } catch(e) { return false; } }
      }
    }
  }
  return false;
};

/**
 * @param {number} def   初期値
 * @return {Dat}   def で埋め尽くした Dat
 */
export const new_dat = def => {
  const lst = [];
  for (let i = 0; i < 81; ++i) lst.push(def);
  return lst;
};

/**
 * @param {number} n
 * @return {Array<number>}  n をビットごとに分解し配列にして返す
 */
export const make_bits = n => {
  const lst = [];
  for (let cp = n; cp !== 0; ) {
    const bit = cp & -cp;
    lst.push(bit);
    cp &= ~bit;
  }
  return lst;
};

/**
 * ある解答が無矛盾か調べる
 * 矛盾があれば例外をスローする
 * @param {Dat} dat
 * @param {boolean} use_cross
 * @param {boolean}
 */
export const is_legal_ans = (dat, use_cross) => {
  for (let pos = 0; pos < 81; ++pos) {
    const cur = dat[pos];
    if (cur === 0) throw new Error(`zero: at ${pos}`);
    if (!is_single(cur)) throw new Error(`not single: 0b${cur.toString(2)}, at ${pos}`);
    xyb(pos, p => {
      if (pos === p) return;
      const tar = dat[p];
      if (!is_single(tar)) throw new Error(`not single: 0b${tar.toString(2)}, at ${p}`);
      if (cur === tar) {
        const mk = n => `0b${n.toString(2)}(${32-Math.clz32(n)})`;
        throw new Error(`重複: ${mk(cur)}, ${mk(tar)}, at ${pos} -> ${p}`);
      }
    }, use_cross);
  }
  return dat;
};

/**
 * @param {Dat} dat
 * @return {boolean} すべてのマスが is_single(x) を満たすなら真
 */
export const all_single = dat => {
  for (let i = 0; i < 81; ++i) if (!is_single(dat[i])) return false;
  return true;
};

/**
 * @param {Dat} a
 * @param {Dat} b
 * @return {boolean} a と b のすべてのマスが同じなら真
 */
export const is_same_dat = (a, b) => {
  for (let i = 0; i < 81; ++i) if (a[i] !== b[i]) return false;
  return true;
};


/**
 * 乱数から解答を作る
 * @param {Rand} rnd
 * @param {boolean} use_cross
 */
export const make_ans = (rnd, use_cross) => {
  const put_ans = (dat, pos) => {
    if (pos >= 81) {
      //if (!all_single(dat)) throw new Error('panic'); // return [];
      return is_legal_ans(dat, use_cross);
    }
    const cur = dat[pos];
    if (cur === 0) return [];
    if (is_single(cur)) return put_ans(dat, pos + 1);
    // 複数の候補がある
    const bits = rnd.shuffle(make_bits(Any));
    for (let bit of bits) {
      if ((bit & cur) !== 0) {
        const tmp = [...dat];
        try {
          put(tmp, pos, bit, use_cross);
          const s = [...tmp];
          if (solve(s, use_cross)) {
            return is_legal_ans(s, use_cross);
          } else {
            const k = put_ans(tmp, pos + 1);
            if (k.length === 81) return k;
          }
        } catch(e) { /*console.log(e.message);*/ }
      }
    }
    return [];
  };
  ///////////////
  // 必ず無矛盾になる最初の１〜９を設置
  const seed_dat = new_dat(Any);
  if (use_cross) {
    // クロスが有効なら逆袈裟で設置 => 計算が早く終わる
    for (let [i, bit] of rnd.shuffle(make_bits(Any)).entries()) {
      put(seed_dat, i + i * 9, bit, true);
    }
  } else {
    // クロス無効なら y=0 として適当に
    for (let [i, bit] of rnd.shuffle(make_bits(Any)).entries()) {
      put(seed_dat, i, bit, true);
    }
  }
  // 作った初期値を put_ans に投げる
  const ans = put_ans(seed_dat, use_cross? 1: 9 );
  if (ans.length !== 81) {
    throw new Error('panic 解答作りに失敗');
  }
  // 矛盾を確認
  is_legal_ans(ans, use_cross);
  return ans;
};


///////////////////////////////////////////////////////////////////////////////

/**
 * 数独の解答データと問題データの両方を管理
 * @class
 */
export class Sudoku {
  // 対称性を決めるTaishoMax種類の数値
  static Happo     =  0;
  static Joge      =  1;
  static Sayu      =  2;
  static Kesa      =  3;
  static GyakuKesa =  4;
  /**
   * 対称性を決める数値の最大値
   * @type {number}
   */
  static TaishoMax =  5;

  /**
   * @constructor
   * @param {Rand}    rnd         疑似乱数
   * @param {boolean} use_slim    問題からヒントを減らすか
   * @param {boolean} use_cross   ナナメを許すか
   * @param {number}  [opt_low]   外部で N 問作ってベストを選出したときの N
   */
  constructor(rnd, use_slim, use_cross, opt_low=0) {
    this.rnd = rnd;
    this.use_slim = use_slim;
    this.use_cross = use_cross;
    this.opt_low = opt_low;
    /**
     * 対称性を決める適当な数値
     * @type {number} 0~(TaishoMax - 1)
     */
    this.taisho = this.rnd.rand(Sudoku.TaishoMax);

    //////////////////////////////////////////////////////////////////////////
    //
    // 問題を作る
    //

    // デバッグ用に各ステップの時間を計測
    this.debug_time = { ans: 0, que: 0, slim: 0 };
    const start = Date.now();
    // 正解データを作る
    this.ans = make_ans(this.rnd, this.use_cross);
    this.debug_time.ans = Date.now() - start;
    // 問題データを作る
    const q = this.make_question();
    this.debug_time.que = Date.now() - start - this.debug_time.ans;
    // スリム化する
    this.que = this.use_slim? this.slim( q ): q;
    this.debug_time.slim = Date.now() - start - this.debug_time.ans - this.debug_time.que;

    ///////////////////////////
    // ヒント数を算出
    this.hints = this.hint_count( this.que );
  }

  /**
   * 解答から問題を算出
   * @return {Dat}   問題
   */
  make_question() {
    /**
     * pos と対称的な場所を算出
     * @param {number}            pos  0~80
     * @return {Array<number>}         0~80
     */
    const get_taisho = pos => {
      const [x, y] = p2xy(pos);
      switch (this.taisho) {
        case Sudoku.Happo:
          return [ pos, 8 - x + (8 - y) * 9 ];
        case Sudoku.Joge:
          {
            const p = x + ((8 - y) * 9);
            return p === pos? [pos, (8 - x) + (y * 9)]: [ pos, p ];
          }
        case Sudoku.Sayu:
          {
            const p = (8 - x) + (y * 9);
            return p === pos? [pos, x + ((8 - y) * 9)]: [ pos, p ];
          }
        case Sudoku.Kesa:
          if (x + y == 8) {
            return [pos, y + x * 9];
          } else {
            return [pos, (x + 8) % 8 + (y + 8) % 8 * 9];
          }
        case Sudoku.GyakuKesa:
          if (x == y) {
            return [pos, (x + 8) % 8 + (y + 8) % 8 * 9];
          } else {
            return [pos, y + x * 9];
          }
        default:
          throw new Error(`panic; get_taisho: ${this.taisho}`);
      }
    };
    /**
     * @typedef {Object} QueObj
     * @property {Dat} que  ヒントとして公開した場所を記録したデータ
     * @property {Dat} dat  que で公開されてる場所を put したもの。ソルバにかける
     */
    /**
     * ヒントをひとつ追加してソルバで解けるか試す
     * @param {QueObj} obj
     */
    const add_hint = obj => {
      const blank = [];
      for (let i = 0; i < 81; ++i) {
        if (obj.que[i] === Any && !is_single(obj.dat[i])) blank.push(i);
      }
      // queがすべて埋まっているかdatがすべてis_single(x)=trueなら完成
      if (blank.length === 0) return true;
      // ランダムな順番で
      this.rnd.shuffle(blank);
      for (let pos of blank) {
        const o2 = {
          dat: [...obj.dat],
          que: [...obj.que],
        };
        let flg = false;
        const ps = get_taisho(pos);
        if (ps.length === 0) throw new Error('panic');
        for (let p of ps) {
          if (p < 0 || p >= 81) throw new Error(`p = ${p}`);
          if (o2.que[p] === this.ans[p] || o2.dat[p] === this.ans[p]) continue;
          o2.que[p] = this.ans[p];
          put(o2.dat, p, this.ans[p], this.use_cross);
          flg = true; // 変化があった
        }
        if (flg && (solve([...o2.dat], this.use_cross) || add_hint(o2))) {
          obj.que = o2.que;
          return true;
        }
      }
      return false;
    };
    ////////////////////////////////////////////////////////////////////
    while (true) {
      /**
       * @type {QueObj}
       */
      const obj = {
        dat: new_dat(Any),
        que: new_dat(Any),
      };
      // 解けたら QueObj.que だけ返す
      if (add_hint(obj)) return obj.que;
    }
  }// make_question

  /**
   * 現在の問題からヒントを間引き、小さくする
   * @param {Dat} question
   */
  slim(question) {
    /**
     * 解けるか試す
     * @param {Dat}              que      現在の問題（のコピー）
     * @param {Array<number>}    ary      問題画面の Any でないマスの配列
     *                                    つまり is_single(x) が真のマス目
     * @param {number}           ignore   ary のうち、無視する位置
     * @return {boolean}         解けたら真を返す
     */
    const test_one = (que, ary, ignore) => {
      const dat = new_dat(Any);
      for (let pos of ary) {
        if (pos === ignore) continue;
        put(dat, pos, que[pos], this.use_cross);
      }
      return solve(dat, this.use_cross);
    };
    /**
     * @typedef {Object} SlimObj
     * @property {Dat}             que    このデータが作られたときの問題データ
     * @property {number}          pt     このデータが作られたときの探索の深さ
     * @property {Array<SlimObj>}  after  この探索以降の SlimObj
     */
    /**
     * ある位置のヒントを削除したと仮定し、解けるか試す
     * 再帰的に試し続ける
     * @param {Dat}              que      現在の問題（のコピー）
     * @param {Array<number>}    ary      問題画面の Any でないマスの配列
     *                                    つまり is_single(x) が真のマス目
     * @param {number}           pt       現在の探索の深さ。深いほどよい
     * @return {Array<SlimObj>}
     */
    const try_slim = (que, ary, pt) => {
      this.rnd.shuffle(ary);
      const k = [];
      for (let [idx, pos] of ary.entries()) {
        if (test_one(que, ary, pos)) {
          const q = [...que];
          q[pos] = Any;
          const a = [...ary].splice(idx, 1);
          k.push( {que: q, pt: pt + 1, after: try_slim(q, a, pt + 1)} );
        }
      }
      return k;
    };
    ///////////////////////////////////////////
    /**
     * 問題データから !Any なマス = is_single(x) が真のマスをリストアップ
     * @type {Array<number>}
     */
    const ary_lst = [];
    for (let i = 0; i < 81; ++i) {
      // question は問題データのはずなので、is_single は使わなくて大丈夫
      // Any でなければそれは is_single が成立するマス目
      if (question[i] === Any) continue; // Any は飛ばす
      ary_lst.push(i); // is_single( question[i] ) は必ず真
    }
    /////////////////////////////
    /**
     * @type {Array<SlimObj>}
     */
    const ans = try_slim(question, ary_lst, 0);
    if (ans.length === 0) return question; // 削除に失敗
    // 候補があるならベストを選ぶ
    /**
     * @typedef {Object} SlimBest
     * @property {number} pt   選別の基準
     * @property {Dat}    que  問題データ
     */
    /**
     * reduce で呼ばれる
     * @param {SlimBest} acc
     * @param {SlimObj}  obj
     */
    const deep = (acc, obj) => {
      if (obj.after.length !== 0) {
        let cur_max = acc.pt; // 今の最大 pt
        for (let af of obj.after) {
          if (af.after.length === 0) continue;
          const a = af.after.reduce(deep, {
            pt: cur_max,
            que: [],
          });
          // a のほうが得点が良いとき
          if (cur_max < a.pt) {
            cur_max = a.pt; // 基準を書き換え
            // acc に現在のベストを記録
            acc.pt = a.pt;
            acc.que = a.que;
          }
        }
      } else {
        acc.pt = obj.pt;
        acc.que = obj.que;
      }
      return acc;
    };
    /**
     * @type {SlimBest}
     */
    const q = ans.reduce(deep, {pt: 0, que:[]});
    if (q.que.length === 81) {
      this.que_pt = q.pt; // pt を記録
      return q.que; // 最も良さそうな問題を返す
    } else {
      throw new Error('panic');
    }
  }

  /**
   * que の is_single(x) => true なマス目の数を数える
   * @param  {Dat}     que
   * @return {number}  該当する数字マスの数
   */
  hint_count(que) {
    let cnt = 0;
    for (let q of que) { if (is_single(q)) cnt += 1; }
    return cnt;
  }

  /**
   * この数独オブジェクトを文字列にする
   * @return {string}
   */
  toString() {
    let str = `ans (0x${this.rnd.seed.toString(16)}):\n`;
    str += dump_number(this.ans, true);
    //
    str += `que (${this.hints}):\n`;
    str += dump_number(this.que, true);
    //
    str += `クロス: ${this.use_cross}, opt_low: ${this.opt_low}\n`;
    str += `スリム: ${this.use_slim}${this.use_slim? `(${this.que_pt}pt)`:''}\n`;
    //
    str += `パターン: ${
      this.taisho === Sudoku.Happo     ? '八方':
      this.taisho === Sudoku.Joge      ? '上下':
      this.taisho === Sudoku.Sayu      ? '左右':
      this.taisho === Sudoku.Kesa      ? '袈裟':
      this.taisho === Sudoku.GyakuKesa ? '逆袈裟':
      `[Error: taisho=${this.taisho}]`
    }\n`;
    return str;
  }
}


//////////////////////////////////////////////////////////////////////////////

/**
 * あるDatについて、is_single が成り立つなら１〜９、でなければ_で表示
 * @param {Dat} dat
 * @param {boolean} [is_str] 文字列として返すか、即時表示するか
 */
export const dump_number = (dat, is_str=false) => {
  if (dat === undefined || dat.length !== 81) throw new Error('undefined');
  const bar = '+---------'.repeat(3) + '+';
  let tos = bar + '\n';
  for (let y = 0; y < 9; ++y) {
    let s = '|';
    for (let x = 0; x < 9; ++x) {
      const cur = dat[x + y * 9];
      s += ` ${is_single(cur)? 32 - Math.clz32(cur): cur === Any? '_': 'x'} `;
      if (x === 2 || x === 5 || x === 8) {
        s += '|';
      }
    }
    tos += s + '\n';
    if (y === 2 || y === 5 || y === 8) tos += bar + '\n';
  }
  if (is_str) return tos;
  console.log(tos);
};

/**
 * あるDatについて、各マスのあり得る数字を列挙
 * Anyなら１〜９まで全部列挙される
 * @param {Dat} dat
 * @param {boolean} [is_str] 文字列として返すか、即時表示するか
 */
export const dump_bin = (dat, is_str=false) => {
  if (dat === undefined || dat.length !== 81) throw new Error('undefined');
  const bar = '+-------------------------------'.repeat(3) + '+';
  let tos = bar + '\n';
  for (let y = 0; y < 9; ++y) {
    let s = '| ';
    for (let x = 0; x < 9; ++x) {
      const cur = dat[x + y * 9];
      for (let i = 1, b = 1; i <= 9; ++i, b <<= 1) {
        s += (cur & b) === 0? '_': i.toString();
      }
      s += ' ';
      if (x === 2 || x === 5 || x === 8) {
        s += x === 8? '|': '| ';
      }
    }
    tos += s + '\n';
    if (y === 2 || y === 5 || y === 8) tos += bar + '\n';
  }
  if (is_str) return tos;
  console.log(tos);
};

/**
 * 文字列から問題を読み込む
 * 改行や空白, [-+|] は無視
 * 数字マスは 1~9
 * 空白マスは0やら?やら、適当な文字で表すとする
 * @param {string} str
 * @param {boolean} use_cross  クロスを満たす問題なら真をセットしておく
 */
export const load_question = (str, use_cross) => {
  const d = str.replace(/\s/g, '').replace(/[-+|]/g, '');
  if (d.length !== 81) throw new Error('panic lq');
  const dat = new_dat(Any);
  for (let i = 0; i < 81; ++i) {
    if (/[1-9]/.test(d.charAt(i)))
      put(dat, i, 1 << (parseInt(d.charAt(i)) - 1), use_cross);
  }
  return dat;
};



