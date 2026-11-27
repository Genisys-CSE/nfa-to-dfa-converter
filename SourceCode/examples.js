/**
 * examples.js - built-in NFAs shown in the "Load an example" menu.
 * The same list is used by the automated tests, so every demo example is tested.
 */
const EXAMPLES = [
  {
    name: '1. Strings ending in "ab" (NFA)',
    states: 'q0, q1, q2',
    alphabet: 'a, b',
    start: 'q0',
    finals: 'q2',
    transitions: 'q0, a -> q0, q1\nq0, b -> q0\nq1, b -> q2',
    input: 'aab',
  },
  {
    name: '2. a*b* (ε-NFA, has a dead state)',
    states: 'q0, q1',
    alphabet: 'a, b',
    start: 'q0',
    finals: 'q1',
    transitions: 'q0, a -> q0\nq0, eps -> q1\nq1, b -> q1',
    input: 'aabba',
  },
  {
    name: '3. 3rd symbol from the end is 1 (2^3 blow-up)',
    states: 'q0, q1, q2, q3',
    alphabet: '0, 1',
    start: 'q0',
    finals: 'q3',
    transitions: 'q0, 0 -> q0\nq0, 1 -> q0, q1\nq1, 0 -> q2\nq1, 1 -> q2\nq2, 0 -> q3\nq2, 1 -> q3',
    input: '0100',
  },
  {
    name: '4. (a|b)*abb (Thompson ε-NFA, Aho et al.)',
    states: '0 1 2 3 4 5 6 7 8 9 10',
    alphabet: 'a, b',
    start: '0',
    finals: '10',
    transitions: [
      '0, eps -> 1, 7',
      '1, eps -> 2, 4',
      '2, a -> 3',
      '4, b -> 5',
      '3, eps -> 6',
      '5, eps -> 6',
      '6, eps -> 1, 7',
      '7, a -> 8',
      '8, b -> 9',
      '9, b -> 10',
    ].join('\n'),
    input: 'babb',
  },
];

if (typeof module !== 'undefined' && module.exports) module.exports = EXAMPLES;
