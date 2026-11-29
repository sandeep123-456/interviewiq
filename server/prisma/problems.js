// Coding problems ka data. Har problem me ek `solve` function (hamara reference solution) hai.
// Seed script har test input pe isse expected output nikalta hai, to haath se answer likhne ki galti nahi hoti.
// Input/output stdin/stdout se jaata hai (Judge0 ka tareeka).

// Same data har baar: random jaisa dikhta hai par har run me ek jaisa
function makeRng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const tokens = (data) => data.trim().split(/\s+/);

// ---------- Two Sum ----------
function twoSum(data) {
  const t = tokens(data).map(Number);
  const n = t[0];
  const a = t.slice(1, 1 + n);
  const target = t[1 + n];
  const pairs = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (a[i] + a[j] === target) pairs.push([i, j]);
    }
  }
  // Sirf ek hi valid pair hona chahiye, warna user ka alag sahi jawab galat gina jayega
  if (pairs.length !== 1) throw new Error(`two-sum test has ${pairs.length} valid pairs`);
  return `${pairs[0][0]} ${pairs[0][1]}`;
}

function twoSumLarge() {
  const n = 3000;
  const a = Array.from({ length: n }, (_, i) => i * i);
  return `${n}\n${a.join(' ')}\n${a[2000] + a[2999]}`;
}

// ---------- Valid Parentheses ----------
function validParentheses(data) {
  const s = data.trim();
  const pair = { ')': '(', ']': '[', '}': '{' };
  const stack = [];
  for (const ch of s) {
    if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
    else if (stack.pop() !== pair[ch]) return 'false';
  }
  return stack.length === 0 ? 'true' : 'false';
}

// ---------- Maximum Subarray ----------
function maxSubarray(data) {
  const t = tokens(data).map(Number);
  const n = t[0];
  const a = t.slice(1, 1 + n);
  let best = a[0];
  let cur = a[0];
  for (let i = 1; i < n; i++) {
    cur = Math.max(a[i], cur + a[i]);
    best = Math.max(best, cur);
  }
  return String(best);
}

function maxSubarrayLarge() {
  const rng = makeRng(7);
  const n = 5000;
  const a = Array.from({ length: n }, () => Math.floor(rng() * 201) - 100);
  return `${n}\n${a.join(' ')}`;
}

// ---------- Longest Substring Without Repeating Characters ----------
function longestSubstring(data) {
  const s = data.trim();
  const last = new Map();
  let start = 0;
  let best = 0;
  for (let i = 0; i < s.length; i++) {
    if (last.has(s[i]) && last.get(s[i]) >= start) start = last.get(s[i]) + 1;
    last.set(s[i], i);
    best = Math.max(best, i - start + 1);
  }
  return String(best);
}

function longestSubstringLarge() {
  const rng = makeRng(11);
  let s = '';
  for (let i = 0; i < 20000; i++) s += String.fromCharCode(97 + Math.floor(rng() * 26));
  return s;
}

// ---------- Binary Search ----------
function binarySearch(data) {
  const t = tokens(data).map(Number);
  const n = t[0];
  const a = t.slice(1, 1 + n);
  const target = t[1 + n];
  return String(a.indexOf(target));
}

function binarySearchLarge() {
  const n = 100000;
  const a = Array.from({ length: n }, (_, i) => i * 3 - 50000);
  return `${n}\n${a.join(' ')}\n${a[73211]}`;
}

// ---------- Number of Islands ----------
function islands(data) {
  const lines = data.trim().split('\n');
  const [r, c] = lines[0].trim().split(/\s+/).map(Number);
  const grid = lines.slice(1, 1 + r).map((l) => l.trim().split(''));
  let count = 0;
  for (let i = 0; i < r; i++) {
    for (let j = 0; j < c; j++) {
      if (grid[i][j] !== '1') continue;
      count++;
      const stack = [[i, j]];
      grid[i][j] = '0';
      while (stack.length) {
        const [x, y] = stack.pop();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && ny >= 0 && nx < r && ny < c && grid[nx][ny] === '1') {
            grid[nx][ny] = '0';
            stack.push([nx, ny]);
          }
        }
      }
    }
  }
  return String(count);
}

function gridInput(r, c, cell) {
  const rows = [];
  for (let i = 0; i < r; i++) {
    let row = '';
    for (let j = 0; j < c; j++) row += cell(i, j);
    rows.push(row);
  }
  return `${r} ${c}\n${rows.join('\n')}`;
}

function islandsLarge() {
  const rng = makeRng(3);
  return gridInput(200, 200, () => (rng() < 0.45 ? '1' : '0'));
}

// ---------- Starter code ----------
const starterCode = {
  python:
    'import sys\n\n' +
    'def solve(data):\n' +
    '    # data is the whole input as one string. Return the answer.\n' +
    '    return ""\n\n' +
    'print(solve(sys.stdin.read()))\n',
  javascript:
    "const data = require('fs').readFileSync(0, 'utf8');\n\n" +
    'function solve(data) {\n' +
    '  // data is the whole input as one string. Return the answer.\n' +
    "  return '';\n" +
    '}\n\n' +
    'console.log(String(solve(data)));\n',
  java:
    'import java.util.*;\n\n' +
    'public class Main {\n' +
    '    static String solve(String data) {\n' +
    '        // data is the whole input as one string. Return the answer.\n' +
    '        return "";\n' +
    '    }\n\n' +
    '    public static void main(String[] args) {\n' +
    '        Scanner sc = new Scanner(System.in);\n' +
    '        StringBuilder sb = new StringBuilder();\n' +
    '        while (sc.hasNextLine()) sb.append(sc.nextLine()).append("\\n");\n' +
    '        System.out.println(solve(sb.toString()));\n' +
    '    }\n' +
    '}\n',
};

const problems = [
  {
    slug: 'two-sum',
    title: 'Two Sum',
    difficulty: 'EASY',
    topic: 'Arrays and Hashing',
    description:
      'Given an array of integers and a target, find the two different positions whose values add up to the target.\n\n' +
      'Input\nLine 1: n (number of elements)\nLine 2: n integers\nLine 3: the target\n\n' +
      'Output\nThe two positions i and j (0-based, i < j) separated by a space. Exactly one valid pair exists.\n\n' +
      'Constraints\n2 <= n <= 3000\n\n' +
      'Example\nInput:\n4\n2 7 11 15\n9\nOutput:\n0 1',
    solve: twoSum,
    samples: ['4\n2 7 11 15\n9', '3\n3 2 4\n6'],
    hidden: ['2\n3 3\n6', '5\n-1 -2 -3 -4 -5\n-8', '6\n1 5 9 14 20 31\n34', twoSumLarge()],
  },
  {
    slug: 'valid-parentheses',
    title: 'Valid Parentheses',
    difficulty: 'EASY',
    topic: 'Stack',
    description:
      'Given a string made only of the characters ( ) [ ] { }, decide if the brackets are balanced and closed in the right order.\n\n' +
      'Input\nOne line: the string (length 1 to 20000)\n\n' +
      'Output\ntrue or false (lowercase)\n\n' +
      'Example\nInput:\n()[]{}\nOutput:\ntrue',
    solve: validParentheses,
    samples: ['()[]{}', '(]'],
    hidden: ['([)]', '{[]}', '(((', '((()))[[{}]]', '('.repeat(5000) + ')'.repeat(5000), '('.repeat(5000) + ']'.repeat(5000)],
  },
  {
    slug: 'maximum-subarray',
    title: 'Maximum Subarray',
    difficulty: 'MEDIUM',
    topic: 'Dynamic Programming',
    description:
      'Find the contiguous subarray (at least one element) with the largest sum, and print that sum.\n\n' +
      'Input\nLine 1: n\nLine 2: n integers\n\n' +
      'Output\nThe largest sum\n\n' +
      'Constraints\n1 <= n <= 5000\n\n' +
      'Example\nInput:\n9\n-2 1 -3 4 -1 2 1 -5 4\nOutput:\n6',
    solve: maxSubarray,
    samples: ['9\n-2 1 -3 4 -1 2 1 -5 4', '1\n5'],
    hidden: ['3\n-3 -1 -2', '5\n5 4 -1 7 8', '4\n-2 -1 -3 -4', maxSubarrayLarge()],
  },
  {
    slug: 'longest-substring-without-repeating',
    title: 'Longest Substring Without Repeating Characters',
    difficulty: 'MEDIUM',
    topic: 'Sliding Window',
    description:
      'Find the length of the longest substring that has no repeated character.\n\n' +
      'Input\nOne line: a string of lowercase letters (length 1 to 20000)\n\n' +
      'Output\nThe length\n\n' +
      'Example\nInput:\nabcabcbb\nOutput:\n3',
    solve: longestSubstring,
    samples: ['abcabcbb', 'bbbbb'],
    hidden: ['pwwkew', 'a', 'abcdefghijklmnopqrstuvwxyz', 'abba', longestSubstringLarge()],
  },
  {
    slug: 'binary-search',
    title: 'Binary Search',
    difficulty: 'EASY',
    topic: 'Binary Search',
    description:
      'Given a sorted array of distinct integers and a target, print the position (0-based) of the target, or -1 if it is not there. Aim for O(log n).\n\n' +
      'Input\nLine 1: n\nLine 2: n integers in increasing order\nLine 3: the target\n\n' +
      'Output\nThe position, or -1\n\n' +
      'Constraints\n1 <= n <= 100000\n\n' +
      'Example\nInput:\n6\n-1 0 3 5 9 12\n9\nOutput:\n4',
    solve: binarySearch,
    samples: ['6\n-1 0 3 5 9 12\n9', '6\n-1 0 3 5 9 12\n2'],
    hidden: ['1\n7\n7', '1\n7\n8', '5\n1 2 3 4 5\n1', '5\n1 2 3 4 5\n5', binarySearchLarge()],
  },
  {
    slug: 'number-of-islands',
    title: 'Number of Islands',
    difficulty: 'MEDIUM',
    topic: 'Graphs',
    description:
      'A grid has 1 for land and 0 for water. An island is a group of land cells connected up, down, left or right. Count the islands.\n\n' +
      'Input\nLine 1: r c (rows and columns)\nNext r lines: each is a string of c characters, 0 or 1\n\n' +
      'Output\nThe number of islands\n\n' +
      'Constraints\n1 <= r, c <= 200\n\n' +
      'Example\nInput:\n4 5\n11000\n11000\n00100\n00011\nOutput:\n3',
    solve: islands,
    samples: ['4 5\n11110\n11010\n11000\n00000', '4 5\n11000\n11000\n00100\n00011'],
    hidden: [
      gridInput(3, 3, () => '0'),
      gridInput(3, 3, () => '1'),
      gridInput(5, 5, (i, j) => ((i + j) % 2 === 0 ? '1' : '0')),
      islandsLarge(),
    ],
  },
];

module.exports = { problems, starterCode };