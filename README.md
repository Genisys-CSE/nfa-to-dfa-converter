# NFA to DFA Converter

CSET302 Automata Theory and Computability · Automata Theory Simulator Project · Milestone-II

## Overview

A web page that converts a **nondeterministic finite automaton (NFA, with or without ε-moves)** into an
equivalent **deterministic finite automaton (DFA)** using the **subset construction**. It shows the NFA and DFA
transition tables, draws both state diagrams, lists every subset construction step, and runs any input string on
both machines so you can see they accept the same language.

## Supported features

- NFA input: states, alphabet, start state, final states, transitions (one per line, `state, symbol -> targets`).
- ε-moves (write `eps`, `epsilon` or `ε` as the symbol).
- Input validation with line-numbered error messages (unknown states/symbols, bad syntax, missing targets,
  duplicates, ε in the alphabet, multi-character symbols).
- ε-closure and subset construction, with every step shown:
  `δ(A, a) = ε-closure(move({q0}, a)) = ε-closure({q0,q1}) = {q0,q1} = B (new)`.
- Complete DFA: an empty move becomes an explicit dead (trap) state `∅`.
- NFA and DFA transition tables, plus SVG state diagrams of both machines.
- String testing on both machines with the full state trace and ACCEPTED/REJECTED for each.
- 4 built-in examples, including the (a|b)\*abb ε-NFA from Aho et al. and an exponential (2^n) blow-up case.

## Technology stack and dependencies

| Part | Technology | Version |
|---|---|---|
| Simulator | HTML5 + CSS + plain JavaScript (ES2020) | no libraries, no build step |
| Browser | Any modern browser (Chrome, Edge, Firefox, Brave) | tested on Firefox 158, Ubuntu Linux |
| Tests only | Node.js built-in test runner (`node:test`) | Node.js 18 or newer (tested on v22.23) |

No internet connection is needed. Nothing is installed from npm.

## Installation

1. Copy or unzip this folder.
2. (Only for running the tests) install Node.js 18+ from https://nodejs.org.

## How to run

**Entry point:** `SourceCode/index.html`. Open it in a browser (double-click it, or use `firefox SourceCode/index.html`).

1. Pick an example from **Load an example**, or type your own NFA.
2. Press **Convert to DFA**.
3. Type a string in **Test a string** and press **Run on NFA and DFA** (or Enter). Leave it empty to test ε.

Optional URL parameters (useful for sharing a machine or taking screenshots):
`index.html?ex=2&input=aab`, or set fields directly: `index.html?states=q0,q1&alphabet=a&start=q0&finals=q1&transitions=q0,a->q1`.

## Example

Input (NFA for strings over {a,b} ending in `ab`):

```
States:      q0, q1, q2
Alphabet:    a, b
Start state: q0
Final:       q2
Transitions: q0, a -> q0, q1
             q0, b -> q0
             q1, b -> q2
```

Output DFA:

| DFA state | NFA states | a | b |
|---|---|---|---|
| → A | {q0} | B | A |
| B | {q0,q1} | B | C |
| * C | {q0,q2} | B | A |

String `aab`: NFA `{q0} -a-> {q0,q1} -a-> {q0,q1} -b-> {q0,q2}` **ACCEPTED**, DFA `A -a-> B -a-> B -b-> C` **ACCEPTED**.

## Project structure

```
GroupID_NFA_to_DFA_Milestone2/
├── README.md                  this file
├── SourceCode/
│   ├── index.html             ENTRY POINT: UI (form, tables, SVG diagrams, string tester)
│   ├── nfa_dfa.js             core logic: parseNFA, epsilonClosure, move, nfaToDfa, simulateNFA, simulateDFA
│   └── examples.js            built-in example NFAs (shared by the UI and the tests)
├── TestCases/
│   ├── nfa_dfa.test.js        automated tests T01–T14 (25 checks)
│   └── test_output.txt        output of the last test run
├── Screenshots/               screenshots of the simulator used in the report
└── Report/                    project report (DOCX + PDF)
```

`nfa_dfa.js` has no UI code, so the same file runs in the browser and in Node.js for testing. Every function
has a doc comment that gives its purpose, parameters, return value and errors.

## Documented behaviour (rules the simulator follows)

- **Missing NFA transition** = no move (empty set), as in the formal NFA definition.
- **Empty set in the DFA** is an explicit dead state `∅` with self-loops on every symbol. It is never final.
  The DFA is therefore always complete.
- **ε** is never part of the alphabet or the DFA. It can only be used as a transition symbol.
- **Empty input string**: accepted iff ε-closure(start) contains a final state.
- **Unknown symbol in the input string**: a validation error, not a silent reject.
- **DFA final states**: every subset that contains at least one NFA final state.
- **DFA state names**: A, B, C, … in discovery (BFS) order. The NFA subset of each is shown in the table and on hover.

## Testing

```
node --test TestCases/nfa_dfa.test.js
```

Expected: `pass 25`, `fail 0`. The tests cover accepted/rejected strings, unknown symbols, ε input, 11 kinds of
malformed definitions, ε-closure with cycles, the dead state, the published textbook DFA for (a|b)\*abb,
the 2^3 blow-up, DFA completeness, and a brute-force check that the NFA and DFA agree on **every string up to
length 8** for every example. See `TestCases/test_output.txt` for the last run.

## Known limitations and troubleshooting

- Alphabet symbols must be single characters, so an input string is read one character per symbol.
- No DFA minimization (the output is the subset-construction DFA, only reachable subsets are created).
- Conversion stops with an error above 1000 DFA states (subset construction can produce 2^n states).
- State diagrams use a simple circular layout, so large machines (more than ~12 states) get crowded.
- State names cannot contain spaces or commas.
- If the page is blank, make sure `nfa_dfa.js` and `examples.js` are in the same folder as `index.html`.

## Team contributions and acknowledgements

| Member | ID | Contribution |
|---|---|---|
| Yug Chaturvedi (Team Leader) | S24CSEU1260 | Project plan and integration; core algorithm in `nfa_dfa.js` (`epsilonClosure`, `move`, `nfaToDfa`, dead state, step log) |
| Aryan Singh | S24CSEU1256 | User interface in `index.html`: form, tables, step list, SVG state diagrams (`drawGraph`) |
| Aditi Tripathi | S24CSEU1268 | Input validation (`parseNFA`), string simulation (`simulateNFA`, `simulateDFA`), built-in examples |
| Varshith | S24CSEU1257 | Test suite T01–T14, screenshots, README and report |

Algorithm reference: Hopcroft, Motwani & Ullman, *Introduction to Automata Theory, Languages, and Computation*;
Aho, Lam, Sethi & Ullman, *Compilers: Principles, Techniques, and Tools* (subset construction, (a|b)\*abb example).
No third-party code or libraries are used.
