// 動作確認のテストを書き散らす

import { styleText } from 'node:util';
import Rand from "./rand.js";
import {
  Sudoku,
  p2xy,
  xyb,
  load_question,
  make_ans,
  dump_bin,
  dump_number,
} from "./sudoku.js";

function xyb_test() {
  const zero = () => new Array(81).fill(0);
  const same = (a,b) => {
    for (let i = 0; i < 81; ++i) if (a[i] !== b[i]) return false;
    return true;
  };
  const test1_ans = [
    1,1,1, 0,0,0, 0,0,0,
    1,1,1, 1,1,1, 1,1,1,
    1,1,1, 0,0,0, 0,0,0,
    0,1,0, 1,0,0, 0,0,0,
    0,1,0, 0,1,0, 0,0,0,
    0,1,0, 0,0,1, 0,0,0,
    0,1,0, 0,0,0, 1,0,0,
    0,1,0, 0,0,0, 0,1,0,
    0,1,0, 0,0,0, 0,0,1];
  const test1_dat = zero();
  xyb(10, p => test1_dat[p] = 1, true);
  console.assert(same(test1_dat, test1_ans), 'fail 1');

  const test2_ans = [
    1,0,0, 0,0,0, 0,0,1,
    0,1,0, 0,0,0, 0,0,1,
    0,0,1, 0,0,0, 0,0,1,
    0,0,0, 1,0,0, 0,0,1,
    0,0,0, 0,1,0, 0,0,1,
    0,0,0, 0,0,1, 0,0,1,
    0,0,0, 0,0,0, 1,1,1,
    0,0,0, 0,0,0, 1,1,1,
    1,1,1, 1,1,1, 1,1,1];
  const test2_dat = zero();
  xyb(80, p => test2_dat[p] = 1, true);
  console.assert(same(test2_dat, test2_ans), 'fail 2');

}

/**
 * @param {number} pos
 */
const draw_xyb = pos => {
  const zero = new Array(81).fill(0);
  xyb(pos, (p, ty) => zero[p] |= ty, true);
  console.log(`draw_xyb(${pos} = ${p2xy(pos)}):`);
  for (let y = 0; y < 9; ++y) {
    let s = '';
    for (let x = 0; x < 9; ++x) {
      const p = x + y * 9;
      const bit = styleText(p==pos?'red':zero[p]!=0?'yellow':'dim', zero[p].toString(16));
      s += `${bit},${x==2||x==5?' ':''}`;
    }
    console.log(s);
  }
  console.log('');
};


function load_test() {
const q = load_question(`
070 169 000
402 000 070
001 000 000

620 800 001
900 470 008
000 003 460

000 000 017
005 020 000
000 657 000`, false);

const a=load_question(`
578 169 342
492 538 176
361 742 985

624 895 731
913 476 258
857 213 469

236 984 517
785 321 694
149 657 823`, false);

  for (let i = 0; i < 81; ++i) {
    if (q[i] !== a[i])
      throw new Error(`neq: ${q[i].toString(2)}, ${a[i].toString(2)}, at ${i}`);
  }
}

function ans_test(rnd, show=false) {
  const ans = make_ans(rnd, false);
  if (show) {
    dump_bin(ans);
  }
  return ans;
}

function que_test(rnd, use_slim=false, use_cross=false) {
  const start = performance.now();
  const sudoku = new Sudoku(rnd, use_slim, use_cross);
  const time = performance.now() - start;
  return {
    time: time,
    sudoku: sudoku,
  };
}

function make_rand(def, show=true) {
  const rnd = new Rand(def);
  if (show) console.log(`Seed: 0x${rnd.seed.toString(16)}`);
  return rnd;
}



//*
//for (let p of [5,16,40,30,50,64]) draw_xyb(p);
//xyb_test();
//que_test(make_rand(0x55e8a1c), true, true, true);
// */

/*
load_test();
const rnd = make_rand();
ans_test(rnd);
*/

/*
// 0x24055eb
const single_test = seed => {
  const data = que_test(make_rand(seed, false), true, true);
  const t = data.sudoku.debug_time;
  console.log(`time: ${data.time.toLocaleString()}ms [ans: ${t.ans}ms, que: ${t.que}ms, slim: ${t.slim}ms]`);
  console.log(data.sudoku.toString());
}
single_test(0x24055eb); // バグで１７秒かかってたシード -> 26ms に
// */

//*
const s_lst = [];
for (let i = 0; i < 10; ++i) {
  const use_slim = true;
  const use_cross = true;
  const data = que_test(
      make_rand(undefined, false),
      use_slim,
      use_cross
    );
  s_lst.push(data);
  console.log(`${String(s_lst.length).padStart(3,' ')}: ${data.time.toLocaleString().padStart(10,' ')}ms (${data.sudoku.hints})`);
}
const show_time=obj=>{
  const t = obj.sudoku.debug_time;
  return `${obj.time.toLocaleString()}ms [ans: ${t.ans}ms, que: ${t.que}ms, slim: ${t.slim}ms]`;
};
console.log('=================================================');
s_lst.sort((a,b)=>b.time-a.time);
console.log(`最悪ケース: ${show_time(s_lst[0])}`);
console.log(s_lst[0].sudoku.toString());
console.log('=================================================');
s_lst.sort((a,b)=>a.sudoku.hints-b.sudoku.hints);
console.log(`ヒント最小: ${show_time(s_lst[0])}`);
console.log(s_lst[0].sudoku.toString());

// */



