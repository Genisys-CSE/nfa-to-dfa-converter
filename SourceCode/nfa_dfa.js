/**
 * nfa_dfa.js - core logic of the NFA -> DFA converter (no UI code here).
 *
 * Works in the browser (exposed as window.NFADFA) and in Node.js (require).
 *
 * Conventions used everywhere in this file:
 *  - A "state set" is an array of NFA state names kept in the order the user
 *    declared the states, so the same set always prints the same way.
 *  - ε (epsilon) is written as "ε", "eps" or "epsilon" in the input and is
 *    stored internally as EPS. It is never part of the alphabet.
 *  - A missing NFA transition means "no move" (the empty set), as in the
 *    formal definition of an NFA.
 *  - The DFA is always complete: if a move leads to the empty set we create
 *    an explicit dead (trap) state named "∅" that loops to itself.
 */
(function (root) {
  'use strict';

  const EPS = 'ε';
  const EPS_ALIASES = ['ε', 'eps', 'epsilon'];
  const DEAD = '∅';
  // Subset construction can create up to 2^n states; stop before the browser freezes.
  const MAX_DFA_STATES = 1000;

  /** Split "q0, q1 q2" into ["q0", "q1", "q2"] (commas and/or spaces). */
  const splitList = (text) => String(text || '').split(/[\s,]+/).filter(Boolean);

  /** Values that appear more than once in a list. */
  const duplicates = (list) => [...new Set(list.filter((x, i) => list.indexOf(x) !== i))];

  /** Printable name of a state set: ["q0","q1"] -> "{q0,q1}", [] -> "∅". */
  const setName = (set) => (set.length ? `{${set.join(',')}}` : DEAD);

  /** Name of the i-th non-dead DFA state: A, B, ..., Z, A1, B1, ... */
  const letterName = (i) => String.fromCharCode(65 + (i % 26)) + (i >= 26 ? Math.floor(i / 26) : '');

  /**
   * Parse and validate the five text fields that define an NFA.
   *
   * @param {{states:string, alphabet:string, start:string, finals:string, transitions:string}} input
   *   Raw text from the form. Transitions are one per line, written as
   *   "state, symbol -> target1, target2". Blank lines and text after "#" are ignored.
   * @returns {{states:string[], alphabet:string[], start:string, finals:string[],
   *            delta:Object<string, Object<string, string[]>>}}
   *   The NFA. delta[state][symbol] is the list of target states (symbol may be EPS).
   * @throws {Error} if anything is invalid. err.errors lists every problem found,
   *   err.message joins them with newlines.
   */
  function parseNFA(input) {
    const errors = [];
    const states = splitList(input.states);
    const alphabet = splitList(input.alphabet);
    const start = String(input.start || '').trim();
    const finals = splitList(input.finals);

    if (!states.length) errors.push('States: enter at least one state.');
    duplicates(states).forEach((s) => errors.push(`States: '${s}' is listed more than once.`));

    if (!alphabet.length) errors.push('Alphabet: enter at least one symbol.');
    for (const a of alphabet) {
      if (EPS_ALIASES.includes(a)) errors.push(`Alphabet: '${a}' is reserved for ε-moves, do not list it.`);
      else if ([...a].length !== 1) errors.push(`Alphabet: '${a}' must be a single character.`);
    }
    duplicates(alphabet).forEach((a) => errors.push(`Alphabet: '${a}' is listed more than once.`));

    if (!start) errors.push('Start state: required.');
    else if (!states.includes(start)) errors.push(`Start state: '${start}' is not in the list of states.`);
    finals
      .filter((f) => !states.includes(f))
      .forEach((f) => errors.push(`Final states: '${f}' is not in the list of states.`));

    const delta = {};
    states.forEach((s) => { delta[s] = {}; });

    String(input.transitions || '').split('\n').forEach((raw, i) => {
      const line = raw.replace(/#.*/, '').replace(/→/g, '->').trim();
      if (!line) return;
      const where = `Transitions line ${i + 1}`;
      const m = line.match(/^([^\s,]+)[\s,]+([^\s,]+)\s*->\s*(.*)$/);
      if (!m) {
        errors.push(`${where}: expected "state, symbol -> target1, target2" but got "${raw.trim()}".`);
        return;
      }
      const [, from, symbolText, targetText] = m;
      const symbol = EPS_ALIASES.includes(symbolText) ? EPS : symbolText;
      const targets = splitList(targetText);
      const lineErrors = [];
      if (!states.includes(from)) lineErrors.push(`${where}: unknown state '${from}'.`);
      if (symbol !== EPS && !alphabet.includes(symbol)) {
        lineErrors.push(`${where}: symbol '${symbolText}' is not in the alphabet (use eps for ε).`);
      }
      if (!targets.length) lineErrors.push(`${where}: no target state after '->'.`);
      targets
        .filter((t) => !states.includes(t))
        .forEach((t) => lineErrors.push(`${where}: unknown target state '${t}'.`));
      if (lineErrors.length) { errors.push(...lineErrors); return; }

      // Several lines for the same (state, symbol) are merged (set union).
      const row = delta[from][symbol] || (delta[from][symbol] = []);
      targets.forEach((t) => { if (!row.includes(t)) row.push(t); });
    });

    if (errors.length) {
      const err = new Error(errors.join('\n'));
      err.errors = errors;
      throw err;
    }
    return { states, alphabet, start, finals, delta };
  }

  /** Keep only the states in `set`, in the NFA's declared order. */
  const ordered = (nfa, set) => nfa.states.filter((s) => set.has(s));

  /**
   * ε-closure: every state reachable from `states` using only ε-moves
   * (including the states themselves). Iterative DFS, so ε-cycles terminate.
   *
   * @param {object} nfa      NFA returned by parseNFA.
   * @param {string[]} states Starting states.
   * @returns {string[]} The closure as an ordered state set.
   */
  function epsilonClosure(nfa, states) {
    const closure = new Set(states);
    const stack = [...states];
    while (stack.length) {
      const s = stack.pop();
      for (const t of nfa.delta[s][EPS] || []) {
        if (!closure.has(t)) { closure.add(t); stack.push(t); }
      }
    }
    return ordered(nfa, closure);
  }

  /**
   * move(T, a): states reachable from any state in T by exactly one `symbol` move
   * (no ε-closure applied).
   *
   * @param {object} nfa
   * @param {string[]} states
   * @param {string} symbol An alphabet symbol.
   * @returns {string[]} Ordered state set (possibly empty).
   */
  function move(nfa, states, symbol) {
    const out = new Set();
    states.forEach((s) => (nfa.delta[s][symbol] || []).forEach((t) => out.add(t)));
    return ordered(nfa, out);
  }

  /**
   * Convert an NFA (with or without ε-moves) into an equivalent complete DFA
   * using the subset construction:
   *   start = ε-closure({q0});
   *   for every unmarked DFA state T and symbol a:
   *     U = ε-closure(move(T, a)); add U if new; δ(T, a) = U.
   * A DFA state is final if its set contains at least one NFA final state.
   *
   * @param {object} nfa NFA returned by parseNFA.
   * @returns {{states:{name:string,set:string[],final:boolean}[], alphabet:string[],
   *            start:string, finals:string[], delta:Object<string,Object<string,string>>,
   *            steps:{from:string,fromSet:string[],symbol:string,moved:string[],
   *                   closed:string[],to:string,isNew:boolean}[]}}
   *   The DFA. delta[name][symbol] is the single next state. `steps` records every
   *   δ computation in order, for display.
   * @throws {Error} if the DFA would exceed MAX_DFA_STATES states.
   */
  function nfaToDfa(nfa) {
    const states = [];
    const byKey = new Map(); // setName(set) -> DFA state
    const queue = [];
    const delta = {};
    const steps = [];
    let letters = 0;

    const getOrAdd = (set) => {
      const key = setName(set);
      if (byKey.has(key)) return { state: byKey.get(key), isNew: false };
      if (states.length >= MAX_DFA_STATES) {
        throw new Error(`The DFA has more than ${MAX_DFA_STATES} states; please use a smaller NFA.`);
      }
      const state = {
        name: set.length ? letterName(letters++) : DEAD,
        set,
        final: set.some((s) => nfa.finals.includes(s)),
      };
      byKey.set(key, state);
      states.push(state);
      queue.push(state);
      return { state, isNew: true };
    };

    const startState = getOrAdd(epsilonClosure(nfa, [nfa.start])).state;

    while (queue.length) {
      const current = queue.shift();
      delta[current.name] = {};
      for (const symbol of nfa.alphabet) {
        const moved = move(nfa, current.set, symbol);
        const closed = epsilonClosure(nfa, moved);
        const { state, isNew } = getOrAdd(closed);
        delta[current.name][symbol] = state.name;
        steps.push({ from: current.name, fromSet: current.set, symbol, moved, closed, to: state.name, isNew });
      }
    }

    return {
      states,
      alphabet: [...nfa.alphabet],
      start: startState.name,
      finals: states.filter((s) => s.final).map((s) => s.name),
      delta,
      steps,
    };
  }

  /**
   * Split an input string into symbols and check each one is in the alphabet.
   * @throws {Error} on the first symbol that is not in the alphabet.
   */
  function checkInput(alphabet, input) {
    const symbols = [...input];
    const bad = symbols.find((c) => !alphabet.includes(c));
    if (bad !== undefined) {
      throw new Error(`Symbol '${bad}' is not in the alphabet {${alphabet.join(',')}}.`);
    }
    return symbols;
  }

  /**
   * Run the NFA on a string by tracking the set of current states.
   * The empty string is accepted iff ε-closure({start}) contains a final state.
   *
   * @param {object} nfa
   * @param {string} input One character per symbol; "" means ε.
   * @returns {{accepted:boolean, trace:string[][]}} trace[i] = state set after i symbols.
   * @throws {Error} if the string has a symbol outside the alphabet.
   */
  function simulateNFA(nfa, input) {
    let current = epsilonClosure(nfa, [nfa.start]);
    const trace = [current];
    for (const c of checkInput(nfa.alphabet, input)) {
      current = epsilonClosure(nfa, move(nfa, current, c));
      trace.push(current);
    }
    return { accepted: current.some((s) => nfa.finals.includes(s)), trace };
  }

  /**
   * Run the DFA on a string. The DFA is complete, so every move is defined.
   *
   * @param {object} dfa DFA returned by nfaToDfa.
   * @param {string} input One character per symbol; "" means ε.
   * @returns {{accepted:boolean, trace:string[]}} trace[i] = DFA state after i symbols.
   * @throws {Error} if the string has a symbol outside the alphabet.
   */
  function simulateDFA(dfa, input) {
    let current = dfa.start;
    const trace = [current];
    for (const c of checkInput(dfa.alphabet, input)) {
      current = dfa.delta[current][c];
      trace.push(current);
    }
    return { accepted: dfa.finals.includes(current), trace };
  }

  const api = { EPS, DEAD, MAX_DFA_STATES, parseNFA, epsilonClosure, move, nfaToDfa, simulateNFA, simulateDFA, setName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NFADFA = api;
})(this);
