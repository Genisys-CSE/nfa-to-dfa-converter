/**
 * Automated tests for the NFA -> DFA converter.
 * Run from the project root:  node --test TestCases/nfa_dfa.test.js
 * Test IDs (T01...) match the test table in the report.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../SourceCode/nfa_dfa.js');
const EXAMPLES = require('../SourceCode/examples.js');

const build = (def) => {
  const nfa = C.parseNFA(def);
  return { nfa, dfa: C.nfaToDfa(nfa) };
};
const [ENDS_AB, A_STAR_B_STAR, THIRD_FROM_END, DRAGON] = EXAMPLES;

/** Every string over `alphabet` of length 0..maxLen. */
function allStrings(alphabet, maxLen) {
  let layer = [''];
  const out = [];
  for (let n = 0; n <= maxLen; n++) {
    out.push(...layer);
    layer = layer.flatMap((s) => alphabet.map((a) => s + a));
  }
  return out;
}

test('T01 DFA accepts a string in the language ("aab" ends in ab)', () => {
  const { nfa, dfa } = build(ENDS_AB);
  const d = C.simulateDFA(dfa, 'aab');
  assert.equal(d.accepted, true);
  assert.deepEqual(d.trace, ['A', 'B', 'B', 'C']);
  assert.equal(C.simulateNFA(nfa, 'aab').accepted, true);
});

test('T02 DFA rejects a string not in the language ("aba")', () => {
  const { nfa, dfa } = build(ENDS_AB);
  assert.equal(C.simulateDFA(dfa, 'aba').accepted, false);
  assert.equal(C.simulateNFA(nfa, 'aba').accepted, false);
});

test('T03 unknown input symbol gives a validation error, not a silent reject', () => {
  const { nfa, dfa } = build(ENDS_AB);
  assert.throws(() => C.simulateDFA(dfa, 'abc'), /Symbol 'c' is not in the alphabet/);
  assert.throws(() => C.simulateNFA(nfa, 'abc'), /Symbol 'c' is not in the alphabet/);
});

test('T04 empty string ε: accepted iff ε-closure(start) contains a final state', () => {
  const abStar = build(A_STAR_B_STAR); // ε-closure({q0}) = {q0,q1}, q1 is final
  assert.equal(C.simulateNFA(abStar.nfa, '').accepted, true);
  assert.equal(C.simulateDFA(abStar.dfa, '').accepted, true);
  const endsAb = build(ENDS_AB); // start q0 is not final
  assert.equal(C.simulateNFA(endsAb.nfa, '').accepted, false);
  assert.equal(C.simulateDFA(endsAb.dfa, '').accepted, false);
});

test('T05 malformed definitions are rejected with a clear message', async (t) => {
  const base = { states: 'q0 q1', alphabet: 'a b', start: 'q0', finals: 'q1', transitions: 'q0, a -> q1' };
  const cases = [
    ['start state not in states', { start: 'q9' }, /Start state: 'q9' is not in the list of states/],
    ['final state not in states', { finals: 'q7' }, /Final states: 'q7'/],
    ['transition to unknown state', { transitions: 'q0, a -> q5' }, /unknown target state 'q5'/],
    ['transition from unknown state', { transitions: 'qx, a -> q1' }, /unknown state 'qx'/],
    ['symbol not in alphabet', { transitions: 'q0, c -> q1' }, /symbol 'c' is not in the alphabet/],
    ['bad line syntax', { transitions: 'q0 goes to q1' }, /Transitions line 1: expected/],
    ['missing target', { transitions: 'q0, a ->' }, /no target state/],
    ['ε listed in alphabet', { alphabet: 'a eps' }, /reserved for ε-moves/],
    ['multi-character symbol', { alphabet: 'a bb' }, /'bb' must be a single character/],
    ['duplicate state', { states: 'q0 q1 q0' }, /'q0' is listed more than once/],
    ['no states', { states: '', start: '', finals: '', transitions: '' }, /enter at least one state/],
  ];
  for (const [name, change, pattern] of cases) {
    await t.test(name, () => assert.throws(() => C.parseNFA({ ...base, ...change }), pattern));
  }
});

test('T06 ε-closure follows chains and terminates on ε-cycles', () => {
  const chain = C.parseNFA({ states: 'q0 q1 q2', alphabet: 'a', start: 'q0', finals: 'q2', transitions: 'q0, eps -> q1\nq1, ε -> q2' });
  assert.deepEqual(C.epsilonClosure(chain, ['q0']), ['q0', 'q1', 'q2']);
  assert.deepEqual(C.epsilonClosure(chain, ['q2']), ['q2']);
  const cycle = C.parseNFA({ states: 'p q', alphabet: 'a', start: 'p', finals: 'q', transitions: 'p, eps -> q\nq, eps -> p' });
  assert.deepEqual(C.epsilonClosure(cycle, ['p']), ['p', 'q']);
});

test('T07 an empty move creates an explicit dead state ∅ that traps', () => {
  const { dfa } = build(A_STAR_B_STAR);
  assert.ok(dfa.delta[C.DEAD], 'dead state exists');
  assert.equal(dfa.delta[C.DEAD].a, C.DEAD);
  assert.equal(dfa.delta[C.DEAD].b, C.DEAD);
  assert.ok(!dfa.finals.includes(C.DEAD));
  assert.equal(dfa.delta.B.a, C.DEAD); // B = {q1}: after a "b", an "a" can never be accepted
});

test('T08 textbook example (Aho et al., (a|b)*abb) gives the published 5-state DFA', () => {
  const { dfa } = build(DRAGON);
  const sets = Object.fromEntries(dfa.states.map((s) => [s.name, C.setName(s.set)]));
  assert.deepEqual(sets, {
    A: '{0,1,2,4,7}',
    B: '{1,2,3,4,6,7,8}',
    C: '{1,2,4,5,6,7}',
    D: '{1,2,4,5,6,7,9}',
    E: '{1,2,4,5,6,7,10}',
  });
  assert.deepEqual(dfa.delta, {
    A: { a: 'B', b: 'C' },
    B: { a: 'B', b: 'D' },
    C: { a: 'B', b: 'C' },
    D: { a: 'B', b: 'E' },
    E: { a: 'B', b: 'C' },
  });
  assert.deepEqual(dfa.finals, ['E']);
});

test('T09 "3rd symbol from the end is 1": 4-state NFA becomes a 2^3 = 8 state DFA', () => {
  const { dfa } = build(THIRD_FROM_END);
  assert.equal(dfa.states.length, 8);
  assert.equal(dfa.finals.length, 4);
});

test('T10 every DFA is complete and deterministic (one move per state and symbol)', () => {
  for (const ex of EXAMPLES) {
    const { dfa } = build(ex);
    const names = dfa.states.map((s) => s.name);
    for (const name of names) {
      assert.deepEqual(Object.keys(dfa.delta[name]), dfa.alphabet, `${ex.name}: ${name}`);
      for (const a of dfa.alphabet) assert.ok(names.includes(dfa.delta[name][a]));
    }
    assert.ok(!dfa.alphabet.includes(C.EPS));
  }
});

test('T11 NFA and DFA agree on every string up to length 8 (all examples)', () => {
  for (const ex of EXAMPLES) {
    const { nfa, dfa } = build(ex);
    for (const s of allStrings(nfa.alphabet, 8)) {
      assert.equal(C.simulateDFA(dfa, s).accepted, C.simulateNFA(nfa, s).accepted, `${ex.name}: "${s}"`);
    }
  }
});

test('T12 input syntax: comments, blank lines, → arrow, ε aliases and repeated lines', () => {
  const a = C.parseNFA({
    states: 'q0,q1,q2', alphabet: 'a', start: 'q0', finals: 'q2',
    transitions: '# comment\n\nq0, a -> q1\nq0 a → q2\nq1, epsilon -> q2',
  });
  assert.deepEqual(a.delta.q0.a, ['q1', 'q2']);
  assert.deepEqual(a.delta.q1[C.EPS], ['q2']);
});

test('T13 no final states: the DFA has no final state and rejects everything', () => {
  const { nfa, dfa } = build({ states: 'q0', alphabet: 'a', start: 'q0', finals: '', transitions: 'q0, a -> q0' });
  assert.deepEqual(dfa.finals, []);
  assert.equal(C.simulateDFA(dfa, '').accepted, false);
  assert.equal(C.simulateNFA(nfa, 'aaa').accepted, false);
});

test('T14 every built-in example converts and accepts/rejects its sample input consistently', () => {
  for (const ex of EXAMPLES) {
    const { nfa, dfa } = build(ex);
    assert.equal(C.simulateDFA(dfa, ex.input).accepted, C.simulateNFA(nfa, ex.input).accepted, ex.name);
  }
});
