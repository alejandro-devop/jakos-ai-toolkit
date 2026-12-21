export const meta = {
  name: 'hunt-bugs',
  description: 'Runs the cazabugs chain over a batch of 3 or more independent bugs: each bug takes the lane of its size, at most 2 fix rounds, and stops on whatever needs the user.',
  whenToUse: 'Only for a batch of 3 or more independent bugs, each in its own worktree. A single bug is a linear chain: use /cazabugs:cazar.',
  phases: [
    { title: 'Analyze', detail: 'bug-detective, skipped for size trivial' },
    { title: 'Fix', detail: 'bug-hunter, at most 2 rounds per bug' },
    { title: 'Audit', detail: 'bug-auditor after each fix' },
  ],
}

// args: {
//   date: 'YYYY-MM-DD',
//   bugs: [{ id: 'BUG-012', dossier: 'docs/bugs/BUG-012-slug.md',
//            size: 'trivial' | 'normal' | 'risky',
//            status: 'reported' | 'analyzed',
//            worktree: '/abs/path', branch: 'fix/bug-012',
//            mode: 'shared' | 'exclusive' }]
// }
// Bugs without a worktree share the current tree and run one after another.
// Returns one summary per bug. It registers nothing: derived bugs come back
// in `derived` for the coordinator to hand to the bug-reporter, in series.

const MAX_ROUNDS = 2      // two returns is the cap: no third round
const MAX_AT_ONCE = 3     // bugs in flight, each in its own worktree

const VERDICT = {
  type: 'object',
  properties: {
    verdict: {
      type: 'string',
      enum: [
        'reported', 'analyzed', 'not-reproducible', 'fixed', 'returned',
        'closed', 'needs-decision', 'incomplete',
      ],
    },
    summary: { type: 'string' },
    derived: { type: 'string', description: 'Auditor only: the Derived bug block, verbatim. Omit if there is none.' },
    commit: { type: 'string', description: 'Hunter, exclusive mode only: the commit hash.' },
  },
  required: ['verdict', 'summary'],
}

const input = args || {}
const date = input.date || 'not given: ask for it, do not make it up'
const bugs = Array.isArray(input.bugs) ? input.bugs : []

if (bugs.length === 0) {
  return { error: 'args.bugs is empty: pass {date, bugs: [{id, dossier, size, status, worktree, branch, mode}]}' }
}

// The fixed five-line brief. The rules live in each agent's own file.
function brief(bug, round, since) {
  return [
    `Dossier: ${bug.dossier}`,
    `Bug and round: ${bug.id} r${round}`,
    `Tree: ${bug.worktree || 'the current working tree'}, branch ${bug.branch || 'current'}, mode ${bug.mode || 'shared'}`,
    `Since the last round: ${since}`,
    `Today: ${date}`,
  ].join('\n')
}

async function run(role, phaseTitle, bug, round, since) {
  const result = await agent(brief(bug, round, since), {
    agentType: `cazabugs:bug-${role}`,
    label: `${bug.id} r${round} ${role}`,
    phase: phaseTitle,
    schema: VERDICT,
  })
  return result || { verdict: 'incomplete', summary: `${role} did not finish (skipped or died).` }
}

async function chain(bug) {
  const out = { id: bug.id, verdict: 'incomplete', returns: 0, runs: 0, stoppedAt: null, summary: '', derived: [], commit: null }
  const stop = (role, r) => {
    out.verdict = r.verdict
    out.stoppedAt = role
    out.summary = r.summary
    return out
  }

  // The batch starts lanes; a fixed or returned bug is picked up by hand.
  if (bug.status && bug.status !== 'reported' && bug.status !== 'analyzed') {
    out.stoppedAt = 'workflow'
    out.summary = `status ${bug.status}: finish it with /cazabugs:cazar`
    return out
  }

  let analyzed = bug.status === 'analyzed'
  if (bug.size !== 'trivial' && !analyzed) {
    const d = await run('detective', 'Analyze', bug, 1, 'nothing: first run')
    out.runs++
    if (d.verdict !== 'analyzed') return stop('detective', d)
    analyzed = true
  }

  let since = 'nothing: first run'
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    let h = await run('hunter', 'Fix', bug, round, since)
    out.runs++

    // A trivial bug that was not: the hunter set size normal and left it
    // reported. It takes the full lane from here, once.
    if (h.verdict === 'reported' && !analyzed) {
      const d = await run('detective', 'Analyze', bug, round, 'the hunter found it is not trivial; size is now normal')
      out.runs++
      if (d.verdict !== 'analyzed') return stop('detective', d)
      analyzed = true
      h = await run('hunter', 'Fix', bug, round, 'the detective analyzed it')
      out.runs++
    }
    if (h.verdict !== 'fixed') return stop('hunter', h)
    if (h.commit) out.commit = h.commit

    const a = await run('auditor', 'Audit', bug, round, round === 1 ? 'nothing: first audit' : `the hunter answered Return ${round - 1}`)
    out.runs++
    if (a.derived) out.derived.push(a.derived)
    if (a.verdict === 'closed') {
      out.verdict = 'closed'
      out.summary = a.summary
      return out
    }
    if (a.verdict !== 'returned') return stop('auditor', a)

    out.returns++
    out.summary = a.summary
    since = `the auditor wrote Return ${round}; read only that block and your own section`
  }

  // Two returns: the user chooses between a redesign and the detective.
  out.verdict = 'needs-decision'
  out.stoppedAt = 'auditor'
  out.summary = `Returned ${out.returns} times. Last return: ${out.summary}`
  return out
}

// Bugs that share a tree run one after another; trees run MAX_AT_ONCE at a time.
const trees = []
const byTree = {}
bugs.forEach(bug => {
  const key = bug.worktree || 'current-tree'
  if (!byTree[key]) {
    byTree[key] = []
    trees.push(byTree[key])
  }
  byTree[key].push(bug)
})

if (bugs.length < 3) log('Fewer than 3 bugs: /cazabugs:cazar runs this without a workflow.')
if (trees.length > MAX_AT_ONCE) log(`${trees.length} trees: running ${MAX_AT_ONCE} at a time.`)

const results = []
for (let i = 0; i < trees.length; i += MAX_AT_ONCE) {
  const wave = trees.slice(i, i + MAX_AT_ONCE)
  const done = await parallel(wave.map(group => async () => {
    const outs = []
    for (const bug of group) outs.push(await chain(bug))
    return outs
  }))
  done.forEach((outs, j) => {
    if (outs) results.push(...outs)
    else wave[j].forEach(bug => results.push({ id: bug.id, verdict: 'incomplete', stoppedAt: 'workflow', summary: 'The chain threw before finishing.', returns: 0, runs: 0, derived: [], commit: null }))
  })
}

return {
  closed: results.filter(r => r.verdict === 'closed').map(r => r.id),
  needsUser: results.filter(r => r.verdict !== 'closed').map(r => `${r.id}: ${r.verdict} at ${r.stoppedAt}`),
  derived: results.flatMap(r => r.derived.map(text => ({ from: r.id, report: text }))),
  bugs: results,
}
